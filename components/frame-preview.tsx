'use client';
import { useEffect, useRef } from 'react';

/** The picture at a point in a video file, from a second, silent copy that is only ever seeked. */
export function FramePreview({ src, time, at }: { src: string; time: number; at: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const wanted = useRef(time);

  // One jump at a time: moving the mouse quickly would otherwise queue up dozens of downloads.
  const seek = () => {
    const v = video.current;
    if (!v || v.seeking || v.readyState < 1) return;
    if (Math.abs(v.currentTime - wanted.current) > 0.5) v.currentTime = wanted.current;
  };

  useEffect(() => {
    wanted.current = time;
    seek();
  }, [time]);

  useEffect(() => {
    const v = video.current!;
    v.src = src;
    return () => {
      v.removeAttribute('src');
      v.load(); // stops the download
    };
  }, [src]);

  return (
    <span className="frame-preview" style={{ left: `calc(${at} * (100% - 176px))` }} aria-hidden="true">
      <video ref={video} muted playsInline preload="metadata" onLoadedMetadata={seek} onSeeked={seek} />
    </span>
  );
}
