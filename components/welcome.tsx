import type { ReactNode } from 'react';
import { Brand } from './icons';
import { Duo } from './logo';

/** Every page outside a room: the title in the open sky, and one pane of glass in the valley with the two sitting on it. */
export function Welcome({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <main className="welcome">
      <Brand />
      <div className="headline">
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <div className="glass">
        <Duo />
        {children}
      </div>
    </main>
  );
}
