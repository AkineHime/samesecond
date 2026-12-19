import { randomUUID } from 'node:crypto';
import { youtubeChapters } from '@/lib/chapters';
import { resolveDrive } from '@/lib/drive';
import { parseLink } from '@/lib/media';
import { CLIENT_ID, QUEUE_MAX, ROOM_ID, cleanName, getStore, storeReady } from '@/lib/store';
import type { Media, Playback, RoomState } from '@/lib/types';

const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Time for everyone's player to open the next video before it starts. */
const NEXT_LEAD_MS = 3000;

/** Title lookup doubles as an early "this video cannot be embedded" check. */
async function youtubeInfo(id: string): Promise<{ title?: string; error?: string }> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
      { signal: AbortSignal.timeout(4000), cache: 'no-store' },
    );
    if (res.status === 400 || res.status === 404) return { error: 'YouTube could not find that video.' };
    if (res.status === 401 || res.status === 403) {
      return { error: 'That video is private or its owner does not allow it on other sites.' };
    }
    if (!res.ok) return {};
    const { title } = (await res.json()) as { title?: unknown };
    return typeof title === 'string' ? { title: title.slice(0, 120) } : {};
  } catch {
    return {}; // a failed lookup should not stop the video from loading
  }
}

/** Turns a pasted link into a video, looking up its title and sections. */
async function resolve(body: Record<string, unknown>, origin: string): Promise<{ media: Media; start: number } | { error: string }> {
  if (typeof body.url !== 'string') return { error: 'Paste a link first.' };
  const parsed = parseLink(body.url, process.env.NODE_ENV !== 'production');
  if ('error' in parsed) return parsed;
  const { start } = parsed;
  const key = randomUUID();

  if (parsed.kind === 'youtube') {
    const [info, chapters] = await Promise.all([youtubeInfo(parsed.src), youtubeChapters(parsed.src, origin)]);
    if (info.error) return { error: info.error };
    const media: Media = { key, kind: 'youtube', src: parsed.src, title: info.title ?? parsed.title };
    if (chapters.length) media.chapters = chapters;
    return { media, start };
  }
  if (parsed.kind === 'drive') {
    const file = await resolveDrive(parsed.src, origin);
    return 'error' in file ? file : { media: { key, kind: 'file', ...file }, start };
  }
  const given = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : ''; // an upload's own name
  return { media: { key, kind: 'file', src: parsed.src, title: given || parsed.title }, start };
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!storeReady()) return fail('This site is not finished being set up (Redis is missing).', 503);
  const { id } = await params;
  if (!ROOM_ID.test(id)) return fail('Unknown room.', 404);

  const text = await req.text();
  if (text.length > 8192) return fail('Too much data.', 413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
    if (!body || typeof body !== 'object') throw new Error();
  } catch {
    return fail('Bad request.');
  }
  const name = cleanName(body.name);
  if (!name || typeof body.clientId !== 'string' || !CLIENT_ID.test(body.clientId)) return fail('Bad request.');

  const store = getStore();
  const changed = async (state: RoomState) => {
    await store.publish(id, { t: 'state', state });
    return Response.json({ state });
  };

  switch (body.type) {
    case 'chat': {
      const message = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : '';
      if (!message) return fail('Write a message first.');
      const msg = { id: randomUUID(), clientId: body.clientId, name, text: message, at: Date.now() };
      await store.addChat(id, msg);
      await store.publish(id, { t: 'chat', message: msg });
      return Response.json({ ok: true });
    }

    case 'load':
    case 'queue': {
      const found = await resolve(body, new URL(req.url).origin);
      if ('error' in found) return fail(found.error);
      const { media, start } = found;
      if (body.type === 'queue') {
        const state = await store.state(id);
        if (state.queue.length >= QUEUE_MAX) return fail(`The queue is full (${QUEUE_MAX} videos).`);
        // With nothing on, there is nothing to wait for: it is loaded below instead.
        if (state.media) return changed(await store.enqueue(id, { ...media, by: name, start }));
      }
      // Starts paused so everyone can get the video ready before someone presses play.
      const playback: Playback = { mediaKey: media.key, playing: false, position: start, updatedAt: Date.now(), action: 'load', by: name };
      return changed(await store.setPlayback(id, playback, media));
    }

    case 'unqueue':
    case 'next': {
      if (typeof body.key !== 'string') return fail('Bad request.');
      const state = await store.state(id);
      // Every viewer asks for the next video when one ends. The first to ask moves the room on.
      if (body.type === 'next' && state.media?.key !== body.mediaKey) return Response.json({ state });
      const item = await store.takeQueued(id, body.key);
      if (!item) return Response.json({ state });
      if (body.type === 'unqueue') return changed(await store.bump(id));
      const { by, start, ...media } = item;
      const updatedAt = Date.now() + NEXT_LEAD_MS;
      const playback: Playback = { mediaKey: media.key, playing: true, position: start, updatedAt, action: 'load', by };
      return changed(await store.setPlayback(id, playback, media));
    }

    case 'play':
    case 'pause':
    case 'seek': {
      const { type, position } = body;
      if (typeof position !== 'number' || !Number.isFinite(position) || position < 0 || position > 1e6) return fail('Bad request.');
      const { media, playback } = await store.state(id);
      if (!media || !playback) return fail('Nothing is loaded.', 409);
      if (media.key !== body.mediaKey) return fail('The video was changed.', 409);
      const playing = type === 'seek' ? playback.playing : type === 'play';
      return changed(await store.setPlayback(id, { mediaKey: media.key, playing, position, updatedAt: Date.now(), action: type, by: name }));
    }

    default:
      return fail('Bad request.');
  }
}
