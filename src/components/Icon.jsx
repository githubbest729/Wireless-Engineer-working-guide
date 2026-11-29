// Uniform stroke icons (Lucide-style geometry, 24px grid, 1.75 stroke). Inline SVG: no font or emoji dependency.
const P = {
  home: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  pin: ['M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z', { c: [12, 9.5, 2.5] }],
  repeat: ['M17 2l4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'M7 22l-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3'],
  headset: ['M4 14v-2a8 8 0 0 1 16 0v2', 'M4 14h3v5H5a1 1 0 0 1-1-1z', 'M20 14h-3v5h2a1 1 0 0 0 1-1z'],
  check: [{ c: [12, 12, 9] }, 'M8 12.5l3 3 5-6'],
  network: [{ r: [9, 3, 6, 5, 1] }, { r: [3, 16, 6, 5, 1] }, { r: [15, 16, 6, 5, 1] }, 'M12 8v4', 'M6 16v-4h12v4'],
  database: [{ e: [12, 5, 8, 3] }, 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5', 'M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'],
  code: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M10 13l-2 2 2 2', 'M14 13l2 2-2 2'],
  terminal: ['M4 17l6-5-6-5', 'M12 19h8'],
  calc: [{ r: [5, 3, 14, 18, 2] }, 'M8 7h8', 'M8 12h.01', 'M12 12h.01', 'M16 12h.01', 'M8 16h.01', 'M12 16h.01', 'M16 16h.01'],
  bot: [{ r: [4, 8, 16, 12, 2] }, 'M12 8V4', 'M9 14h.01', 'M15 14h.01', 'M9 17h6'],
  wrench: ['M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z'],
  book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z', 'M8 7h8', 'M8 11h5', 'M6.5 17H20v4H6.5a2 2 0 0 1 0-4z'],
  clipboard: [{ r: [6, 4, 12, 17, 2] }, 'M9 4h6v3H9z', 'M9 12h6', 'M9 16h4'],
  pen: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  sliders: ['M4 6h9', 'M17 6h3', 'M4 12h3', 'M11 12h9', 'M4 18h11', 'M19 18h1', { c: [15, 6, 2] }, { c: [9, 12, 2] }, { c: [17, 18, 2] }],
  search: [{ c: [11, 11, 7] }, 'M20 20l-3.5-3.5'],
  download: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 21h16'],
  up: ['M12 19V5', 'M5 12l7-7 7 7'],
  sun: [{ c: [12, 12, 4] }, 'M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
  moon: ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'],
  inbox: ['M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z', 'M3 13h5l1 3h6l1-3h5'],
  signal: ['M2 8.8a15 15 0 0 1 20 0', 'M5 12.5a10 10 0 0 1 14 0', 'M8.5 16a5 5 0 0 1 7 0', 'M12 19.5h.01'],
};
export const hasIcon = (n) => !!P[n];

export default function Icon({ name, size = 18 }) {
  const parts = P[name];
  if (!parts) return null;
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {parts.map((p, i) => typeof p === 'string' ? <path key={i} d={p} />
        : p.c ? <circle key={i} cx={p.c[0]} cy={p.c[1]} r={p.c[2]} />
        : p.e ? <ellipse key={i} cx={p.e[0]} cy={p.e[1]} rx={p.e[2]} ry={p.e[3]} />
        : <rect key={i} x={p.r[0]} y={p.r[1]} width={p.r[2]} height={p.r[3]} rx={p.r[4]} />)}
    </svg>
  );
}
