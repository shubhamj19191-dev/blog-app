// Every post gets its own cartoon character, drawn from its id so it never changes
const INK = '#141217';
const BODIES = ['#ffd60a', '#ff6fae', '#ff8a3d', '#b7f037', '#a98bff', '#ffffff'];

// Mixes the bits well, so posts with nearly identical ids still look different
const hash = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

const burst = (points, outer, inner) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / points - Math.PI / 2;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

const petals = [0, 60, 120, 180, 240, 300];

// Shapes are centred on 0,0 and roughly 160 wide
const SHAPES = [
  <circle key="ball" r="78" />,
  <g key="flower">
    {petals.map((r) => <circle key={r} cx="0" cy="-50" r="36" transform={`rotate(${r})`} />)}
    <circle r="50" />
  </g>,
  <polygon key="spiky" points={burst(11, 94, 70)} />,
  <rect key="box" x="-70" y="-70" width="140" height="140" rx="26" transform="rotate(-7)" />,
  <path key="ghost" d="M-70 76V-10A70 70 0 0 1 70 -10V76L47 56 23 76 0 56-23 76-47 56Z" />,
  <path key="drop" d="M0 -96C30 -50 80 -25 80 20A80 68 0 0 1-80 20C-80 -25-30 -50 0 -96Z" />,
];

const MOUTHS = [
  <path key="smile" d="M-24 22Q0 48 24 22" fill="none" />,
  <path key="laugh" d="M-28 20H28Q24 54 0 54T-28 20Z" fill={INK} />,
  <ellipse key="wow" cy="34" rx="11" ry="14" fill={INK} />,
  <g key="cheeky">
    <path d="M-26 22H26" fill="none" />
    <path d="M2 22V36A10 10 0 0 0 22 36V22Z" fill="#ff5a5f" />
  </g>,
];

export function Character({ shape, mouth, fill, look = 5 }) {
  return (
    <g className="character" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-26 70V118H-42M26 70V118H42" fill="none" stroke={INK} strokeWidth="9" />
      {/* Outline first, then the fill, so joined shapes get a single outline */}
      <g fill={INK} stroke={INK} strokeWidth="13">{SHAPES[shape]}</g>
      <g fill={fill}>{SHAPES[shape]}</g>
      <g className="eyes">
        {[-24, 24].map((x) => (
          <g key={x}>
            <circle cx={x} cy="-12" r="19" fill="#fff" stroke={INK} strokeWidth="6" />
            <circle cx={x + look} cy="-10" r="8" fill={INK} />
          </g>
        ))}
      </g>
      <g stroke={INK} strokeWidth="6.5">{MOUTHS[mouth]}</g>
    </g>
  );
}

const BACKDROPS = [
  <g key="rays" fill="#fff" opacity="0.4">
    {Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 0L-55 -330H55Z" transform={`translate(200 130) rotate(${i * 36})`} />)}
  </g>,
  <g key="dots" fill="#fff" opacity="0.55">
    {Array.from({ length: 48 }, (_, i) => <circle key={i} cx={(i % 8) * 54 + (Math.floor(i / 8) % 2) * 27 + 5} cy={Math.floor(i / 8) * 46 + 10} r="9" />)}
  </g>,
  <g key="stripes" stroke="#fff" strokeWidth="22" opacity="0.4">
    {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${i * 52 - 220} 260L${i * 52 + 40} -10`} />)}
  </g>,
];

export function Cover({ id, color }) {
  const h = hash(id);
  const bodies = BODIES.filter((b) => b !== color);
  return (
    <svg className="cover" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {BACKDROPS[(h >>> 4) % BACKDROPS.length]}
      <g transform="translate(200 126)">
        <Character
          shape={(h >>> 8) % SHAPES.length}
          mouth={(h >>> 14) % MOUTHS.length}
          fill={bodies[(h >>> 20) % bodies.length]}
          look={h & 1 ? 5 : -5}
        />
      </g>
    </svg>
  );
}

export function Crowd() {
  return (
    <svg className="crowd" viewBox="0 0 560 330" aria-hidden="true">
      <g transform="translate(120 208) scale(.98)"><Character shape={4} mouth={1} fill="#7cc4ff" /></g>
      <g transform="translate(452 200) scale(1.06)"><Character shape={1} mouth={0} fill="#ffffff" look={-5} /></g>
      <g transform="translate(286 166) scale(1.36)"><Character shape={2} mouth={3} fill="#ff6fae" look={-5} /></g>
    </svg>
  );
}

export function Avatar({ name }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
  return <span className="avatar" style={{ background: BODIES[hash(name) % BODIES.length] }} aria-hidden="true">{initials}</span>;
}
