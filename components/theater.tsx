'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { FramePreview } from './frame-preview';
import { createFilePlayer, createYouTubePlayer, type Player } from '@/lib/players';
import { expectedPosition, formatTime } from '@/lib/sync';
import type { Media, Playback } from '@/lib/types';

const TICK_MS = 250;
const THUMB_PX = 12; // the slider's handle; its centre stops half of this short of each end
/** CSS position of a point on the timeline, allowing for the handle's width. */
const along = (fraction: number) => `calc(${THUMB_PX / 2}px + ${fraction} * (100% - ${THUMB_PX}px))`;
const JUMP_GAP = 1; // seconds out of step before we jump
const NUDGE_GAP = 0.15; // below this nobody can tell
const PAUSE_SLACK = 1.5; // a pause reaches friends a moment late; that is not worth a black flash
const ROGUE_MS = 1500; // how long our player may run in a paused room before we stop it
const PREVIEW_MS = 300; // how often the picture follows the handle during a drag
const JUMP_COOLDOWN_MS = 4000; // gives a slow connection time to buffer between jumps

type Props = {
  media: Media;
  playback: Playback;
  /** The first video in the queue, if any. */
  nextKey: string | undefined;
  serverNow: () => number;
  send: (command: Record<string, unknown>) => Promise<string | null>;
  onProblem: (message: string | null) => void;
};

