/** One small interface over the two kinds of player, so the sync code does not care which is in use. */
export interface Player {
  play(position: number): void;
  /** `slack`: how far off the picture may be before it is worth a jump (YouTube goes black during one). */
  pause(position: number, slack: number): void;
  seek(position: number): void;
  /** Nudges speed to close a small gap without a visible jump. False if this player cannot. */
  nudge(rate: number): boolean;
  time(): number;
  duration(): number;
  isPlaying(): boolean;
  hasEnded(): boolean;
  setVolume(volume: number, muted: boolean): void;
  destroy(): void;
}

export type PlayerEvents = {
  onReady(): void;
  onError(message: string): void;
  /** The browser refused to start sound without a tap. */
  onBlocked(): void;
  /** The viewer used the player itself (clicked the video, pressed a media key), not our buttons. */
  onUserToggle(playing: boolean, position: number): void;
};

/** After we issue a command, changes within this window are its echo, not the viewer. */
const ECHO_MS = 1000;

export function createFilePlayer(mount: HTMLElement, src: string, events: PlayerEvents): Player {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  video.src = src;
  mount.replaceChildren(video);

  let wanted: 'playing' | 'paused' = 'paused';
  let lastCommand = 0;
  let dead = false;
  const abort = new AbortController();
  const on = (type: string, fn: () => void) => video.addEventListener(type, fn, { signal: abort.signal });

  on('loadedmetadata', events.onReady);
  on('error', () => events.onError('This video could not be played. The link may have expired, or the format is not supported.'));
  on('click', () => events.onUserToggle(video.paused, video.currentTime));
  on('pause', () => {
    // Browsers pause hidden tabs to save power; that must not stop the film for everyone.
    if (wanted === 'playing' && !video.ended && !document.hidden && Date.now() - lastCommand > ECHO_MS) {
      wanted = 'paused';
      events.onUserToggle(false, video.currentTime);
    }
  });

  return {
    play(position) {
      wanted = 'playing';
      lastCommand = Date.now();
      if (Math.abs(video.currentTime - position) > 0.3) video.currentTime = position;
      video.play().catch((e: DOMException) => {
        if (!dead && e.name === 'NotAllowedError') events.onBlocked();
      });
    },
    pause(position) {
      wanted = 'paused';
      lastCommand = Date.now();
      video.pause();
      video.playbackRate = 1;
      if (Math.abs(video.currentTime - position) > 0.1) video.currentTime = position;
    },
    seek(position) {
      lastCommand = Date.now();
      video.playbackRate = 1;
      video.currentTime = position;
    },
    nudge(rate) {
      if (video.playbackRate !== rate) video.playbackRate = rate;
      return true;
    },
    time: () => video.currentTime,
    duration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    isPlaying: () => !video.paused,
    hasEnded: () => video.ended,
    setVolume(volume, muted) {
      video.volume = volume;
      video.muted = muted;
    },
    destroy() {
      dead = true;
      abort.abort();
      video.pause();
      video.removeAttribute('src');
      video.load(); // stops the download
      video.remove();
    },
  };
}

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setVolume(v: number): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
};
type YTApi = { Player: new (el: HTMLElement, options: object) => YTPlayer };
const YT = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } as const;

let apiPromise: Promise<YTApi> | undefined;
function loadYouTubeApi(): Promise<YTApi> {
  const w = window as unknown as { YT?: YTApi; onYouTubeIframeAPIReady?: () => void };
  return (apiPromise ??= new Promise<YTApi>((resolve, reject) => {
    if (w.YT?.Player) return resolve(w.YT);
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      apiPromise = undefined;
      script.remove();
      reject(new Error('blocked'));
    };
    document.head.append(script);
  }));
}

const YT_ERRORS: Record<number, string> = {
  2: 'YouTube says that video link is not valid.',
  5: 'YouTube could not play this video in your browser.',
  100: 'That video was removed or is private.',
  101: 'The owner of that video does not allow it on other sites.',
  150: 'The owner of that video does not allow it on other sites.',
  153: 'YouTube could not identify this site. A privacy extension may be hiding the referrer.',
};

