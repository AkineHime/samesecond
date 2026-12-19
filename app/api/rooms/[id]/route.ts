import { randomUUID } from 'node:crypto';
import { youtubeChapters } from '@/lib/chapters';
import { resolveDrive } from '@/lib/drive';
import { parseLink } from '@/lib/media';
import { CLIENT_ID, QUEUE_MAX, ROOM_ID, cleanName, getStore, storeReady } from '@/lib/store';
import type { Chapter, Media, Playback } from '@/lib/types';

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

  if (body.type === 'chat') {
    const message = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : '';
    if (!message) return fail('Write a message first.');
    const msg = { id: randomUUID(), clientId: body.clientId, name, text: message, at: Date.now() };
    await store.addChat(id, msg);
    await store.publish(id, { t: 'chat', message: msg });
    return Response.json({ ok: true });
  }

  if (body.type === 'unqueue' || body.type === 'next') {
    if (typeof body.key !== 'string') return fail('Bad request.');
    const { state: before } = await store.snapshot(id);
    // Every viewer asks for the next video when one ends. The first to ask moves the room on.
    if (body.type === 'next' && before.media?.key !== body.mediaKey) return Response.json({ state: before });
    const item = await store.takeQueued(id, body.key);
    if (!item) return Response.json({ state: before });
    let state;
    if (body.type === 'next') {
      const { by, start, ...next } = item;
      state = await store.setPlayback(
        id,
        { mediaKey: next.key, playing: true, position: start, updatedAt: Date.now() + NEXT_LEAD_MS, action: 'load', by },
        next,
      );
    } else {
      state = await store.bump(id);
    }
    await store.publish(id, { t: 'state', state });
    return Response.json({ state });
  }

  let media: Media | undefined;
  let playback: Playback;

  if (body.type === 'load' || body.type === 'queue') {
    if (typeof body.url !== 'string') return fail('Paste a link first.');
    const parsed = parseLink(body.url, process.env.NODE_ENV !== 'production');
    if ('error' in parsed) return fail(parsed.error);
    let src = parsed.src;
    let chapters: Chapter[] = [];
    let title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : parsed.title;
    if (parsed.kind === 'youtube') {
      const [info, found] = await Promise.all([
        youtubeInfo(parsed.src),
        youtubeChapters(parsed.src, new URL(req.url).origin),
      ]);
      if (info.error) return fail(info.error);
      title = info.title ?? title;
      chapters = found;
    }
    if (parsed.kind === 'drive') {
      const file = await resolveDrive(parsed.src, new URL(req.url).origin);
      if ('error' in file) return fail(file.error);
      ({ src, title } = file);
    }
    media = { key: randomUUID(), kind: parsed.kind === 'youtube' ? 'youtube' : 'file', src, title };
    if (chapters.length) media.chapters = chapters;
    if (body.type === 'queue') {
      const { state: before } = await store.snapshot(id);
      if (before.queue.length >= QUEUE_MAX) return fail(`The queue is full (${QUEUE_MAX} videos).`);
      // With nothing on, there is nothing to wait for: it is loaded below instead.
      if (before.media) {
        const state = await store.enqueue(id, { ...media, by: name, start: parsed.start });
        await store.publish(id, { t: 'state', state });
        return Response.json({ state });
      }
    }
    // Starts paused so everyone can get the video ready before someone presses play.
    playback = { mediaKey: media.key, playing: false, position: parsed.start, updatedAt: Date.now(), action: 'load', by: name };
  } else if (body.type === 'play' || body.type === 'pause' || body.type === 'seek') {
    const { position } = body;
    if (typeof position !== 'number' || !Number.isFinite(position) || position < 0 || position > 1e6) {
      return fail('Bad request.');
    }
    const { state } = await store.snapshot(id);
    if (!state.media || !state.playback) return fail('Nothing is loaded.', 409);
    if (state.media.key !== body.mediaKey) return fail('The video was changed.', 409);
    playback = {
      mediaKey: state.media.key,
      playing: body.type === 'seek' ? state.playback.playing : body.type === 'play',
      position,
      updatedAt: Date.now(),
      action: body.type,
      by: name,
    };
  } else {
    return fail('Bad request.');
  }

  const state = await store.setPlayback(id, playback, media);
  await store.publish(id, { t: 'state', state });
  return Response.json({ state });
}