/** Mounted once per video: the parent gives it `key={media.key}`. */
export function Theater({ media, playback, nextKey, serverNow, send, onProblem }: Props) {
  // Plain strings, because `media` is a new object on every update and must not rebuild the player.
  const { key: mediaKey, kind, src } = media;
  const stage = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const player = useRef<Player | null>(null);
  const latest = useRef(playback);
  const lastJump = useRef(0);
  const dragging = useRef(false);
  const lastPreview = useRef(0);
  const sending = useRef(0); // commands on their way to the server
  const rogueSince = useRef(0);

  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [view, setView] = useState({ time: playback.position, duration: 0, ended: false, finished: false });
  const [sound, setSound] = useState({ volume: 1, muted: false });
  const [hover, setHover] = useState<{ time: number } | null>(null);
  const [canFullscreen, setCanFullscreen] = useState(false);

  const command = useCallback(
    async (type: 'play' | 'pause' | 'seek', position: number) => {
      sending.current++;
      try {
        onProblem(await send({ type, position: Math.max(0, position), mediaKey }));
      } finally {
        sending.current--;
      }
    },
    [send, mediaKey, onProblem],
  );

  /** Moves our player to where the room is. `exact` is set right after someone pressed something. */
  const align = useCallback(
    (exact: boolean) => {
      const p = player.current;
      if (!p) return;
      // The viewer just clicked the player itself: do not undo that while the room is being told.
      if (!exact && (sending.current > 0 || dragging.current)) return;
      const room = latest.current;
      const target = expectedPosition(room, serverNow());
      const length = p.duration();
      const waiting = room.playing && serverNow() < room.updatedAt; // the next video, about to start
      if (!room.playing || waiting) {
        const slack = room.action === 'pause' ? PAUSE_SLACK : 0.3;
        if (exact) p.pause(target, slack);
        else if (!p.isPlaying()) rogueSince.current = 0;
        else if (!rogueSince.current) rogueSince.current = Date.now(); // may be a click still buffering
        else if (Date.now() - rogueSince.current > ROGUE_MS) {
          rogueSince.current = 0;
          p.pause(target, slack);
        }
        return;
      }
      rogueSince.current = 0;
      if (length && target >= length - 0.3) return; // let it run out on its own
      if (!p.isPlaying()) {
        if (exact || Date.now() - lastJump.current > JUMP_COOLDOWN_MS) {
          lastJump.current = Date.now();
          p.play(target);
        }
        return;
      }
      const behind = target - p.time();
      const gap = Math.abs(behind);
      if (gap > (exact ? 0.3 : JUMP_GAP)) {
        if (exact || Date.now() - lastJump.current > JUMP_COOLDOWN_MS) {
          lastJump.current = Date.now();
          p.seek(target);
        }
      } else {
        p.nudge(gap > NUDGE_GAP ? (behind > 0 ? 1.06 : 0.94) : 1);
      }
    },
    [serverNow],
  );

  useEffect(() => {
    const events = {
      onReady: () => {
        setReady(true);
        align(true);
      },
      onError: (message: string) => onProblem(message),
      onBlocked: () => setBlocked(true),
      onUserToggle: (playing: boolean, position: number) => void command(playing ? 'play' : 'pause', position),
    };
    const p =
      kind === 'youtube'
        ? createYouTubePlayer(mount.current!, src, latest.current.position, events)
        : createFilePlayer(mount.current!, src, events);
    player.current = p;
    return () => {
      player.current = null;
      p.destroy();
    };
  }, [kind, src, align, command, onProblem]);

  useEffect(() => {
    latest.current = playback;
    if (!playback.playing) setBlocked(false);
    align(true);
  }, [playback, align]);

  useEffect(() => {
    const timer = setInterval(() => {
      const p = player.current;
      if (!p) return;
      align(false);
      const duration = p.duration();
      const room = latest.current;
      setView((v) => ({
        // While paused, show the room's position: a cued YouTube video reports 0.
        time: dragging.current ? v.time : room.playing ? p.time() : room.position,
        duration,
        ended: p.hasEnded() || (duration > 0 && expectedPosition(room, serverNow()) >= duration),
        // Stricter, as it moves everyone on: during an advert YouTube may report the advert's length.
        finished: room.playing && p.hasEnded() && expectedPosition(room, serverNow()) >= duration - 2,
      }));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [align, serverNow]);

  useEffect(() => {
    setCanFullscreen(document.fullscreenEnabled === true);
    const saved = Number(localStorage.getItem('volume') ?? 1);
    if (saved >= 0 && saved <= 1) setSound({ volume: saved, muted: false });
  }, []);

  useEffect(() => {
    player.current?.setVolume(sound.volume, sound.muted);
    localStorage.setItem('volume', String(sound.volume));
  }, [sound, ready]);

  // React's onChange fires on every step of a drag; the native event fires once, on release.
  useEffect(() => {
    const el = slider.current!;
    const commit = () => {
      dragging.current = false;
      void command('seek', Number(el.value));
    };
    // No change event comes when the handle is dropped where it started.
    const release = () => setTimeout(() => dragging.current && commit(), 100);
    el.addEventListener('change', commit);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      el.removeEventListener('change', commit);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [command]);

  const playNext = useCallback(() => {
    if (nextKey) void send({ type: 'next', key: nextKey, mediaKey }).then(onProblem);
  }, [nextKey, send, mediaKey, onProblem]);
  useEffect(() => {
    if (view.finished) playNext();
  }, [view.finished, playNext]);

  /** While dragging, our own picture follows the handle. The room moves only on release. */
  const preview = (time: number) => {
    if (Date.now() - lastPreview.current < PREVIEW_MS) return;
    lastPreview.current = Date.now();
    if (latest.current.playing) player.current?.seek(time);
    else player.current?.pause(time, 0.3);
  };

  const playing = playback.playing && !view.ended;
  const toggle = useCallback(() => {
    const now = player.current?.time() ?? 0;
    if (playing) {
      player.current?.pause(now, PAUSE_SLACK); // stop here at once instead of waiting for the server
      void command('pause', now);
    } else void command('play', view.ended ? 0 : latest.current.position);
  }, [playing, view.ended, command]);
  const skip = useCallback(
    (by: number) => {
      const at = expectedPosition(latest.current, serverNow()) + by;
      void command('seek', view.duration ? Math.min(at, view.duration - 1) : at);
    },
    [command, serverNow, view.duration],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, button, a, select')) return;
      if (e.key === ' ' || e.key === 'k') toggle();
      else if (e.key === 'ArrowLeft') skip(-10);
      else if (e.key === 'ArrowRight') skip(10);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, skip]);

  const length = view.duration;
  const progress = view.duration ? Math.min(view.time / view.duration, 1) : 0;
  const shown = hover ? hover.time / view.duration : progress;
  const chapters = (media.chapters ?? []).filter((c) => !length || c.start < length);
  // The line is drawn in pieces, one per section, or as a single piece.
  const pieces = (chapters.length ? chapters : [{ start: 0, title: '' }]).map((c, i) => ({
    start: c.start,
    end: chapters[i + 1]?.start ?? (length || 1),
  }));
  const at = hover ? hover.time : -1;
  const sectionAt = (time: number) => chapters.findLast((c) => c.start <= time)?.title;

  return (
    <div className="stage" ref={stage}>
      <div className="screen" ref={mount} />
      {blocked && (
        <div className="blocked">
          <span>Your browser paused the sound until you tap.</span>
          <button
            className="primary"
            onClick={() => {
              setBlocked(false);
              player.current?.play(expectedPosition(latest.current, serverNow()));
            }}
          >
            Start playing
          </button>
        </div>
      )}
      <div className="controls">
        <div className="timeline">
          <div className="line" aria-hidden="true">
            {pieces.map((p) => (
              <span
                key={p.start}
                className={at >= p.start && at < p.end ? 'piece active' : 'piece'}
                style={{ left: `${(p.start / (length || 1)) * 100}%`, width: `calc(${((p.end - p.start) / (length || 1)) * 100}% - ${p.end < length ? 2 : 0}px)` }}
              >
                <i style={{ width: `${Math.min(Math.max((view.time - p.start) / (p.end - p.start), 0), 1) * (length ? 100 : 0)}%` }} />
              </span>
            ))}
          </div>
          <input
            ref={slider}
            className="seek"
            type="range"
            aria-label="Position in video"
            aria-valuetext={`${formatTime(view.time)} of ${formatTime(view.duration)}${sectionAt(view.time) ? `, ${sectionAt(view.time)}` : ''}`}
            min={0}
            max={view.duration || 1}
            step={1}
            disabled={!ready || !view.duration}
            value={Math.min(view.time, view.duration || 1)}
            onPointerMove={(e) => {
              if (!view.duration) return;
              const box = e.currentTarget.getBoundingClientRect();
              const x = Math.min(Math.max(e.clientX - box.left, THUMB_PX / 2), box.width - THUMB_PX / 2);
              setHover({ time: ((x - THUMB_PX / 2) / (box.width - THUMB_PX)) * view.duration });
            }}
            onPointerLeave={() => setHover(null)}
            onPointerUp={(e) => e.pointerType !== 'mouse' && setHover(null)}
            onPointerCancel={() => setHover(null)}
            onChange={(e) => {
              dragging.current = true;
              const time = Number(e.target.value);
              setView((v) => ({ ...v, time }));
              preview(time);
            }}
          />
          {hover && kind === 'file' && <FramePreview src={src} time={hover.time} at={hover.time / view.duration} />}
          {hover && (
            <span className="time-label" style={{ left: along(shown), transform: `translateX(${-shown * 100}%)` }} aria-hidden="true">
              {formatTime(hover.time)}
              {sectionAt(hover.time) && <b>{sectionAt(hover.time)}</b>}
            </span>
          )}
        </div>
        <button className="icon-button play" onClick={toggle} disabled={!ready} aria-label={playing ? 'Pause' : view.ended ? 'Play again' : 'Play'}>
          <Icon name={playing ? 'pause' : view.ended ? 'replay' : 'play'} />
        </button>
        {nextKey && (
          <button className="icon-button" onClick={playNext} aria-label="Next video">
            <Icon name="next" />
          </button>
        )}
        <span className="duration">{ready ? `${formatTime(view.time)} / ${formatTime(view.duration)}` : 'Loading…'}</span>
        <span className="section-now">{sectionAt(view.time)}</span>
        <button className="skip" onClick={() => skip(-10)} disabled={!ready} aria-label="Back 10 seconds">
          −10
        </button>
        <button className="skip" onClick={() => skip(10)} disabled={!ready} aria-label="Forward 10 seconds">
          +10
        </button>
        <div className="sound">
          <button
            className="icon-button"
            onClick={() => setSound((v) => ({ ...v, muted: !v.muted }))}
            aria-label={sound.muted ? 'Unmute' : 'Mute'}
          >
            <Icon name={sound.muted || sound.volume === 0 ? 'muted' : 'volume'} />
          </button>
          <input
            className="volume"
            type="range"
            aria-label="Volume, only for you"
            min={0}
            max={1}
            step={0.05}
            value={sound.muted ? 0 : sound.volume}
            onChange={(e) => setSound({ volume: Number(e.target.value), muted: false })}
          />
        </div>
        {canFullscreen && (
          <button
            className="icon-button"
            aria-label="Full screen"
            onClick={() =>
              document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen()
            }
          >
            <Icon name="fullscreen" />
          </button>
        )}
      </div>
    </div>
  );
}
