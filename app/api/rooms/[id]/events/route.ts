import { randomUUID } from 'node:crypto';
import { CLIENT_ID, ROOM_ID, cleanName, getStore, storeReady } from '@/lib/store';
import type { RoomEvent } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // Vercel Hobby's ceiling

const LIFETIME_MS = 280_000; // close cleanly before the ceiling; the browser reconnects by itself
const HEARTBEAT_MS = 20_000;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!storeReady()) return new Response('Redis is not configured', { status: 503 });
  const { id } = await params;
  const url = new URL(req.url);
  const name = cleanName(url.searchParams.get('name'));
  const clientId = url.searchParams.get('clientId') ?? '';
  if (!ROOM_ID.test(id) || !name || !CLIENT_ID.test(clientId)) return new Response('Bad request', { status: 400 });

  const store = getStore();
  const conn = randomUUID();
  const member = { id: clientId, name };
  const encoder = new TextEncoder();
  const announce = async () => store.publish(id, { t: 'members', members: await store.members(id) });

  let closed = false;
  let unsubscribe = () => {};
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let lifetime: ReturnType<typeof setTimeout> | undefined;
  let controller: ReadableStreamDefaultController<Uint8Array>;

  const stop = () => {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    clearTimeout(lifetime);
    unsubscribe();
    store.leave(id, conn).then(announce).catch(() => {});
    try {
      controller.close();
    } catch {}
  };
  const write = (s: string) => {
    if (closed) return;
    try {
      controller.enqueue(encoder.encode(s));
    } catch {
      stop();
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      controller = c;
      req.signal.addEventListener('abort', stop);
      try {
        write('retry: 1000\n\n');
        // Subscribe before reading, so nothing falls in between; clients ignore older revisions.
        unsubscribe = await store.subscribe(id, (raw) => write(`data: ${raw}\n\n`));
        await store.touch(id, conn, member);
        const snapshot: RoomEvent = { t: 'snapshot', ...(await store.snapshot(id)) };
        write(`data: ${JSON.stringify(snapshot)}\n\n`);
        if (closed) {
          // Left while we were still setting up: undo what was registered after stop() ran.
          unsubscribe();
          await store.leave(id, conn);
          return;
        }
        heartbeat = setInterval(() => {
          write(': ping\n\n');
          if (closed) return; // the ping found the viewer gone; do not sign them in again
          store.touch(id, conn, member).catch(() => {});
        }, HEARTBEAT_MS);
        lifetime = setTimeout(stop, LIFETIME_MS);
        await announce();
      } catch (e) {
        console.error('events:', e);
        stop();
      }
    },
    cancel: stop,
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
