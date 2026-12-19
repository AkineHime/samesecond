export type Chapter = { start: number; title: string };

export type Media = {
  key: string; // unique per load, so late commands for the previous video can be ignored
  kind: 'youtube' | 'file';
  src: string; // YouTube video id, or a video URL
  title: string;
  chapters?: Chapter[];
};

/** A video waiting its turn. Viewers get this short form; the store keeps its sections too. */
export type Queued = Omit<Media, 'chapters'> & { by: string; start: number };

export type Playback = {
  mediaKey: string;
  playing: boolean;
  position: number; // seconds into the video at `updatedAt`
  updatedAt: number; // server clock, ms
  action: 'load' | 'play' | 'pause' | 'seek';
  by: string;
};

export type RoomState = { rev: number; media: Media | null; playback: Playback | null; queue: Queued[] };
export type ChatMessage = { id: string; clientId: string; name: string; text: string; at: number };
export type Member = { id: string; name: string };

export type RoomEvent =
  | { t: 'snapshot'; state: RoomState; chat: ChatMessage[]; members: Member[] }
  | { t: 'state'; state: RoomState }
  | { t: 'chat'; message: ChatMessage }
  | { t: 'members'; members: Member[] };
