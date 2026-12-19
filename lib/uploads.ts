import { del, list } from '@vercel/blob';

const MB = 1024 * 1024;
export const PREFIX = 'videos/';
/** Vercel does not cache blobs over 512 MB, which makes them slower and costlier to watch together. */
export const MAX_UPLOAD_BYTES = 500 * MB;
/** Hobby includes 1 GB. Going over locks Blob for 30 days, so stop short of it. */
const STORE_BUDGET = 900 * MB;
const KEEP_MS = 24 * 60 * 60 * 1000;

export const uploadsEnabled = () =>
  Boolean(process.env.BLOB_READ_WRITE_TOKEN) && (process.env.UPLOAD_PASSCODE ?? '').length >= 8;

/** Deletes uploads older than a day and returns the bytes still stored. */
export async function sweep(): Promise<{ deleted: number; used: number }> {
  let cursor: string | undefined;
  let used = 0;
  const expired: string[] = [];
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
    for (const b of page.blobs) {
      if (Date.now() - b.uploadedAt.getTime() > KEEP_MS) expired.push(b.url);
      else used += b.size;
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  if (expired.length) await del(expired);
  return { deleted: expired.length, used };
}

export const spaceLeft = (used: number) => Math.max(0, STORE_BUDGET - used);
