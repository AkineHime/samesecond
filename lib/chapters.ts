import type { Chapter } from './types.ts';

const STAMP = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})/;
const EMPTY_BRACKETS = /\(\s*\)|\[\s*\]/g;
/** Bullets, dashes and emoji before a name; dashes and the like after it. */
const TRIM = /^[^\p{L}\p{N}"'“‘¿¡#$(]+|[\s\-–—:|•*]+$/gu;

/**
 * Reads sections from a video description by YouTube's own rules: one per line, the first at 0:00,
 * at least three, in order, each at least 10 seconds long. Anything else is not a section list.
 */
export function parseChapters(description: string): Chapter[] {
  const chapters: Chapter[] = [];
  for (const line of description.split('\n')) {
    const m = line.match(STAMP);
    if (!m) continue;
    const start = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    if (!chapters.length && start !== 0) continue;
    // Drop every timestamp, so "0:00 - 1:20 Intro" also becomes "Intro".
    const title = line.replace(new RegExp(STAMP, 'g'), '').replace(EMPTY_BRACKETS, '').replace(TRIM, '').slice(0, 80);
    if (!title) continue;
    if (chapters.length && start < chapters[chapters.length - 1].start + 10) break; // the list is over; later stamps are notes, such as corrections
    chapters.push({ start, title });
  }
  return chapters.length >= 3 ? chapters.slice(0, 100) : [];
}

/** Sections of a YouTube video, or none: they are a nicety and must never stop a video from loading. */
export async function youtubeChapters(id: string, origin: string): Promise<Chapter[]> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) return [];
  try {
    const query = new URLSearchParams({ part: 'snippet', id, fields: 'items/snippet/description', key });
    const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${query}`, {
      headers: { Referer: `${origin}/` }, // satisfies the key's website restriction
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
    });
    if (!res.ok) {
      console.error('youtube sections:', res.status, (await res.text()).slice(0, 300));
      return [];
    }
    const data = (await res.json()) as { items?: { snippet?: { description?: string } }[] };
    return parseChapters(data.items?.[0]?.snippet?.description ?? '');
  } catch {
    return [];
  }
}
