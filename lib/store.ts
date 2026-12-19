import { Redis } from 'ioredis';
import type { ChatMessage, Media, Member, Playback, Queued, RoomEvent, RoomState } from './types.ts';

const ROOM_TTL = 60 * 60 * 24; // rooms vanish a day after their last activity
const CHAT_KEEP = 50;
export const QUEUE_MAX = 50;
const MEMBER_STALE_MS = 50_000;

export interface Store {
  state(room: string): Promise<RoomState>;
  snapshot(room: string): Promise<{ state: RoomState; chat: ChatMessage[]; members: Member[] }>;
  setPlayback(room: string, playback: Playback, media?: Media): Promise<RoomState>;
  enqueue(room: string, item: FullQueued): Promise<RoomState>;
  /** Removes an item and returns it. Only one caller gets it, however many ask at once. */
  takeQueued(room: string, key: string): Promise<FullQueued | null>;
  /** Call after a queue change that setPlayback does not follow. */
  bump(room: string): Promise<RoomState>;
  addChat(room: string, message: ChatMessage): Promise<void>;
  touch(room: string, conn: string, member: Member): Promise<void>;
  leave(room: string, conn: string): Promise<void>;
  members(room: string): Promise<Member[]>;
  publish(room: string, event: RoomEvent): Promise<void>;
  subscribe(room: string, fn: (raw: string) => void): Promise<() => void>;
  /** Counts a hit; returns how many there have been in the current window. */
  hit(key: string, windowSeconds: number): Promise<number>;
  hits(key: string): Promise<number>;
}

type FullQueued = Queued & Pick<Media, 'chapters'>;

/** Sections stay on the server until the video plays: the state goes to everyone on every click. */
const brief = ({ chapters: _, ...item }: FullQueued): Queued => item;

type Seen = { member: Member; at: number };
type Listener = (raw: string) => void;

