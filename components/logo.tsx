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

// Block letters, 100 tall, with slits for counters. The O is the sun, and a play button.
const LETTERS: [x: number, y: number, d: string][] = [
  [0, 0, 'M0 0H84V30H40V38H84V100H0V70H44V62H0Z'],
  [90, 0, 'M20 0H84V100H54V74H30V100H0V22ZM34 30V46H52V30Z'],
  [180, 0, 'M0 0H28L45 30 62 0H90V100H62V50L45 78 28 50V100H0Z'],
  [276, 0, 'M0 0H84V28H38V36H74V64H38V72H84V100H0Z'],
  [0, 106, 'M0 0H84V30H40V38H84V100H0V70H44V62H0Z'],
  [90, 106, 'M0 0H84V28H38V36H74V64H38V72H84V100H0Z'],
  [180, 106, 'M0 0H84V36H40V64H84V100H0Z'],
  [376, 106, 'M0 0H28L56 46V0H84V100H56L28 54V100H0Z'],
  [466, 106, 'M0 0H40C68 0 84 20 84 50S68 100 40 100H0ZM34 34V66H46V34Z'],
];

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

/** The two on their own, waiting for something to watch. */
export function Duo() {
  return (
    <svg ref={useGaze(0.5, 0.5)} className="duo" data-mood="awake" viewBox="-2 -10 206 134" aria-hidden="true">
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
    <svg ref={useGaze(0.83, 0.3)} className="logo" data-mood={mood} viewBox="0 -26 566 234" role="img" aria-label="Samesecond">
      <g fill="currentColor" fillRule="evenodd">
        {LETTERS.map(([x, y, d]) => (
          <path key={`${x} ${y}`} d={d} transform={`translate(${x} ${y})`} />
        ))}
      </g>
      <path className="sun" fillRule="evenodd" d="M320 106a50 50 0 1 1 0 100 50 50 0 0 1 0-100ZM306 132V180L346 156Z" />
      <g transform="translate(364 -6)">
        <Rin />
      </g>
      <g transform="translate(464 -6)">
        <Yumeko />
      </g>
    </svg>
  );
}
