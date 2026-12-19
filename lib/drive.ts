/**
 * Streams a shared Google Drive video through the official API, which supports seeking.
 * The key ends up in every viewer's browser, so it must be restricted to the Drive API and this site.
 */
export async function resolveDrive(id: string, origin: string): Promise<{ src: string; title: string } | { error: string }> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) return { error: 'Google Drive links are not set up on this site.' };
  const base = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`;
  let res: Response;
  try {
    res = await fetch(`${base}?fields=name,mimeType&supportsAllDrives=true&key=${encodeURIComponent(key)}`, {
      headers: { Referer: `${origin}/` }, // satisfies the key's website restriction
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
  } catch {
    return { error: 'Google Drive did not answer. Try again.' };
  }
  if (res.status === 404) {
    return { error: 'Drive cannot open that file. Set its sharing to "Anyone with the link" first.' };
  }
  if (!res.ok) {
    console.error('drive:', res.status, (await res.text()).slice(0, 500));
    return { error: 'Google Drive refused the request. The API key or its limits need checking.' };
  }
  const file = (await res.json()) as { name?: string; mimeType?: string };
  if (file.mimeType !== 'video/mp4' && file.mimeType !== 'video/webm') {
    return { error: 'That Drive file is not an .mp4 or .webm video.' };
  }
  return {
    src: `${base}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(key)}`,
    title: (file.name ?? 'Google Drive video').slice(0, 120),
  };
}
