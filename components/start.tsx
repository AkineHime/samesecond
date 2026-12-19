'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { parseLink } from '@/lib/media';

/** The room's address is the only key to it, so it has to be impossible to guess. */
function newRoomId(): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 characters, so `% 32` is unbiased
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => alphabet[b % 32]).join('');
}

export function Start() {
  const router = useRouter();
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (link.trim()) {
          const parsed = parseLink(link, true);
          if ('error' in parsed) return setError(parsed.error);
          sessionStorage.setItem('pending-link', link);
        }
        router.push(`/r/${newRoomId()}`);
      }}
    >
      <label htmlFor="start-link">Video link (you can also add it later)</label>
      <div className="row">
        <input
          id="start-link"
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="YouTube, Google Drive or .mp4 link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
        <button className="primary">Open a room</button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
