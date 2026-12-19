import { Brand } from '@/components/icons';
import { Start } from '@/components/start';

export default function Home() {
  return (
    <main className="center">
      <div className="glass">
        <Brand />
        <h1>Watch Together</h1>
        <p>Open a room and send the link. When anyone presses play, pause or skips, it happens for everyone at once.</p>
        <Start />
      </div>
    </main>
  );
}
