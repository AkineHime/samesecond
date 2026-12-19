'use client';
import { upload } from '@vercel/blob/client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

type Send = (command: Record<string, unknown>) => Promise<string | null>;

/** Catches files that would upload for minutes and then not play (HEVC, MKV renamed to .mp4…). */
function canPlay(file: File): Promise<boolean> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      video.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), 10_000);
    video.onloadeddata = () => finish(video.videoWidth > 0);
    video.onerror = () => finish(false);
    video.preload = 'auto';
    video.muted = true;
    video.src = url;
  });
}

export function Loader({ send, onQueued }: { send: Send; onQueued: () => void }) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploads, setUploads] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [percent, setPercent] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch('/api/upload')
      .then((r) => r.json())
      .then((r: { enabled?: boolean }) => setUploads(r.enabled === true))
      .catch(() => {});
    return () => abort.current?.abort();
  }, []);

  const loadLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const type = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'queue' ? 'queue' : 'load';
    if (!link.trim()) return setError('Paste a link first.');
    setBusy(true);
    const problem = await send({ type, url: link });
    setError(problem);
    if (!problem) {
      setLink('');
      if (type === 'queue') onQueued();
    }
    setBusy(false);
  };

  const uploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const picked = file.current?.files?.[0];
    if (!picked) return setError('Choose a video file first.');
    setError(null);
    setBusy(true);
    const controller = (abort.current = new AbortController());
    try {
      if (!(await canPlay(picked))) {
        throw new Error('Browsers cannot play that file. Convert it to MP4 (H.264 video, AAC audio) first.');
      }
      const check = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'check', passcode, size: picked.size }),
      });
      if (!check.ok) throw new Error(((await check.json()) as { error?: string }).error);
      setPercent(0);
      const ext = picked.type === 'video/webm' ? 'webm' : 'mp4';
      const blob = await upload(`videos/video.${ext}`, picked, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        clientPayload: JSON.stringify({ passcode, size: picked.size }),
        contentType: `video/${ext}`,
        multipart: picked.size > 20 * 1024 * 1024,
        abortSignal: controller.signal,
        onUploadProgress: (p) => setPercent(p.percentage),
      });
      const problem = await send({ type: 'queue', url: blob.url, title: picked.name });
      if (problem) throw new Error(problem);
      onQueued();
      if (file.current) file.current.value = '';
    } catch (err) {
      setError(
        controller.signal.aborted ? 'Upload cancelled.' : (err as Error).message || 'The upload failed. Try again.',
      );
    } finally {
      setBusy(false);
      setPercent(null);
    }
  };

  return (
    <section className="loader" aria-label="Choose a video">
      <form className="linkbar" onSubmit={loadLink}>
        <Icon name="link" />
          <input
            id="link"
            aria-label="Video link"
            type="text"
            inputMode="url"
            autoComplete="off"
            placeholder="Paste a YouTube, Google Drive or .mp4 link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <button value="load" className="primary" disabled={busy} title="Open it now for everyone">
            Load
          </button>
          <button value="queue" disabled={busy} title="Play it after the current video">
            Queue
          </button>
      </form>
      {uploads && (
        <details>
          <summary>
            <Icon name="upload" />
            Upload
          </summary>
          <form className="popover" onSubmit={uploadFile}>
            <p className="hint" id="upload-hint">
              MP4 or WebM, up to 500 MB. Anyone in the room can watch it, and it is deleted after about a day.
              It joins the queue, or opens right away if nothing is on.
            </p>
            <div className="row">
              <input ref={file} type="file" accept="video/mp4,video/webm" aria-label="Video file" aria-describedby="upload-hint" />
              <input
                type="password"
                autoComplete="off"
                aria-label="Upload passcode"
                placeholder="Upload passcode"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
              />
              {percent === null ? (
                <button disabled={busy}>{busy ? 'Checking…' : 'Upload'}</button>
              ) : (
                <button type="button" onClick={() => abort.current?.abort()}>
                  Cancel
                </button>
              )}
            </div>
            {percent !== null && (
              <div className="row">
                <progress max={100} value={percent} aria-label="Upload progress" />
                <span className="duration">{Math.round(percent)}%</span>
              </div>
            )}
          </form>
        </details>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
