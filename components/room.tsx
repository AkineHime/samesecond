'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Member, Playback } from '@/lib/types';
import { Avatar, Brand, Icon } from './icons';
import { Duo } from './logo';
import { Loader } from './loader';
import { Panel } from './panel';
import { Theater } from './theater';
import { useRoom } from './use-room';

/** The name form also gives the browser the click it needs before it will play sound. */
export function RoomGate({ roomId }: { roomId: string }) {
  const [me, setMe] = useState<Member | null>(null);
  const [name, setName] = useState('');

  useEffect(() => setName(localStorage.getItem('name') ?? ''), []);

  if (me) return <Room roomId={roomId} me={me} />;
  return (
    <main className="center">
      <div className="glass">
        <Brand />
        <h1>Join the Room</h1>
        <p>Everyone here sees the same video at the same moment.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = name.replace(/\s+/g, ' ').trim();
            if (!clean) return;
            localStorage.setItem('name', clean);
            setMe({ id: crypto.randomUUID(), name: clean });
          }}
        >
          <label htmlFor="name">Your name</label>
          <div className="row">
            <input id="name" required maxLength={24} autoFocus autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="primary">Join</button>
          </div>
        </form>
      </div>
    </main>
  );
}

const VERBS: Record<Playback['action'], string> = {
  load: 'chose this video',
  play: 'pressed play',
  pause: 'paused',
  seek: 'moved to a different part',
};

function Room({ roomId, me }: { roomId: string; me: Member }) {
  const { state, chat, members, connected, send, serverNow } = useRoom(roomId, me);
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [queued, setQueued] = useState(0); // goes up with each video this viewer adds
  const stage = useRef<HTMLDivElement>(null);
  const { media, playback, queue } = state;

  useEffect(() => setProblem(null), [media?.key]);

  // A link typed on the start page is loaded once, as soon as the room is open.
  useEffect(() => {
    const pending = sessionStorage.getItem('pending-link');
    if (!pending) return;
    sessionStorage.removeItem('pending-link');
    void send({ type: 'load', url: pending }).then(setProblem);
  }, [send]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setProblem('Could not copy. Copy the address from your browser instead.');
    }
  };

  return (
    <div className="room">
      <nav className="side" aria-label="Room">
        <Brand mood={!playback ? 'awake' : playback.playing ? 'watching' : 'asleep'} />
        <button className="close-room" onClick={() => router.push('/')} title="Takes you back to the start. Your friends can keep watching.">
          <Icon name="close" />
          Close room
        </button>
        <People members={members} me={me} />
      </nav>
      <header className="topbar">
        <Loader send={send} onQueued={() => setQueued((n) => n + 1)} />
      </header>
      <main>
        {/* Outlives each video, so full screen stays on when the queue moves along. */}
        <div className="stage" ref={stage}>
          {media && playback ? (
            <Theater
              key={media.key}
              media={media}
              playback={playback}
              nextKey={queue[0]?.key}
              stage={stage}
              serverNow={serverNow}
              send={send}
              onProblem={setProblem}
            />
          ) : (
            <div className="screen empty">
              <Duo />
              <p>Paste a link above and it opens here for everyone.</p>
            </div>
          )}
        </div>
        <div className="now">
          <div>
            <h1>{media ? media.title : 'Nothing on yet'}</h1>
            <p role="status">
              {!connected
                ? 'Connecting…'
                : playback
                  ? `${playback.by} ${VERBS[playback.action]}`
                  : 'Invite your friends while you choose'}
            </p>
          </div>
          <button className="outline" onClick={copyLink}>
            {copied ? 'Link copied' : 'Invite friends'}
          </button>
        </div>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
      </main>
      <Panel state={state} chat={chat} send={send} serverNow={serverNow} queued={queued} />
    </div>
  );
}

function People({ members, me }: { members: Member[]; me: Member }) {
  return (
    <section className="people">
      <h2>{members.length === 1 ? '1 person here' : `${members.length} people here`}</h2>
      <ul>
        {members.map((m) => (
          <li key={m.id}>
            <Avatar id={m.id} name={m.name} />
            <span>
              {m.name}
              {m.id === me.id && ' (you)'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
