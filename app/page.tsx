import { Start } from '@/components/start';
import { Welcome } from '@/components/welcome';

export default function Home() {
  return (
    <Welcome title="Watch Together" text="Open a room and send the link to your friends.">
      <Start />
    </Welcome>
  );
}
