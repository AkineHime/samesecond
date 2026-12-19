import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RoomGate } from '@/components/room';
import { ROOM_ID, storeReady } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Samesecond room', robots: { index: false } };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ROOM_ID.test(id)) notFound();
  if (!storeReady()) {
    return (
      <main className="center">
        <h1>Almost set up</h1>
        <p className="glass">Rooms need a Redis database. Add one in the Vercel project under Storage, then redeploy.</p>
      </main>
    );
  }
  return <RoomGate roomId={id} />;
}
