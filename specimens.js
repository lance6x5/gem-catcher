// Gemfall: the look of every specimen, as SVG path data in a 100 x 100 box centred on (50, 50).
// The same shapes are drawn on the canvas (Path2D) and in the page (inline <svg>), so the falling
// stones, the start-screen legend and the collection drawer always match. Pure data, no DOM.

const f1 = (n) => (Math.round(n * 10) / 10).toString();
const poly = (pts) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')}Z`;
const centroid = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
const LIGHT = -Math.PI * 0.72; // light falls from the upper left

/** Tone 0 (deepest) .. 4 (brightest) for a facet, from where it faces relative to the light. */
function tone(pts, bias = 0) {
  const [cx, cy] = centroid(pts);
  const b = Math.cos(Math.atan2(cy - 50, cx - 50) - LIGHT);
  return Math.max(0, Math.min(4, Math.round(2 + b * 1.5 + bias)));
}

/** Brilliant cut seen from above: girdle, upper-girdle facets, bezel kites, star facets, table. */
function brilliant(sx = 1, sy = 1) {
  const pt = (a, r) => [50 + Math.cos(a) * r * sx, 50 + Math.sin(a) * r * sy];
  const k45 = Math.PI / 4;
  const off = Math.PI / 8;
  const facets = [{ d: poly(Array.from({ length: 16 }, (_, i) => pt(i * off, 46))), t: 1 }];
  for (let k = 0; k < 8; k++) {
    const a = k * k45;
    const S0 = pt(a, 33);
    const S1 = pt(a + k45, 33);
    const T = pt(a + off, 22);
    const T2 = pt(a + k45 + off, 22);
    const H = pt(a + off, 46);
    const G0 = pt(a, 46);
    const G1 = pt(a + k45, 46);
    for (const tri of [[S0, G0, H], [S1, H, G1]]) facets.push({ d: poly(tri), t: tone(tri, -0.7) });
    const kite = [S0, T, S1, H];
    facets.push({ d: poly(kite), t: tone(kite, k % 2 ? 0.45 : -0.45) });
    const star = [T, S1, T2];
    facets.push({ d: poly(star), t: tone(star, 0.6) });
  }
  facets.push({ d: poly(Array.from({ length: 8 }, (_, i) => pt(off + i * k45, 22))), t: 3 });
  return facets;
}

/** Step (emerald) cut seen from above: an octagonal rectangle with two rings of steps and a table. */
function stepCut(w = 31, h = 44, c = 11) {
  const ring = (s) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([x, y]) => [50 + x * s, 50 + y * s]);
  const rings = [ring(1), ring(0.78), ring(0.55)];
  const facets = [];
  for (let i = 0; i < 2; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    for (let j = 0; j < 8; j++) {
      const q = [a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]];
      facets.push({ d: poly(q), t: tone(q, i ? 0.35 : -0.35) });
    }
  }
  facets.push({ d: poly(rings[2]), t: 3 });
  return facets;
}

const ellipse = (rx, ry) => `M${f1(50 - rx)} 50A${rx} ${ry} 0 1 0 ${f1(50 + rx)} 50A${rx} ${ry} 0 1 0 ${f1(50 - rx)} 50Z`;

/**
 * Specimen artwork. Faceted stones: `facets` [{ d, t }] and a five-step `tones` palette (deep .. bright).
 * Cabochons: a dome `outline` with `rim` / `body` / `light` colours and optional colour `flecks`.
 * `glint` is where the single moving highlight travels (in box units).
 */