function liveMembers(entries: Seen[]): Member[] {
  const cutoff = Date.now() - MEMBER_STALE_MS;
  // One person can briefly hold two connections while reconnecting.
  const byId = new Map<string, Member>();
  for (const e of entries) if (e.at > cutoff) byId.set(e.member.id, e.member);
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

class RedisStore implements Store {
  private db: Redis;
  private sub: Redis;
  private listeners = new Map<string, Set<Listener>>();

  constructor(url: string) {
    // RESP2 works on every Redis host; hosted ones do not always allow the INFO ready check.
    const options = { protocol: 2, enableReadyCheck: false } as const;
    this.db = new Redis(url, { ...options, maxRetriesPerRequest: 3 });
    this.sub = new Redis(url, { ...options, maxRetriesPerRequest: null }); // resubscribes itself after a drop
    for (const c of [this.db, this.sub]) c.on('error', (e: Error) => console.error('redis:', e.message));
    this.sub.on('message', (channel: string, raw: string) => {
      this.listeners.get(channel)?.forEach((fn) => fn(raw));
    });
  }

  private key(room: string, part: string) {
    return `wp:${room}:${part}`;
  }

  private toState(h: Record<string, string>, queue: string[]): RoomState {
    return {
      rev: Number(h.rev ?? 0),
      media: h.media ? JSON.parse(h.media) : null,
      playback: h.playback ? JSON.parse(h.playback) : null,
      queue: queue.map((q) => brief(JSON.parse(q) as FullQueued)),
    };
  }

  async state(room: string) {
    const [h, queue] = await Promise.all([
      this.db.hgetall(this.key(room, 'state')),
      this.db.lrange(this.key(room, 'queue'), 0, -1),
    ]);
    return this.toState(h, queue);
  }

  async snapshot(room: string) {
    const [state, chat, members] = await Promise.all([
      this.state(room),
      this.db.lrange(this.key(room, 'chat'), 0, -1),
      this.members(room),
    ]);
    return { state, chat: chat.map((c) => JSON.parse(c) as ChatMessage), members };
  }

  async setPlayback(room: string, playback: Playback, media?: Media) {
    const fields: Record<string, string> = { playback: JSON.stringify(playback) };
    if (media) fields.media = JSON.stringify(media);
    return this.commit(room, this.db.multi().hset(this.key(room, 'state'), fields));
  }

  async enqueue(room: string, item: FullQueued) {
    return this.commit(room, this.db.multi().rpush(this.key(room, 'queue'), JSON.stringify(item)));
  }

  async takeQueued(room: string, key: string) {
    const queue = this.key(room, 'queue');
    const raw = (await this.db.lrange(queue, 0, -1)).find((q) => (JSON.parse(q) as FullQueued).key === key);
    if (!raw || (await this.db.lrem(queue, 1, raw)) === 0) return null;
    return JSON.parse(raw) as FullQueued;
  }

  async bump(room: string) {
    return this.commit(room, this.db.multi());
  }

  /** MULTI makes the returned state exactly the one belonging to this revision. */
  private async commit(room: string, change: ReturnType<Redis['multi']>) {
    const state = this.key(room, 'state');
    const queue = this.key(room, 'queue');
    const res = await change
      .hincrby(state, 'rev', 1)
      .expire(state, ROOM_TTL)
      .expire(queue, ROOM_TTL)
      .hgetall(state)
      .lrange(queue, 0, -1)
      .exec();
    if (!res) throw new Error('Room update was not applied');
    for (const [err] of res) if (err) throw err;
    return this.toState(res.at(-2)![1] as Record<string, string>, res.at(-1)![1] as string[]);
  }

  async addChat(room: string, message: ChatMessage) {
    const key = this.key(room, 'chat');
    await this.db.multi().rpush(key, JSON.stringify(message)).ltrim(key, -CHAT_KEEP, -1).expire(key, ROOM_TTL).exec();
  }

  async touch(room: string, conn: string, member: Member) {
    const key = this.key(room, 'members');
    await this.db.multi().hset(key, conn, JSON.stringify({ member, at: Date.now() })).expire(key, 120).exec();
  }

  async leave(room: string, conn: string) {
    await this.db.hdel(this.key(room, 'members'), conn);
  }

  async members(room: string) {
    const raw = await this.db.hvals(this.key(room, 'members'));
    return liveMembers(raw.map((r) => JSON.parse(r) as Seen));
  }

  async publish(room: string, event: RoomEvent) {
    await this.db.publish(this.key(room, 'events'), JSON.stringify(event));
  }

  async subscribe(room: string, fn: Listener) {
    const channel = this.key(room, 'events');
    const set = this.listeners.get(channel) ?? new Set<Listener>();
    this.listeners.set(channel, set);
    set.add(fn);
    await this.sub.subscribe(channel);
    return () => {
      set.delete(fn);
      if (set.size === 0 && this.listeners.get(channel) === set) {
        this.listeners.delete(channel);
        this.sub.unsubscribe(channel).catch(() => {});
      }
    };
  }

  async hit(key: string, windowSeconds: number) {
    const n = await this.db.incr(`wp:hit:${key}`);
    if (n === 1) await this.db.expire(`wp:hit:${key}`, windowSeconds);
    return n;
  }

  async hits(key: string) {
    return Number((await this.db.get(`wp:hit:${key}`)) ?? 0);
  }
}

/** For local development only: lives in one process and is lost on restart. */
class MemoryStore implements Store {
  private rooms = new Map<string, { state: RoomState; full: FullQueued[]; chat: ChatMessage[]; members: Map<string, Seen> }>();
  private listeners = new Map<string, Set<Listener>>();
  private counts = new Map<string, { n: number; until: number }>();

  private room(id: string) {
    const r = this.rooms.get(id) ?? {
      state: { rev: 0, media: null, playback: null, queue: [] } as RoomState,
      full: [] as FullQueued[],
      chat: [] as ChatMessage[],
      members: new Map<string, Seen>(),
    };
    this.rooms.set(id, r);
    return r;
  }
  async state(id: string) {
    return this.room(id).state;
  }
  async snapshot(id: string) {
    const r = this.room(id);
    return { state: r.state, chat: [...r.chat], members: await this.members(id) };
  }
  async setPlayback(id: string, playback: Playback, media?: Media) {
    const r = this.room(id);
    r.state = { ...r.state, media: media ?? r.state.media, playback };
    return this.bump(id);
  }
  async enqueue(id: string, item: FullQueued) {
    this.room(id).full.push(item);
    return this.bump(id);
  }
  async takeQueued(id: string, key: string) {
    const { full } = this.room(id);
    const at = full.findIndex((q) => q.key === key);
    return at < 0 ? null : full.splice(at, 1)[0];
  }
  async bump(id: string) {
    const r = this.room(id);
    return (r.state = { ...r.state, rev: r.state.rev + 1, queue: r.full.map(brief) });
  }
  async addChat(id: string, message: ChatMessage) {
    const r = this.room(id);
    r.chat = [...r.chat, message].slice(-CHAT_KEEP);
  }
  async touch(id: string, conn: string, member: Member) {
    this.room(id).members.set(conn, { member, at: Date.now() });
  }
  async leave(id: string, conn: string) {
    this.room(id).members.delete(conn);
  }
  async members(id: string) {
    return liveMembers([...this.room(id).members.values()]);
  }
  async publish(id: string, event: RoomEvent) {
    const raw = JSON.stringify(event);
    this.listeners.get(id)?.forEach((fn) => fn(raw));
  }
  async subscribe(id: string, fn: Listener) {
    const set = this.listeners.get(id) ?? new Set<Listener>();
    this.listeners.set(id, set);
    set.add(fn);
    return () => void set.delete(fn);
  }
  async hit(key: string, windowSeconds: number) {
    const c = this.counts.get(key);
    const next = c && c.until > Date.now() ? { ...c, n: c.n + 1 } : { n: 1, until: Date.now() + windowSeconds * 1000 };
    this.counts.set(key, next);
    return next.n;
  }
  async hits(key: string) {
    const c = this.counts.get(key);
    return c && c.until > Date.now() ? c.n : 0;
  }
}

const redisUrl = () => process.env.REDIS_URL || process.env.KV_URL;

/** On Vercel each function instance has its own memory, so rooms only work with Redis there. */
export const storeReady = () => Boolean(redisUrl()) || !process.env.VERCEL;

const g = globalThis as unknown as { __watchPartyStore?: Store };

export function getStore(): Store {
  if (!storeReady()) throw new Error('REDIS_URL is not set');
  const url = redisUrl();
  return (g.__watchPartyStore ??= url ? new RedisStore(url) : new MemoryStore());
}

export const ROOM_ID = /^[a-z0-9]{6,24}$/;
export const CLIENT_ID = /^[\w-]{8,40}$/;
export const cleanName = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
