import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseChapters } from '../lib/chapters.ts';
import { parseLink } from '../lib/media.ts';
import { expectedPosition, formatTime } from '../lib/sync.ts';

test('YouTube links in every common shape', () => {
  for (const u of [
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=PL1',
    'https://youtu.be/aqz-KE-bpKQ?si=abc',
    'm.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://youtube.com/shorts/aqz-KE-bpKQ',
    'https://www.youtube.com/live/aqz-KE-bpKQ',
    ' https://music.youtube.com/watch?v=aqz-KE-bpKQ ',
  ]) {
    const r = parseLink(u);
    assert.ok(!('error' in r), u);
    assert.equal(r.src, 'aqz-KE-bpKQ');
  }
});

test('start times', () => {
  const start = (t: string) => {
    const r = parseLink(`https://youtu.be/aqz-KE-bpKQ?t=${t}`);
    return 'error' in r ? -1 : r.start;
  };
  assert.deepEqual(['90', '90s', '1m30s', '1h2m3s', 'junk'].map(start), [90, 90, 90, 3723, 0]);
});

test('direct links and rejections', () => {
  const ok = parseLink('https://x.example/a/My%20film.mp4?token=1');
  assert.ok(!('error' in ok));
  assert.equal(ok.title, 'My film.mp4');
  for (const bad of [
    '',
    'hello',
    'javascript:alert(1)//x.mp4',
    'http://x.example/a.mp4',
    'https://x.example/page',
    'https://youtube.com/@someone',
    'https://notyoutube.com/watch?v=aqz-KE-bpKQ',
    'data:video/mp4,x.mp4',
  ]) {
    assert.ok('error' in parseLink(bad), bad);
  }
});

test('Google Drive links', () => {
  for (const u of [
    'https://drive.google.com/file/d/1AbC_def-GHIjkl/view?usp=sharing',
    'https://drive.google.com/open?id=1AbC_def-GHIjkl',
  ]) {
    const r = parseLink(u);
    assert.ok(!('error' in r), u);
    assert.deepEqual([r.kind, r.src], ['drive', '1AbC_def-GHIjkl']);
  }
  assert.ok('error' in parseLink('https://drive.google.com/drive/folders/1AbC_def-GHIjkl'));
});

test('expected position', () => {
  const p = { mediaKey: 'k', playing: true, position: 10, updatedAt: 1000, action: 'play', by: 'a' } as const;
  assert.equal(expectedPosition(p, 3500), 12.5);
  assert.equal(expectedPosition(p, 500), 10); // clock skew never rewinds
  assert.equal(expectedPosition({ ...p, playing: false }, 99999), 10);
});

test('time format', () => {
  assert.deepEqual([0, 65, 3661, NaN].map(formatTime), ['0:00', '1:05', '1:01:01', '0:00']);
});

test('sections from a description', () => {
  assert.deepEqual(
    parseChapters('My film\nUploaded at 12:30\n0:00 Intro\n(1:05) - The forest: part 1\nCredits - 1:02:03\nhttps://x.example'),
    [
      { start: 0, title: 'Intro' },
      { start: 65, title: 'The forest: part 1' },
      { start: 3723, title: 'Credits' },
    ],
  );
  assert.deepEqual(parseChapters('0:00 - 1:20 A\n1:20 - 2:00 B\n2:00 - 3:00 C').map((c) => c.title), ['A', 'B', 'C']);
  assert.deepEqual(
    parseChapters('⌨️ (0:00) Intro\n⌨️ (1:45) Set-up (short)\n⌨️ [3:00] End\nCorrection 2:10 - typo'),
    [
      { start: 0, title: 'Intro' },
      { start: 105, title: 'Set-up (short)' },
      { start: 180, title: 'End' },
    ],
  );
  for (const none of ['', '0:00 A\n1:00 B', '1:00 A\n2:00 B\n3:00 C', '0:00 A\n0:05 B\n3:00 C', '0:00 A\n2:00 B\n1:00 C']) {
    assert.deepEqual(parseChapters(none), [], none);
  }
});
