import { Brand } from '@/components/icons';
import { Start } from '@/components/start';

export default function Home() {
  return (
    <main className="center">
      <div className="intro">
        <Brand />
        <h1>
          Watch videos <span>with friends</span>
        </h1>
      </div>
      <div className="glass">
        <p>Open a room and send the link. When anyone presses play, pause or skips, it happens for everyone at once.</p>
        <Start />
      </div>
    </main>
  );
}
