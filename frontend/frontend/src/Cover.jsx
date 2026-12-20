// Cover art drawn from the post id, so every post gets its own picture that never changes
const PALETTES = [
  ['#ff5a36', '#ffb199', '#ffe3d3', '#7a1230'],
  ['#1652f0', '#7fb2ff', '#d9ecff', '#ff7a59'],
  ['#0b7a75', '#5fd3bc', '#e3f9e5', '#ffc145'],
  ['#e0357b', '#ff9ec4', '#ffe5ef', '#3b1c8c'],
  ['#f5a300', '#ffd66b', '#fff3cf', '#d6336c'],
  ['#2b2d6e', '#8a8df0', '#e4e4ff', '#ff8552'],
];

// Mixes the bits well, so posts with nearly identical ids still look different
const hash = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

const SCENES = [
  // Sun over hills
  ([a, b, , d]) => (
    <>
      <circle cx="285" cy="95" r="58" fill={d} />
      <path d="M0 165Q90 85 200 150T400 120V250H0Z" fill={b} />
      <path d="M0 205Q120 130 230 195T400 175V250H0Z" fill={a} />
    </>
  ),
  // Nested arches
  ([a, b, c, d]) => (
    <>
      <circle cx="130" cy="250" r="190" fill={b} />
      <circle cx="130" cy="250" r="140" fill={a} />
      <circle cx="130" cy="250" r="90" fill={c} />
      <circle cx="130" cy="250" r="42" fill={d} />
      <circle cx="335" cy="65" r="30" fill={d} />
    </>
  ),
  // Ribbons
  ([a, b, , d]) => (
    <g fill="none" strokeWidth="46">
      <path d="M-30 60C110-30 150 190 260 110S380 20 440 60" stroke={b} />
      <path d="M-30 130C110 40 150 260 260 180S380 90 440 130" stroke={a} />
      <path d="M-30 200C110 110 150 330 260 250S380 160 440 200" stroke={d} />
    </g>
  ),
  // Petals
  ([a, b, , d]) => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((r, i) => (
        <ellipse key={r} cx="200" cy="55" rx="34" ry="72" fill={i % 2 ? a : b} transform={`rotate(${r} 200 125)`} />
      ))}
      <circle cx="200" cy="125" r="30" fill={d} />
    </>
  ),
];

const paletteFor = (text) => PALETTES[hash(text) % PALETTES.length];

export function Cover({ id }) {
  const h = hash(id);
  const colors = PALETTES[h % PALETTES.length];
  return (
    <svg className="cover" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="250" fill={colors[2]} />
      {SCENES[(h >>> 8) % SCENES.length](colors)}
    </svg>
  );
}

export function Avatar({ name }) {
  const [, , background, color] = paletteFor(name);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
  return <span className="avatar" style={{ background, color: color === '#ffc145' || color === '#ff7a59' || color === '#ff8552' ? '#1c1b22' : color }} aria-hidden="true">{initials}</span>;
}
