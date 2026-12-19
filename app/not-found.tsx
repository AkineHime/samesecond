import Link from 'next/link';
import { Welcome } from '@/components/welcome';

export default function NotFound() {
  return (
    <Welcome title="No Room Here" text="Check the link you were sent.">
      <Link href="/" className="primary-link">
        Open a new room
      </Link>
    </Welcome>
  );
}
