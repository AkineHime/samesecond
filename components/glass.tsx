'use client';
import { useEffect, useRef } from 'react';

// Written out in full so the build can give each file a name that browsers may keep forever.
const PICTURES = {
  1920: [new URL('../assets/hill-1920.avif', import.meta.url), new URL('../assets/sky-1920.avif', import.meta.url)],
  3840: [new URL('../assets/hill-3840.avif', import.meta.url), new URL('../assets/sky-3840.avif', import.meta.url)],
  phone: [new URL('../assets/hill-phone.avif', import.meta.url), new URL('../assets/sky-phone.avif', import.meta.url)],
};

const PANES = '.side, .topbar, .room > main, .panel, .glass';
const MAX_PANES = 8;

const VERTEX = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0, 1); }`;

/**
 * A painted landscape in two layers: clouds drift behind the hills, their shadows cross the fields, and wind moves the
 * grass. Clear, thick glass lies on it. The middle of a pane is see-through; light bends only in the rounded edge, a
 * little differently per colour, as in real glass. The scene is costly, so each pixel asks for it once wherever it can.
 */
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D hill; // see-through above the horizon
uniform sampler2D sky;
uniform float drift;    // how far the clouds have come, in widths of the picture
uniform float time;     // seconds, starting over every 600
uniform vec2 size;      // of the canvas, in CSS pixels
uniform float density;  // device pixels per CSS pixel
uniform float aspect;   // of the picture
uniform vec4 panes[${MAX_PANES}]; // centre, half size
uniform float radii[${MAX_PANES}];
uniform int count;
out vec4 color;

vec3 scene(vec2 p) {
  vec2 cover = size.x / size.y > aspect ? vec2(size.x, size.x / aspect) : vec2(size.y * aspect, size.y);
  vec2 uv = (p - (size - cover) * vec2(.5, .2)) / cover; // wide windows lose grass before sky: the title needs it
  float near = smoothstep(.72, 1., uv.y); // only the grass bends, and most at the front
  float wind = sin(time * 1.2566 + uv.x * 9.) + .5 * sin(time * 2.0944 + uv.x * 23. + uv.y * 6.);
  vec4 ground = texture(hill, uv + vec2(.0035 * near * wind, 0));
  vec2 air = vec2(uv.x - drift, uv.y);
  vec2 turn = time * 6.28319 / 600. * vec2(7, 5);
  vec3 above = texture(sky, air + .005 * vec2(sin(air.y * 11. + turn.x), sin(air.x * 9. + turn.y))).rgb;
  float cloud = textureLod(sky, vec2(air.x, uv.y * .45), 6.).r; // clouds are the only red in the sky
  ground.rgb *= 1.02 - .14 * smoothstep(.25, .8, cloud) * smoothstep(.5, .62, uv.y); // on the fields, not the far mountains
  return mix(above, ground.rgb, ground.a);
}
float edge(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
// Holds back bright clouds so that white text stays readable (at least 4.5 to 1) without hiding the view.
vec3 smoke(vec3 c) {
  vec3 l = pow(c, vec3(2.2));
  float y = dot(l, vec3(.2126, .7152, .0722));
  l *= mix(vec3(1), vec3(.3, .95, 2.1), smoothstep(.12, .6, y)); // clouds take on the sky, not a muddy grey
  y = dot(l, vec3(.2126, .7152, .0722));
  l /= 1. + y / .15;
  return pow(l, vec3(1. / 2.2));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * density - gl_FragCoord.y) / density;
  float shade = 0.;
  for (int i = 0; i < count; i++) {
    vec2 q = p - panes[i].xy, h = panes[i].zw;
    float r = min(radii[i], min(h.x, h.y));
    float d = edge(q, h, r);
    if (d > 0.) {
      shade = max(shade, .34 * exp(-max(edge(q - vec2(0, 8), h, r), 0.) / 14.));
      continue;
    }
    vec2 lens = panes[i].xy + q * .97;
    float band = min(30., min(h.x, h.y) * .7);
    if (d <= -band) { // the clear middle
      color = vec4(smoke(scene(lens)), 1);
      return;
    }
    vec2 e = vec2(.5, 0);
    vec2 n = normalize(vec2(edge(q + e.xy, h, r) - edge(q - e.xy, h, r), edge(q + e.yx, h, r) - edge(q - e.yx, h, r)) + 1e-5);
    float t = clamp(1. + d / band, 0., 1.);
    float bend = band * 2.4 * t * t * t;
    vec3 c = smoke(vec3(scene(lens - n * bend * .86).r, scene(lens - n * bend).g, scene(lens - n * bend * 1.14).b));
    float light = dot(n, normalize(vec2(-.55, -.84)));
    float rim = smoothstep(-1.6, -.5, d) * smoothstep(0., -.5, d);
    c += rim * (.26 + .5 * light * light);
    c += .13 * t * t * t * max(light, 0.) + .05 * t * t * t * max(-light, 0.);
    color = vec4(c, 1);
    return;
  }
  color = vec4(scene(p) * (1. - shade), 1);
}`;

