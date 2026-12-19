import { createHash, timingSafeEqual } from 'node:crypto';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { getStore, storeReady } from '@/lib/store';
import { MAX_UPLOAD_BYTES, PREFIX, spaceLeft, sweep, uploadsEnabled } from '@/lib/uploads';

class Refused extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const sha = (s: string) => createHash('sha256').update(s).digest();

/** Returns how many bytes this upload may use, or throws a Refused with a message for the user. */
async function authorize(req: Request, passcode: unknown, size: unknown): Promise<number> {
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const key = `upload:${ip}`;
  const store = getStore();
  if ((await store.hits(key)) >= 10) throw new Refused('Too many wrong passcodes. Try again in an hour.', 429);
  if (typeof passcode !== 'string' || !timingSafeEqual(sha(passcode), sha(process.env.UPLOAD_PASSCODE!))) {
    await store.hit(key, 3600);
    throw new Refused('Wrong upload passcode.', 401);
  }
  if (typeof size !== 'number' || !(size > 0)) throw new Refused('That file is empty.');
  if (size > MAX_UPLOAD_BYTES) throw new Refused('That file is over 500 MB.', 413);
  const left = spaceLeft((await sweep()).used);
  if (size > left) {
    throw new Refused('Storage is full right now. Uploads are deleted after a day, so try later.', 507);
  }
  return Math.min(left, MAX_UPLOAD_BYTES);
}

export function GET() {
  return Response.json({ enabled: storeReady() && uploadsEnabled() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!storeReady() || !uploadsEnabled()) {
    return Response.json({ error: 'Uploads are not set up on this site.' }, { status: 503 });
  }
  try {
    const body = await req.json();
    // Asked first by the page, because the Blob SDK hides the reason when a token is refused.
    if (body?.type === 'check') {
      await authorize(req, body.passcode, body.size);
      return Response.json({ ok: true });
    }
    const result = await handleUpload({
      request: req,
      body: body as HandleUploadBody,
      onBeforeGenerateToken: async (pathname, payload) => {
        if (!pathname.startsWith(PREFIX)) throw new Refused('Bad path.');
        const { passcode, size } = JSON.parse(payload ?? '{}');
        return {
          maximumSizeInBytes: await authorize(req, passcode, size),
          allowedContentTypes: ['video/mp4', 'video/webm'],
          addRandomSuffix: true,
          validUntil: Date.now() + 3 * 60 * 60 * 1000, // slow home connections need a while
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    if (e instanceof Refused) return Response.json({ error: e.message }, { status: e.status });
    console.error('upload:', e);
    return Response.json({ error: 'The upload could not be started.' }, { status: 500 });
  }
}
