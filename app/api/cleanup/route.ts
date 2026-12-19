import { sweep } from '@/lib/uploads';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ deleted: 0 });
  return Response.json({ deleted: (await sweep()).deleted });
}