// The clouds sail out and back, so the middle of the sky stays open for the title.
const CLOUD_REACH = 0.035; // picture widths
const CLOUD_SECONDS = 120; // there and back; divides 600
const FRAME_MS = 33;

/**
 * The background of every page: the moving landscape, with the glass of every pane drawn into it. Without WebGL the
 * plain picture and tinted panes from the stylesheet remain; people who ask for less motion get a still picture.
 */
export function Glass() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) return;
    const root = document.documentElement;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return console.error('glass:', gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle covers it all
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const where = { size: uniform('size'), density: uniform('density'), drift: uniform('drift'), time: uniform('time'), aspect: uniform('aspect'), panes: uniform('panes'), radii: uniform('radii'), count: uniform('count') };

    let stopped = false;
    let frame = 0;
    let picture: keyof typeof PICTURES | undefined; // the size wanted now
    const textures: (WebGLTexture | null)[] = [null, null];
    let ready = false;
    let drawn = '';

    gl.uniform1i(uniform('hill'), 0);
    gl.uniform1i(uniform('sky'), 1);

    const load = async (wanted: keyof typeof PICTURES) => {
      picture = wanted;
      const layers = PICTURES[wanted].map((url) => {
        const image = new Image();
        image.src = url.href;
        return image;
      });
      try {
        await Promise.all(layers.map((image) => image.decode()));
      } catch {
        return;
      }
      if (stopped || picture !== wanted) return;
      layers.forEach((image, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.deleteTexture(textures[unit]);
        gl.bindTexture(gl.TEXTURE_2D, (textures[unit] = gl.createTexture()));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        // Mirrored, so no edge shows when clouds drift or grass bends.
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      });
      gl.uniform1f(where.aspect, layers[0].naturalWidth / layers[0].naturalHeight);
      ready = true;
      drawn = '';
      draw();
    };

    const draw = () => {
      if (stopped) return;
      const width = root.clientWidth;
      const height = Math.max(document.body.offsetHeight, root.clientHeight);
      const density = Math.min(devicePixelRatio, 1.5, 4096 / Math.max(width, height));
      const wanted = width < 700 && height > width ? 'phone' : width * density > 1920 ? 3840 : 1920;
      if (wanted !== picture) void load(wanted);
      if (!ready) return;
      const found = [...document.querySelectorAll<HTMLElement>(PANES)].slice(0, MAX_PANES);
      const panes = found.flatMap((el) => {
        const b = el.getBoundingClientRect();
        return [b.left + scrollX + b.width / 2, b.top + scrollY + b.height / 2, b.width / 2, b.height / 2];
      });
      const now = [width, height, density, ...panes].join();
      if (now === drawn) return;
      drawn = now;
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      canvas.style.height = `${height}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(where.size, width, height);
      gl.uniform1f(where.density, density);
      gl.uniform1i(where.count, found.length);
      if (found.length) {
        gl.uniform4fv(where.panes, panes);
        gl.uniform1fv(where.radii, found.map((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius)));
      }
      paint();
      root.dataset.glass = 'clear';
    };

    const paint = () => {
      const seconds = Date.now() / 1000; // the same clouds at the same second for everyone
      gl.uniform1f(where.drift, CLOUD_REACH * Math.sin(((seconds % CLOUD_SECONDS) / CLOUD_SECONDS) * 2 * Math.PI));
      gl.uniform1f(where.time, seconds % 600);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let last = 0;
    let tick = 0;
    const animate = (now: number) => {
      tick = requestAnimationFrame(animate); // the browser pauses this in hidden tabs
      if (!drawn || stopped || still.matches || document.fullscreenElement || now - last < FRAME_MS - 4) return;
      last = now;
      paint();
    };
    tick = requestAnimationFrame(animate);

    const sizes = new ResizeObserver(() => draw());
    const watch = () => {
      frame = 0;
      sizes.disconnect();
      sizes.observe(document.body); // observing always reports once, which draws
      document.querySelectorAll(PANES).forEach((el) => sizes.observe(el));
    };
    // Panes come and go with the page: look again when elements were added.
    const changes = new MutationObserver(() => (frame ||= requestAnimationFrame(watch)));
    changes.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', draw);
    const lost = () => {
      stopped = true;
      delete root.dataset.glass;
    };
    canvas.addEventListener('webglcontextlost', lost);
    watch();
    return () => {
      lost();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(tick);
      sizes.disconnect();
      changes.disconnect();
      window.removeEventListener('resize', draw);
      canvas.removeEventListener('webglcontextlost', lost);
    };
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