export function createYouTubePlayer(mount: HTMLElement, videoId: string, start: number, events: PlayerEvents): Player {
  const target = document.createElement('div');
  mount.replaceChildren(target);

  let yt: YTPlayer | undefined; // set once ready; every method is a no-op before that
  let raw: YTPlayer | undefined;
  let dead = false;
  let wanted: 'playing' | 'paused' = 'paused';
  let lastCommand = 0;
  let playedSinceCommand = false;
  let volume = { level: 1, muted: false };
  // YouTube shows the thumbnail until a video has played. To show the paused frame instead, we play
  // it muted and stop as soon as it starts. This is the position to stop at while that is going on.
  let priming: number | null = null;

  const applyVolume = () => {
    yt?.setVolume(Math.round(volume.level * 100));
    if (volume.muted || priming !== null) yt?.mute();
    else yt?.unMute();
  };

  loadYouTubeApi()
    .then((api) => {
      if (dead) return;
      const player = new api.Player(target, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          start: Math.floor(start),
          controls: 0, // the shared controls under the player replace these
          disablekb: 1,
          playsinline: 1,
          rel: 0,
          origin: location.origin,
        },
        events: {
          onReady: () => {
            if (dead) return;
            yt = player;
            applyVolume();
            events.onReady();
          },
          onError: (e: { data: number }) => events.onError(YT_ERRORS[e.data] ?? 'YouTube could not play this video.'),
          onAutoplayBlocked: () => {
            if (priming === null) return events.onBlocked();
            priming = null; // the thumbnail stays; nothing the viewer needs to act on
            applyVolume();
          },
          onStateChange: ({ data }: { data: number }) => {
            if (dead || !yt) return;
            if (priming !== null) {
              if (data !== YT.PLAYING) return;
              const position = priming;
              priming = null;
              lastCommand = Date.now();
              yt.pauseVideo();
              yt.seekTo(position, true);
              applyVolume();
              return;
            }
            const echo = Date.now() - lastCommand < ECHO_MS;
            if (data === YT.PLAYING) {
              playedSinceCommand = true;
              if (wanted === 'paused' && !echo) {
                wanted = 'playing';
                events.onUserToggle(true, yt.getCurrentTime());
              }
            } else if (data === YT.PAUSED && wanted === 'playing' && !echo && playedSinceCommand && !document.hidden) {
              // YouTube reports "paused" just before "ended"; that is not someone pressing pause.
              if (yt.getDuration() - yt.getCurrentTime() < 1) return;
              wanted = 'paused';
              events.onUserToggle(false, yt.getCurrentTime());
            }
          },
        },
      });
      raw = player;
    })
    .catch(() => {
      if (!dead) events.onError('YouTube did not load. An ad blocker or your network may be blocking it.');
    });

  const command = () => {
    lastCommand = Date.now();
    playedSinceCommand = false;
  };

  return {
    play(position) {
      if (!yt) return;
      wanted = 'playing';
      command();
      if (priming !== null) {
        priming = null;
        applyVolume();
      }
      if (Math.abs(yt.getCurrentTime() - position) > 0.5) yt.seekTo(position, true);
      yt.playVideo();
    },
    pause(position, slack) {
      if (!yt) return;
      wanted = 'paused';
      command();
      const state = yt.getPlayerState();
      if (state === YT.CUED || state === YT.UNSTARTED) {
        if (position < 0.5) return; // not started yet: the thumbnail is the right thing to show
        priming = position;
        applyVolume();
        yt.seekTo(position, true);
        yt.playVideo();
        return;
      }
      if (priming !== null) {
        priming = position; // still getting there; just stop somewhere else
        return;
      }
      yt.pauseVideo();
      if (Math.abs(yt.getCurrentTime() - position) > slack) yt.seekTo(position, true);
    },
    seek(position) {
      if (!yt) return;
      lastCommand = Date.now();
      yt.seekTo(position, true);
    },
    nudge: () => false,
    time: () => yt?.getCurrentTime() ?? 0,
    duration: () => yt?.getDuration() ?? 0,
    isPlaying: () => {
      if (priming !== null) return false;
      const s = yt?.getPlayerState();
      return s === YT.PLAYING || s === YT.BUFFERING;
    },
    hasEnded: () => yt?.getPlayerState() === YT.ENDED,
    setVolume(level, muted) {
      volume = { level, muted };
      applyVolume();
    },
    destroy() {
      dead = true;
      raw?.destroy();
      mount.replaceChildren();
    },
  };
}
