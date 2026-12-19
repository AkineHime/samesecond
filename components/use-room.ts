'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, Member, RoomEvent, RoomState } from '@/lib/types';

export type Me = { id: string; name: string };

const EMPTY: RoomState = { rev: -1, media: null, playback: null, queue: [] };

/** Difference between the server's clock and ours, taken from the fastest of a few round trips. */
async function measureClock(): Promise<number> {
  let best = { rtt: Infinity, offset: 0 };
  for (let i = 0; i < 4; i++) {
    const sent = performance.now();
    const res = await fetch('/api/time', { cache: 'no-store' });
    const { now } = (await res.json()) as { now: number };
    const rtt = performance.now() - sent;
    if (rtt < best.rtt) best = { rtt, offset: now + rtt / 2 - Date.now() };
  }
  return best.offset;
}

export function useRoom(roomId: string, me: Me) {
  const [state, setState] = useState<RoomState>(EMPTY);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [connected, setConnected] = useState(false);
  const rev = useRef(-1);
  const offset = useRef(0);

  const ingest = useCallback((next: RoomState) => {
    if (next.rev <= rev.current) return; // older than what we already show
    rev.current = next.rev;
    setState(next);
  }, []);

  useEffect(() => {
    const sync = () => measureClock().then((o) => void (offset.current = o), () => {});
    sync();
    const timer = setInterval(sync, 5 * 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    let done = false;

    const open = () => {
      const query = new URLSearchParams({ clientId: me.id, name: me.name });
      source = new EventSource(`/api/rooms/${roomId}/events?${query}`);
      source.onopen = () => {
        rev.current = -1; // the snapshot that follows is the truth, even if the room was reset
        setConnected(true);
      };
      source.onerror = () => {
        setConnected(false);
        // The browser retries dropped connections itself, but gives up after an error response.
        if (source.readyState === EventSource.CLOSED && !done) retry = setTimeout(open, 3000);
      };
      source.onmessage = (e) => {
        const event = JSON.parse(e.data) as RoomEvent;
        if (event.t === 'snapshot') {
          ingest(event.state);
          setChat(event.chat);
          setMembers(event.members);
        } else if (event.t === 'state') ingest(event.state);
        else if (event.t === 'members') setMembers(event.members);
        else setChat((c) => (c.some((m) => m.id === event.message.id) ? c : [...c, event.message].slice(-200)));
      };
    };
    open();
    return () => {
      done = true;
      clearTimeout(retry);
      source.close();
    };
  }, [roomId, me.id, me.name, ingest]);

  /** Sends a command. Resolves to an error message, or null when it worked. */
  const send = useCallback(
    async (command: Record<string, unknown>): Promise<string | null> => {
      try {
        const res = await fetch(`/api/rooms/${roomId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...command, clientId: me.id, name: me.name }),
        });
        const data = (await res.json().catch(() => ({}))) as { state?: RoomState; error?: string };
        if (!res.ok) return data.error ?? 'Something went wrong. Try again.';
        if (data.state) ingest(data.state);
        return null;
      } catch {
        return 'You seem to be offline.';
      }
    },
    [roomId, me.id, me.name, ingest],
  );

  const serverNow = useCallback(() => Date.now() + offset.current, []);
  return { state, chat, members, connected, send, serverNow };
}
