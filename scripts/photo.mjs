// Turns the landscape photo into the layers behind every page: muted colours, a darker sky for the title, and the sky
// cut out along the mountains so its clouds can move.
// Run `node scripts/photo.mjs <photo.jpg>`. Writes assets/{hill,sky,hills}-{1920,3840,phone}.avif.
import sharp from 'sharp'; // comes with Next.js

const W = 3840;
const H = 2400;
const raw = (image) => image.removeAlpha().raw().toBuffer();
const asImage = (data, width, height, channels) => sharp(data, { raw: { width, height, channels } });
const photo = sharp(process.argv[2]).resize(W, H, { fit: 'cover' });

// The skyline: in each column, the sharpest step from bright sky to dark land, without jumps between columns. A rough
// line drawn by eye, in pixels of a 1280x800 copy, keeps it on the far mountains instead of the hills in front.
const near = (x) => (x > 78 && x < 110 ? 3 : 10); // closest where the near forest meets the mountain
const GUIDE = [[0, 181], [77, 205], [110, 197], [215, 173], [320, 155], [373, 155], [565, 179], [640, 158], [736, 187], [821, 200], [885, 222], [1003, 251], [1056, 279], [1109, 274], [1280, 336]];
const guide = (x) => {
  const i = Math.max(GUIDE.findIndex(([to]) => to > x), 1);
  const [[x0, y0], [x1, y1]] = [GUIDE[i - 1], GUIDE[i]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};
const w = 1280;
const h = 800;
const grey = await raw(sharp(await photo.clone().png().toBuffer()).resize(w, h).blur(1.2).toColourspace('b-w'));
const REACH = 3; // steepest slope, in rows per column
const step = (x, y) => (Math.abs(y - guide(x)) > near(x) ? -Infinity : grey[(y - 3) * w + x] - grey[(y + 3) * w + x]);
let best = Float64Array.from({ length: h }, (_, y) => step(0, y));
const from = [];
for (let x = 1; x < w; x++) {
  const next = new Float64Array(h).fill(-Infinity);
  const back = new Int16Array(h);
  for (let y = 0; y < h; y++) {
    for (let d = -REACH; d <= REACH; d++) {
      const score = (best[y + d] ?? -Infinity) - Math.abs(d) * 0.8;
      if (score > next[y]) [next[y], back[y]] = [score, y + d];
    }
    next[y] += step(x, y);
  }
  from.push(back);
  best = next;
}
const skyline = new Array(w);
skyline[w - 1] = best.indexOf(Math.max(...best));
for (let x = w - 1; x > 0; x--) skyline[x - 1] = from[x - 1][skyline[x]];

// Less colour and less light, most of all at the top, where the title is.
const shade = `<svg width="${W}" height="${H}"><linearGradient id="a" x2="0" y2="1"><stop offset="0" stop-color="#6e6c6a" stop-opacity=".62"/><stop offset=".35" stop-color="#8a837a" stop-opacity=".34"/><stop offset=".62" stop-color="#8c857c" stop-opacity="0"/></linearGradient><rect width="100%" height="100%" fill="url(#a)"/></svg>`;
const muted = await photo.clone().modulate({ saturation: 0.42, brightness: 0.8 }).png().toBuffer();
const whole = await raw(sharp(muted).composite([{ input: Buffer.from(shade), blend: 'multiply' }]));

const line = (x) => {
  const at = Math.min((x * w) / W, w - 1.001);
  const i = Math.floor(at);
  return ((skyline[i] + (skyline[i + 1] - skyline[i]) * (at - i)) * H) / h;
};
const alpha = Buffer.alloc(W * H);
const open = Buffer.from(whole);
for (let x = 0; x < W; x++) {
  const edge = line(x);
  const last = Math.round(edge) - 14; // clear of the soft edge
  for (let y = 0; y < H; y++) {
    alpha[y * W + x] = 255 * Math.min(Math.max((y - edge + 1) / 6, 0), 1);
    // Behind the mountains the sky goes on, mirrored, so moving clouds never uncover a hole.
    if (y > last) whole.copy(open, (y * W + x) * 3, (Math.abs(last - ((y - last) % last)) * W + x) * 3, (Math.abs(last - ((y - last) % last)) * W + x) * 3 + 3);
  }
}
// The mirrored part is only ever seen near the skyline: blur it, and keep the real sky sharp.
const soft = await raw(asImage(open, W, H, 3).blur(24));
for (let i = 0; i < W * H; i++) if (alpha[i]) soft.copy(open, i * 3, i * 3, i * 3 + 3);

const layers = {
  hill: await asImage(whole, W, H, 3).joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer(),
  sky: await asImage(open, W, H, 3).png().toBuffer(),
  hills: await asImage(whole, W, H, 3).png().toBuffer(),
};
for (const [tag, width, quality] of [['3840', 3840, 48], ['1920', 1920, 55], ['phone', 1920, 55]]) {
  for (const [name, layer] of Object.entries(layers)) {
    const full = await sharp(layer).resize(width).png().toBuffer();
    const area = tag === 'phone' ? { left: 500, top: 0, width: 920, height: 1200 } : { left: 0, top: 0, width, height: width * 0.625 }; // a phone sees only the middle
    const out = await sharp(full).extract(area).avif({ quality: name === 'sky' ? 60 : quality }).toFile(`assets/${name}-${tag}.avif`);
    console.log(name, tag, `${out.width}x${out.height}`, `${out.size >> 10} KB`);
  }
}