export const ART = {
  amber: { shape: 'dome', outline: ellipse(36, 45), rx: 36, ry: 45, rim: '#7a3a06', body: '#d9821e', light: '#ffd795', flecks: [] },
  opal: {
    shape: 'dome',
    outline: ellipse(42, 42),
    rx: 42,
    ry: 42,
    rim: '#6d8496',
    body: '#d4e1ea',
    light: '#ffffff',
    flecks: [
      [38, 56, 9, 6, '#ff7fae'],
      [61, 44, 8, 5, '#53d1a2'],
      [56, 64, 7, 5, '#6aa6ff'],
      [44, 38, 6, 4, '#ffcf5c']
    ]
  },
  emerald: { shape: 'facets', facets: stepCut(), tones: ['#03402a', '#0a6a44', '#139760', '#4fd39a', '#c9f7e1'] },
  ruby: { shape: 'facets', facets: brilliant(0.8, 1), tones: ['#4a0612', '#870f26', '#c51d3e', '#f2617b', '#ffd2db'] },
  sapphire: { shape: 'facets', facets: brilliant(), tones: ['#081d4f', '#123a8c', '#1f5fd0', '#5e98f2', '#d5e4ff'] },
  diamond: { shape: 'facets', facets: brilliant(), tones: ['#56697a', '#93a9b8', '#cfdce6', '#f1f7fb', '#ffffff'] }
};

/** Rock tones (deep .. light): weathered grey mineral, no sparkle. */
export const ROCK_TONES = ['#272422', '#3f3b37', '#5a5550', '#7a746d', '#9b958d'];

/** A rough mineral specimen: a jagged outline split into flat-shaded faces. Deterministic per seed. */
export function rockFacets(seed = 0.5) {
  let s = Math.floor(seed * 2 ** 31) || 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = 11;
  const rim = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    const r = 34 + rnd() * 13;
    return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.9];
  });
  const core = [44 + rnd() * 8, 42 + rnd() * 8];
  const faces = [{ d: poly(rim), t: 1 }];
  for (let i = 0; i < n; i++) {
    const tri = [core, rim[i], rim[(i + 1) % n]];
    faces.push({ d: poly(tri), t: Math.max(0, Math.min(4, tone(tri, (rnd() - 0.5) * 1.2))) });
  }
  return { outline: poly(rim), faces };
}

let uid = 0;

/** Inline SVG markup for a specimen (decorative: callers label it in text). */
export function specimenSvg(id, { size = 32, edge = 'currentColor' } = {}) {
  const art = ART[id];
  if (!art) return '';
  const open = `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false" class="specimen specimen-${id}">`;
  if (art.shape === 'dome') {
    const gid = `dome-${id}-${++uid}`;
    const flecks = art.flecks.map(([x, y, rx, ry, c]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="0.55"/>`).join('');
    return `${open}<defs><radialGradient id="${gid}" cx="0.5" cy="0.5" r="0.55" fx="0.36" fy="0.3"><stop offset="0" stop-color="${art.light}"/><stop offset="0.45" stop-color="${art.body}"/><stop offset="1" stop-color="${art.rim}"/></radialGradient></defs><path d="${art.outline}" fill="url(#${gid})"/>${flecks}<ellipse cx="38" cy="33" rx="9" ry="6" fill="#fff" opacity="0.7"/><path d="${art.outline}" fill="none" stroke="${edge}" stroke-opacity="0.55" stroke-width="2.5"/></svg>`;
  }
  const faces = art.facets.map((f) => `<path d="${f.d}" fill="${art.tones[f.t]}"/>`).join('');
  return `${open}${faces}<path d="${art.facets[0].d}" fill="none" stroke="${edge}" stroke-opacity="0.55" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}

/** Inline SVG for a rock (fixed seed so the legend never changes). */
export function rockSvg({ size = 32, edge = 'currentColor', seed = 0.37 } = {}) {
  const r = rockFacets(seed);
  const faces = r.faces.map((f) => `<path d="${f.d}" fill="${ROCK_TONES[f.t]}"/>`).join('');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false" class="specimen specimen-rock">${faces}<path d="${r.outline}" fill="none" stroke="${edge}" stroke-opacity="0.6" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

/** Inline SVG for the brass loupe (the x2 / x3 multiplier). */
export function loupeSvg({ size = 32, label = '×2' } = {}) {
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false" class="specimen specimen-loupe"><path class="loupe-handle" d="M70 74 86 92" stroke-width="11" stroke-linecap="round"/><circle class="loupe-ring" cx="46" cy="46" r="36" stroke-width="9"/><path d="M24 36a24 24 0 0 1 18-16" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="5" stroke-linecap="round"/><text x="46" y="57" text-anchor="middle" font-family="Marcellus, Georgia, serif" font-size="32" class="loupe-ink">${label}</text></svg>`;
}
