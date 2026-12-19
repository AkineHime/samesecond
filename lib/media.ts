const YT_ID = /^[\w-]{11}$/;

function parseStart(value: string | null): number {
  if (!value) return 0;
  if (/^\d+s?$/.test(value)) return parseInt(value, 10);
  const m = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

export type ParsedLink = { kind: 'youtube' | 'drive' | 'file'; src: string; title: string; start: number };

/** Turns whatever someone pasted into something playable, or returns an error to show them. */
export function parseLink(input: string, allowHttp = false): ParsedLink | { error: string } {
  const raw = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { error: 'That is not a valid link.' };
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  if (['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const parts = url.pathname.split('/').filter(Boolean);
    const id =
      host === 'youtu.be'
        ? parts[0]
        : ['shorts', 'live', 'embed'].includes(parts[0])
          ? parts[1]
          : url.searchParams.get('v');
    if (!id || !YT_ID.test(id)) return { error: 'That YouTube link does not point to a video.' };
    const start = parseStart(url.searchParams.get('t') ?? url.searchParams.get('start'));
    return { kind: 'youtube', src: id, title: 'YouTube video', start };
  }
  if (host === 'drive.google.com') {
    const id = url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
    if (!id || !/^[\w-]{10,100}$/.test(id)) return { error: 'That Drive link does not point to a file.' };
    return { kind: 'drive', src: id, title: 'Google Drive video', start: 0 };
  }
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) {
    return { error: 'Video links must start with https://' };
  }
  if (!/\.(mp4|webm|m4v)$/i.test(url.pathname)) {
    return { error: 'Use a YouTube or Google Drive link, or a direct link to an .mp4 or .webm file.' };
  }
  const name = url.pathname.split('/').pop()!;
  let title = name;
  try {
    title = decodeURIComponent(name);
  } catch {}
  return { kind: 'file', src: url.href, title: title.slice(0, 120), start: 0 };
}
