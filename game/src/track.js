// Circuit geometry: builds a smooth closed centreline from control points,
// answers surface questions for physics, and precomputes the speed each
// corner allows so braking early is rewarded. No DOM access in this file.

import { TRACK_TUNING } from './config.js';

export const TRACK_DEFS = [
  {
    id: 'harbor',
    name: 'HARBOR LOOP',
    tagline: 'Flowing bayside sweepers',
    difficulty: 'EASY · FLOWING',
    theme: 'harbor',
    startPoint: [1026, 1177],
    points: [
      [405, 1080], [810, 1188], [1283, 1161], [1688, 1026], [1917, 756],
      [1796, 486], [1418, 378], [1080, 459], [756, 405], [459, 567],
      [351, 837],
    ],
  },
  {
    id: 'canyon',
    name: 'CANYON GP',
    tagline: 'Hairpin: brake early or slide wide',
    difficulty: 'MEDIUM · TECHNICAL',
    theme: 'canyon',
    startPoint: [864, 1172],
    points: [
      [351, 1053], [810, 1161], [1350, 1161], [1823, 1080], [2085, 820],
      [1985, 565], [1745, 475], [1545, 625], [1377, 837], [1121, 810],
      [972, 581], [1026, 351], [756, 257], [459, 351], [311, 635],
      [297, 864],
    ],
  },
  {
    id: 'neon',
    name: 'NEON BAY',
    tagline: 'Night city: lamps, hairpins, headlights',
    difficulty: 'HARD · NIGHT CITY',
    theme: 'neon',
    startPoint: [900, 1120],
    points: [
      [380, 1000], [700, 1120], [1100, 1120], [1500, 1000], [1850, 1050],
      [2000, 800], [1750, 600], [1500, 650], [1350, 450], [1550, 280],
      [1200, 260], [950, 420], [750, 300], [500, 350], [380, 600],
      [550, 800],
    ],
  },
];

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleSpline(points, perSegment) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      out.push(catmullRomPoint(p0, p1, p2, p3, j / perSegment));
    }
  }
  return out;
}

function resampleEvenly(raw, count) {
  const cumulative = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cumulative[cumulative.length - 1];
  const out = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * total;
    while (seg < raw.length - 1 && cumulative[seg + 1] < target) seg++;
    const a = raw[seg % raw.length];
    const b = raw[(seg + 1) % raw.length];
    const span = cumulative[seg + 1] - cumulative[seg] || 1;
    const f = (target - cumulative[seg]) / span;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points: out, length: total };
}

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function smoothCircular(values, radius) {
  const n = values.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let weight = 0;
    for (let k = -radius; k <= radius; k++) {
      const w = radius + 1 - Math.abs(k);
      sum += values[(i + k + n) % n] * w;
      weight += w;
    }
    out[i] = sum / weight;
  }
  return out;
}

function computeCornerSpeeds(samples, spacing) {
  const n = samples.length;
  const curvature = new Array(n);
  for (let i = 0; i < n; i++) {
    const prev = samples[(i - 3 + n) % n];
    const next = samples[(i + 3) % n];
    const turn = Math.abs(angleDifference(next.angle, prev.angle));
    curvature[i] = turn / (spacing * 6);
  }
  const smoothCurv = smoothCircular(curvature, 4);
  const raw = smoothCurv.map((c) => {
    const v = Math.sqrt(TRACK_TUNING.cornerLatAccel / Math.max(c, 0.0006));
    return Math.max(TRACK_TUNING.minCornerSpeed, Math.min(TRACK_TUNING.maxCornerSpeed, v));
  });
  const speeds = smoothCircular(raw, 2);
  // Backward pass: a car must be able to brake down to each corner speed,
  // so speeds approaching a slow corner are capped by braking distance.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const next = speeds[(i + 1) % n];
      const allowed = Math.sqrt(next * next + 2 * TRACK_TUNING.brakeDecel * spacing);
      if (speeds[i] > allowed) speeds[i] = allowed;
    }
  }
  return { curvature: smoothCurv, cornerSpeed: speeds };
}

export function buildTrack(def) {
  const raw = sampleSpline(def.points, 28);
  const even = resampleEvenly(raw, TRACK_TUNING.sampleCount);
  let pts = even.points;
  // Rotate so sample 0 sits on the start/finish line.
  let startIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - def.startPoint[0], pts[i][1] - def.startPoint[1]);
    if (d < bestDist) { bestDist = d; startIndex = i; }
  }
  pts = pts.slice(startIndex).concat(pts.slice(0, startIndex));
  const n = pts.length;
  const spacing = even.length / n;
  const samples = pts.map((p, i) => {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    return {
      x: p[0], y: p[1], angle,
      tx: Math.cos(angle), ty: Math.sin(angle),
      nx: -Math.sin(angle), ny: Math.cos(angle),
      s: i * spacing,
    };
  });
  const speeds = computeCornerSpeeds(samples, spacing);
  for (let i = 0; i < n; i++) {
    samples[i].curvature = speeds.curvature[i];
    samples[i].cornerSpeed = speeds.cornerSpeed[i];
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    def,
    id: def.id,
    name: def.name,
    theme: def.theme,
    difficulty: def.difficulty || 'MEDIUM',
    samples,
    count: n,
    spacing,
    length: even.length,
    halfWidth: TRACK_TUNING.halfWidth,
    bounds: { minX: minX - 540, minY: minY - 540, maxX: maxX + 540, maxY: maxY + 540 },
  };
}

