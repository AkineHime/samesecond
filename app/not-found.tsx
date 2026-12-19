import Link from 'next/link';
import { Brand } from '@/components/icons';

export default function NotFound() {
  return (
    <main className="center">
      <div className="glass">
        <Brand />
        <h1>No Room Here</h1>
        <p>
          Check the link you were sent, or <Link href="/">open a new room</Link>.
        </p>
      </div>
    </main>
  );
}
