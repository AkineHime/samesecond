'use client';
import { useEffect, useRef, useState } from 'react';
import { expectedPosition, formatTime } from '@/lib/sync';
import type { ChatMessage, Media, Playback, Queued, RoomState } from '@/lib/types';
import { Avatar, Icon } from './icons';
import type { Me } from './use-room';

type Send = (command: Record<string, unknown>) => Promise<string | null>;
type Tab = 'chat' | 'queue' | 'sections';

type Props = {
  state: RoomState;
  chat: ChatMessage[];
  me: Me;
  send: Send;
  serverNow: () => number;
  queued: number;
};

/** The right-hand column: chat, the queue, and the video's sections when it has any. */
export function Panel({ state, chat, me, send, serverNow, queued }: Props) {
  const { media, playback, queue } = state;
  const [picked, setPicked] = useState<Tab>('chat');
  const [problem, setProblem] = useState<string | null>(null);
  const hasSections = Boolean(media?.chapters?.length);
  const tab = picked === 'sections' && !hasSections ? 'chat' : picked;

  useEffect(() => {
    if (queued) setPicked('queue'); // show people the video they just added
  }, [queued]);

  const newest = chat.at(-1)?.id;
  const [read, setRead] = useState(newest);
  useEffect(() => {
    if (tab === 'chat') setRead(newest);
  }, [tab, newest]);

  const run = (command: Record<string, unknown>) => void send({ ...command, mediaKey: media?.key }).then(setProblem);
  const button = (id: Tab, label: string) => (
    <button aria-pressed={tab === id} onClick={() => setPicked(id)}>
      {label}
    </button>
  );

  return (
    <aside className="panel" aria-label="Chat and queue">
      <div className="tabs">
        {button('chat', tab !== 'chat' && newest !== read ? 'Chat (new)' : 'Chat')}
        {button('queue', queue.length ? `Queue (${queue.length})` : 'Queue')}
        {hasSections && button('sections', 'Sections')}
      </div>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <Chat chat={chat} me={me} send={send} hidden={tab !== 'chat'} />
      {tab === 'queue' && <Queue queue={queue} run={run} />}
      {tab === 'sections' && media && playback && <Sections media={media} playback={playback} serverNow={serverNow} run={run} />}
    </aside>
  );
}

function Queue({ queue, run }: { queue: Queued[]; run: (c: Record<string, unknown>) => void }) {
  if (!queue.length) return <p className="hint">Nothing queued. Paste a link at the top and press Queue.</p>;
  return (
    <ol className="list" aria-label="Queue">
      {queue.map((q) => (
        <li key={q.key} className="queued">
          <button className="item" onClick={() => run({ type: 'next', key: q.key })} title="Play this now">
            {q.kind === 'youtube' ? (
              <img src={`https://i.ytimg.com/vi/${q.src}/mqdefault.jpg`} alt="" width={96} height={54} loading="lazy" />
            ) : (
              <span className="thumb">
                <Icon name="play" />
              </span>
            )}
            <span>
              <span className="title">{q.title}</span>
              <small>Added by {q.by}</small>
            </span>
          </button>
          <button className="icon-button" onClick={() => run({ type: 'unqueue', key: q.key })} aria-label={`Remove ${q.title}`}>
            <Icon name="close" />
          </button>
        </li>
      ))}
    </ol>
  );
}

type SectionsProps = { media: Media; playback: Playback; serverNow: () => number; run: (c: Record<string, unknown>) => void };

function Sections({ media, playback, serverNow, run }: SectionsProps) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const update = () => setTime(expectedPosition(playback, serverNow()));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [playback, serverNow]);
  const chapters = media.chapters ?? [];
  const current = chapters.findLast((c) => c.start <= time);

  return (
    <ol className="list" aria-label="Sections">
      {chapters.map((c) => (
        <li key={c.start}>
          <button className="item" aria-current={c === current || undefined} onClick={() => run({ type: 'seek', position: c.start })}>
            <span className="duration">{formatTime(c.start)}</span>
            <span className="title">{c.title}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Chat({ chat, me, send, hidden }: { chat: ChatMessage[]; me: Me; send: Send; hidden: boolean }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const pinned = useRef(true); // stay at the newest message unless the reader scrolled up

  useEffect(() => {
    if (pinned.current) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chat, hidden]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = text.trim();
    if (!message) return;
    setText('');
    pinned.current = true;
    const problem = await send({ type: 'chat', text: message });
    setError(problem);
    if (problem) setText((t) => t || message); // give the words back rather than losing them
  };

  return (
    <section className="chat" hidden={hidden}>
      <ol
        ref={list}
        role="log"
        aria-label="Messages"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
      >
        {chat.length === 0 && <li className="hint">No messages yet.</li>}
        {chat.map((m) => (
          <li key={m.id}>
            <Avatar id={m.clientId} name={m.name} />
            <div>
              <strong>{m.name}</strong>{' '}
              <time dateTime={new Date(m.at).toISOString()}>
                {new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </time>
              <p>{m.text}</p>
            </div>
          </li>
        ))}
      </ol>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="row">
        <input aria-label="Message" placeholder="Say something" maxLength={500} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="icon-button" aria-label="Send message">
          <Icon name="send" />
        </button>
      </form>
    </section>
  );
}