export function nearestSampleIndex(track, x, y, hintIndex) {
  const n = track.count;
  let best = 0;
  let bestSq = Infinity;
  if (hintIndex !== undefined && hintIndex !== null) {
    // Local search around the last known sample keeps progress honest:
    // a car cannot gain by cutting across the infield.
    for (let k = -26; k <= 26; k++) {
      const i = ((hintIndex + k) % n + n) % n;
      const s = track.samples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const sq = dx * dx + dy * dy;
      if (sq < bestSq) { bestSq = sq; best = i; }
    }
    return best;
  }
  for (let i = 0; i < n; i++) {
    const s = track.samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    const sq = dx * dx + dy * dy;
    if (sq < bestSq) { bestSq = sq; best = i; }
  }
  return best;
}

export function querySurface(track, x, y, hintIndex) {
  const index = nearestSampleIndex(track, x, y, hintIndex);
  const s = track.samples[index];
  const dx = x - s.x;
  const dy = y - s.y;
  const distance = Math.hypot(dx, dy);
  const lateral = dx * s.nx + dy * s.ny;
  const along = dx * s.tx + dy * s.ty;
  let surface = 'grass';
  if (distance <= track.halfWidth) surface = 'asphalt';
  else if (distance <= track.halfWidth + TRACK_TUNING.kerbWidth) surface = 'kerb';
  return {
    index,
    sample: s,
    distance,
    lateral,
    along,
    sPos: s.s + along,
    surface,
    onRoad: surface !== 'grass',
  };
}

export function pointAtDistance(track, sPos, lateral) {
  const n = track.count;
  const wrapped = ((sPos % track.length) + track.length) % track.length;
  const exact = wrapped / track.spacing;
  const i0 = Math.floor(exact) % n;
  const i1 = (i0 + 1) % n;
  const f = exact - Math.floor(exact);
  const a = track.samples[i0];
  const b = track.samples[i1];
  const x = a.x + (b.x - a.x) * f + (a.nx + (b.nx - a.nx) * f) * lateral;
  const y = a.y + (b.y - a.y) * f + (a.ny + (b.ny - a.ny) * f) * lateral;
  const angle = a.angle + angleDifference(b.angle, a.angle) * f;
  return { x, y, angle, index: i0 };
}

export function cornerSpeedAhead(track, sPos, lookahead) {
  const n = track.count;
  const wrapped = ((sPos % track.length) + track.length) % track.length;
  const start = Math.floor(wrapped / track.spacing);
  const steps = Math.max(1, Math.round(lookahead / track.spacing));
  let slowest = Infinity;
  for (let k = 0; k <= steps; k++) {
    const v = track.samples[(start + k) % n].cornerSpeed;
    if (v < slowest) slowest = v;
  }
  return slowest;
}

export function startGridPose(track, slot) {
  // Two staggered columns behind the line; slot 0 is pole position.
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  const back = 42 + row * 64;
  const lateral = column === 0 ? -26 : 26;
  const pose = pointAtDistance(track, -back, lateral);
  return { x: pose.x, y: pose.y, angle: pose.angle, back, lateral, index: pose.index };
}

export function brakingBoardSpots(track) {
  // A board belongs where the allowed speed falls hard: fast approach,
  // slow corner. Render draws the 150 and 75 boards at each spot.
  const spots = [];
  const n = track.count;
  for (let i = 20; i < n; i++) {
    const here = track.samples[i].cornerSpeed;
    const before = track.samples[(i - 14 + n) % n].cornerSpeed;
    if (here < 150 && before > 215) {
      spots.push(track.samples[i].s);
      i += 26;
    }
  }
  return spots.slice(0, 5);
}

export function slowestCorner(track) {
  let slowest = Infinity;
  let at = 0;
  for (let i = 0; i < track.count; i++) {
    if (track.samples[i].cornerSpeed < slowest) {
      slowest = track.samples[i].cornerSpeed;
      at = track.samples[i].s;
    }
  }
  return { sPos: at, speed: slowest };
}

export function trackLengthKm(track) {
  // World units are roughly metres at car scale; report one decimal.
  return Math.round((track.length / 1000) * 10) / 10;
}
