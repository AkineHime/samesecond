'use client';
import { useEffect, useRef } from 'react';

export type Mood = 'awake' | 'watching' | 'asleep';

const LINE = '#15121c';
const SKIN = '#fbe0cd';
const FACE = 'M20 46C20 69 34 81 50 81S80 69 80 46C80 27 68 18 50 18S20 27 20 46Z';

/** One eye: white, iris and shine. The iris follows the pointer through --look-x and --look-y. */
function Eye({ x, iris, glow }: { x: number; iris: string; glow: string }) {
  return (
    <g transform={`translate(${x} 56)`}>
      <ellipse rx="7.5" ry="8.5" fill="#fff" />
      <g className="iris">
        <ellipse rx="5.4" ry="7" fill={iris} />
        <ellipse cy="3" rx="3.6" ry="3.2" fill={glow} />
        <ellipse cy="-.5" rx="2.4" ry="3.4" fill={LINE} />
        <circle cx="-2" cy="-3.2" r="1.9" fill="#fff" />
      </g>
    </g>
  );
}

function Eyes({ iris, glow }: { iris: string; glow: string }) {
  return (
    <>
      <g className="eyes-open">
        <Eye x={36} iris={iris} glow={glow} />
        <Eye x={64} iris={iris} glow={glow} />
      </g>
      <path className="eyes-shut" d="M29 57q7 6 14 0M57 57q7 6 14 0" fill="none" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Flame({ x, tilt }: { x: number; tilt: number }) {
  return (
    <g transform={`translate(${x} 15) rotate(${tilt})`}>
      <g className="flame">
        <path d="M0 2C-9-3-8-12-2-17c0 4 2 5 3 5 0-5 1-9 5-13 0 7 5 10 4 18C9 0 5 4 0 2Z" fill="#35b6f2" />
        <path d="M1 0C-4-3-3-8 0-11c1 3 3 3 4 1 2 4 1 9-3 10Z" fill="#e2faff" />
      </g>
    </g>
  );
}

const RIN_HAIR = 'M50 5 59 10 70 5 73 15 87 16 84 27 96 35 86 41 92 54 80 55 76 66H24L20 55 8 54 14 41 4 35 16 27 13 16 27 15 30 5 41 10Z';
const RIN_BODY = 'M33 78C25 84 22 96 22 108H78C78 96 75 84 67 78Z';

function Rin() {
  return (
    <g className="chibi">
      <g fill="none" stroke="#fffaf0" strokeWidth="8" strokeLinejoin="round">
        <path d={RIN_HAIR} />
        <path d={RIN_BODY} />
        <path d="M24 106h52v12H24Z" />
      </g>
      <g className="tail">
        <path d="M74 102C92 104 98 92 92 82" fill="none" stroke={LINE} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M92 84c-6-3-6-9-1-14 1 4 6 5 5 10 0 3-2 5-4 4Z" fill="#35b6f2" />
      </g>
      <path d={RIN_HAIR} fill="#1d2a63" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d={RIN_BODY} fill="#1f4a41" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M40 78 50 100 60 78Z" fill="#fff" />
      <path d="M47 82h6l2 15-5 6-5-6Z" fill="#c9202b" />
      <path d="m46.5 89 7.5-3M45.5 96l9-4" stroke={LINE} strokeWidth="2" />
      <path d="M40 78 48 102M60 78 52 102" stroke={LINE} strokeWidth="1.6" />
      <ellipse cx="36" cy="111" rx="11" ry="7.5" fill="#2a2733" stroke={LINE} strokeWidth="2" />
      <ellipse cx="64" cy="111" rx="11" ry="7.5" fill="#2a2733" stroke={LINE} strokeWidth="2" />
      <circle cx="30" cy="102" r="5" fill={SKIN} stroke={LINE} strokeWidth="1.6" />
      <circle cx="70" cy="102" r="5" fill={SKIN} stroke={LINE} strokeWidth="1.6" />
      <path d="M23 50 7 42 20 63ZM77 50 93 42 80 63Z" fill={SKIN} stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d={FACE} fill={SKIN} stroke={LINE} strokeWidth="2" />
      <Eyes iris="#1f6fd6" glow="#7fd4ff" />
      <path className="brows" d="M28 44l13 4M72 44l-13 4" stroke={LINE} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M41 68q9 3 18 0-1 9-9 9t-9-9Z" fill="#8d1d2c" stroke={LINE} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M43 69l2.5 4 2.5-3.5ZM57 69l-2.5 4-2.5-3.5Z" fill="#fff" />
      <path d="M19 52 15 32C22 15 36 9 50 9s28 6 35 23l-4 20-6-13-5 10-9-14-8 15-8-15-9 14-5-10Z" fill="#27377f" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 22c6-6 12-8 18-8M60 15c6 1 10 4 14 9" fill="none" stroke="#6f8ce6" strokeWidth="3" strokeLinecap="round" />
      <Flame x={35} tilt={-14} />
      <Flame x={65} tilt={14} />
    </g>
  );
}

const YUMEKO_HAIR = 'M13 48C10 16 30 5 50 5S90 16 87 48L92 100Q84 108 76 101H24Q16 108 8 100Z';
const YUMEKO_BODY = 'M35 78C27 84 24 94 24 104H76C76 94 73 84 65 78Z';

function Yumeko() {
  return (
    <g className="chibi">
      <g fill="none" stroke="#fffaf0" strokeWidth="8" strokeLinejoin="round">
        <path d={YUMEKO_HAIR} />
        <path d="M22 100h56v18H22Z" />
      </g>
      <path d={YUMEKO_HAIR} fill="#1b1624" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M17 70l-3 26M83 70l3 26" stroke="#4a3b63" strokeWidth="2.6" strokeLinecap="round" />
      <path d={YUMEKO_BODY} fill="#d3262b" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M40 78 50 98 60 78Z" fill="#fff" />
      <path d="M38 78 50 101 62 78 67 82 52 104H48L33 82Z" fill={LINE} />
      <path d="m45 84 10 5M55 84l-10 5" stroke={LINE} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M25 101h50l5 11H20Z" fill="#55505f" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="m34 102-2 9M44 102l-1 9M56 102l1 9M66 102l2 9" stroke={LINE} strokeWidth="1.4" />
      <ellipse cx="38" cy="113" rx="9.5" ry="6.5" fill="#241f2c" stroke={LINE} strokeWidth="2" />
      <ellipse cx="62" cy="113" rx="9.5" ry="6.5" fill="#241f2c" stroke={LINE} strokeWidth="2" />
      <g className="card">
        <rect x="66" y="80" width="15" height="21" rx="2.5" transform="rotate(14 73 90)" fill="#fffaf0" stroke={LINE} strokeWidth="1.6" />
        <path d="M73.5 94c-9-5-4-11 0-6.5 4-4.5 9 1.5 0 6.5Z" fill="#d3262b" />
      </g>
      <circle cx="70" cy="100" r="5" fill={SKIN} stroke={LINE} strokeWidth="1.6" />
      <circle cx="30" cy="99" r="5" fill={SKIN} stroke={LINE} strokeWidth="1.6" />
      <path d={FACE} fill={SKIN} stroke={LINE} strokeWidth="2" />
      <path d="M25 67h7M68 67h7" stroke="#f3a09b" strokeWidth="4" strokeLinecap="round" />
      <Eyes iris="#b8141f" glow="#ff7a5c" />
      <path className="brows" d="M27 50q7-6 15-2M73 50q-7-6-15-2" fill="none" stroke={LINE} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M43 70q7 6 14 0" fill="none" stroke="#8d1d2c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 76C10 22 28 9 50 9s40 13 36 67l-9-1c2-12 2-22 0-32q-9 2-14-1-6 3-13 0-7 3-13 0-5 3-14 1c-2 10-2 20 0 32Z" fill="#241c30" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M26 28c7-8 14-11 22-11M60 18c6 1 11 5 14 10" fill="none" stroke="#6a5590" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

// Drawn from the Bungee typeface (SIL Open Font License), 100 tall. The O is a play button.
const SAME = 'M45.7 100L4.7 100Q0 100 0 95L0 78.8Q0 73.8 4.7 73.8L39.6 73.8Q41.3 73.8 42.1 72.6Q43 71.4 43 69.7Q43 67.4 42.1 66.3Q41.3 65.1 39.6 65L20.1 62.1Q11 60.6 5.5 55.6Q0 50.7 0 39L0 24.4Q0 12.5 7.1 6.3Q14.3 0 26.9 0L63.2 0Q67.9 0 67.9 5L67.9 21.5Q67.9 26.5 63.2 26.5L33 26.5Q29.5 26.5 29.5 30.7Q29.5 34.7 33 35.1L52.3 37.9Q58.4 38.9 63 41.3Q67.5 43.8 70.1 48.5Q72.6 53.2 72.6 61L72.6 75.6Q72.6 87.4 65.5 93.7Q58.3 100 45.7 100ZM113.3 95Q113.3 100 108.6 100L89.5 100Q84.8 100 84.8 95L84.8 58.3Q84.8 54.2 86 48.8Q87.3 43.3 89.9 36.1L101.2 4.6Q102.6 0 107.8 0L142.7 0Q147.8 0 149.2 4.6L160.5 36.1Q163.1 43.3 164.4 48.8Q165.6 54.2 165.6 58.3L165.6 95Q165.6 100 160.9 100L141.3 100Q136.2 100 136.2 95L136.2 75.6L113.3 75.6ZM120.7 29.2L114.6 50.3L134.9 50.3L128.8 29.2Q127.9 26.8 126.4 26.8L123.1 26.8Q121.6 26.8 120.7 29.2ZM205.6 100L186.2 100Q181.6 100 181.6 95L181.6 5Q181.6 0 186.2 0L207.2 0Q211 0 213.1 4.2L224.8 26.8Q225.5 28.1 225.9 28.6Q226.4 29.2 227.2 29.2L228.3 29.2Q229.1 29.2 229.6 28.6Q230 28.1 230.7 26.8L242.2 4.2Q244.3 0 248.2 0L269.2 0Q273.9 0 273.9 5L273.9 95Q273.9 100 269.2 100L249.2 100Q244.6 100 244.6 95L244.6 46.1L236.9 61.3Q234.7 65.7 230 65.7L224.8 65.7Q220.1 65.7 217.9 61.3L210.3 46.1L210.3 95Q210.3 100 205.6 100ZM356.8 100L296.5 100Q291.8 100 291.8 95L291.8 5Q291.8 0 296.5 0L356.8 0Q361.4 0 361.4 5L361.4 21.3Q361.4 26.3 356.8 26.3L320.9 26.3L320.9 36.9L346.2 36.9Q350.9 36.9 350.9 41.9L350.9 56.8Q350.9 61.8 346.2 61.8L320.9 61.8L320.9 73.8L356.8 73.8Q361.4 73.8 361.4 78.8L361.4 95Q361.4 100 356.8 100Z';
const SEC = 'M48.9 100L5 100Q0 100 0 95L0 78.8Q0 73.8 5 73.8L42.4 73.8Q44.2 73.8 45.1 72.6Q46 71.4 46 69.7Q46 67.4 45.1 66.3Q44.2 65.1 42.4 65L21.5 62.1Q11.8 60.6 5.9 55.6Q0 50.7 0 39L0 24.4Q0 12.5 7.6 6.3Q15.3 0 28.8 0L67.6 0Q72.6 0 72.6 5L72.6 21.5Q72.6 26.5 67.6 26.5L35.3 26.5Q31.5 26.5 31.5 30.7Q31.5 34.7 35.3 35.1L56 37.9Q62.5 38.9 67.4 41.3Q72.2 43.8 74.9 48.5Q77.6 53.2 77.6 61L77.6 75.6Q77.6 87.4 70 93.7Q62.4 100 48.9 100ZM162.2 100L97.8 100Q92.8 100 92.8 95L92.8 5Q92.8 0 97.8 0L162.2 0Q167.2 0 167.2 5L167.2 21.3Q167.2 26.3 162.2 26.3L123.9 26.3L123.9 36.9L151 36.9Q156 36.9 156 41.9L156 56.8Q156 61.8 151 61.8L123.9 61.8L123.9 73.8L162.2 73.8Q167.2 73.8 167.2 78.8L167.2 95Q167.2 100 162.2 100ZM249.4 100L215.6 100Q198.1 100 189.7 93.1Q181.4 86.1 181.4 71.7L181.4 28.5Q181.4 13.9 189.7 6.9Q198.1 0 215.6 0L249.4 0Q254.4 0 254.4 5L254.4 21.8Q254.4 26.8 249.4 26.8L221.5 26.8Q213.1 26.8 213.1 33.8L213.1 66.8Q213.1 73.5 221.5 73.5L249.4 73.5Q254.4 73.5 254.4 78.5L254.4 95Q254.4 100 249.4 100Z';
const ND = 'M25.8 100L5 100Q0 100 0 95L0 5Q0 0 5 0L19.4 0Q24.4 0 27.6 3.8L54.6 34.6L54.6 5Q54.6 0 59.6 0L80.4 0Q85.4 0 85.4 5L85.4 95Q85.4 100 80.4 100L59.6 100Q54.6 100 54.6 95L54.6 77.9L30.8 49.2L30.8 95Q30.8 100 25.8 100ZM156.4 100L109.6 100Q104.6 100 104.6 95L104.6 5Q104.6 0 109.6 0L156.4 0Q173.9 0 182.2 6.9Q190.6 13.9 190.6 28.3L190.6 71.7Q190.6 86.1 182.2 93.1Q173.9 100 156.4 100ZM136.1 26.5L136.1 73.8L152.6 73.8Q159.2 73.8 159.2 66.9L159.2 33.2Q159.2 26.5 152.6 26.5Z';

/** Turns the eyes in this drawing towards the pointer. `x` and `y` say where in it the faces are, from 0 to 1. */
function useGaze(x: number, y: number) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const el = ref.current!;
      const box = el.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width * x);
      const dy = e.clientY - (box.top + box.height * y);
      const far = Math.hypot(dx, dy) + 80;
      el.style.setProperty('--look-x', `${((dx / far) * 2.4).toFixed(2)}px`);
      el.style.setProperty('--look-y', `${((dy / far) * 1.8).toFixed(2)}px`);
    };
    window.addEventListener('pointermove', look, { passive: true });
    return () => window.removeEventListener('pointermove', look);
  }, [x, y]);
  return ref;
}

/** The two on their own. */
export function Duo() {
  return (
    <svg ref={useGaze(0.5, 0.5)} className="duo" data-mood="awake" viewBox="-2 -10 206 128" aria-hidden="true">
      <Rin />
      <g transform="translate(102 0)">
        <Yumeko />
      </g>
    </svg>
  );
}

/** The name, with two viewers sitting on it. They follow the pointer, blink together and doze off on pause. */
export function Logo({ mood }: { mood: Mood }) {
  return (
    <svg ref={useGaze(0.82, 0.3)} className="logo" data-mood={mood} viewBox="0 -26 576 236" role="img" aria-label="Samesecond">
      <g fill="currentColor">
        <path d={SAME} />
        <path d={SEC} transform="translate(0 108)" />
        <path d={ND} transform="translate(368 108)" />
      </g>
      <circle className="sun" cx="311" cy="158" r="51" />
      <path d="M300 142V174L328 158Z" fill="#fbf7ec" stroke="#fbf7ec" strokeWidth="13" strokeLinejoin="round" />
      <g transform="translate(370 -6)">
        <Rin />
      </g>
      <g transform="translate(472 -6)">
        <Yumeko />
      </g>
    </svg>
  );
}
