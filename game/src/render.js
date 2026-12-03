// World rendering: the circuit is pre-drawn once onto an offscreen canvas
// (asphalt ribbon, red-white kerbs, grass, grandstand, braking boards),
// then each frame draws that image through the camera plus skid marks,
// tyre smoke and the six cars with distinct silhouettes.

import { VIEW, FEEL } from './config.js';
import { pointAtDistance, querySurface, brakingBoardSpots } from './track.js';

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function traceCentreline(ctx, track, offsetX, offsetY) {
  ctx.beginPath();
  for (let i = 0; i < track.count; i++) {
    const s = track.samples[i];
    if (i === 0) ctx.moveTo(s.x - offsetX, s.y - offsetY);
    else ctx.lineTo(s.x - offsetX, s.y - offsetY);
  }
  ctx.closePath();
}

function traceEdgeLine(ctx, track, offsetX, offsetY, lateral) {
  ctx.beginPath();
  for (let i = 0; i < track.count; i++) {
    const s = track.samples[i];
    const x = s.x + s.nx * lateral - offsetX;
    const y = s.y + s.ny * lateral - offsetY;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGrassTexture(ctx, track, offsetX, offsetY, width, height, random) {
  const canyon = track.theme === 'canyon';
  const neon = track.theme === 'neon';
  // Neon Bay ground is dark city asphalt and rooftops, not grass: deep
  // blue-purple blocks with faint street grids under the buildings.
  ctx.fillStyle = neon ? '#141a30' : canyon ? '#a97e4f' : '#3d7a31';
  ctx.fillRect(0, 0, width, height);
  if (neon) {
    ctx.strokeStyle = 'rgba(90,120,200,0.16)';
    ctx.lineWidth = 3;
    for (let x = 0; x < width; x += 150) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 0; y < height; y += 150) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
    for (let i = 0; i < 140; i++) {
      const x = random() * width;
      const y = random() * height;
      const r = 30 + random() * 110;
      ctx.fillStyle = random() > 0.5 ? 'rgba(38,48,92,0.35)' : 'rgba(22,26,54,0.4)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.4 + random() * 0.4), random() * 3.14, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  for (let i = 0; i < 260; i++) {
    const x = random() * width;
    const y = random() * height;
    const r = 24 + random() * 90;
    const shade = random();
    if (canyon) ctx.fillStyle = shade > 0.5 ? 'rgba(196,152,96,0.35)' : 'rgba(141,102,60,0.35)';
    else ctx.fillStyle = shade > 0.5 ? 'rgba(88,158,66,0.30)' : 'rgba(44,104,38,0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.45 + random() * 0.4), random() * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let x = -height; x < width; x += 130) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(0.5);
    ctx.fillRect(0, -height, 58, height * 3);
    ctx.restore();
  }
  ctx.restore();
}

function drawNeonCity(ctx, track, offsetX, offsetY, random) {
  // The bay itself: dark water in the infield with neon reflections.
  ctx.fillStyle = '#0e2a4a';
  ctx.beginPath();
  ctx.ellipse(1180 - offsetX, 700 - offsetY, 330, 150, 0.25, 0, Math.PI * 2);
  ctx.fill();
  const refl = ['rgba(64,224,255,0.5)', 'rgba(255,79,216,0.45)', 'rgba(255,210,62,0.4)'];
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = refl[i % refl.length];
    ctx.fillRect(900 - offsetX + random() * 560, 600 - offsetY + random() * 190, 16 + random() * 22, 2.5);
  }
  // City blocks: rooftops with lit windows, kept clear of the road so
  // the circuit reads as streets carved between buildings.
  const roofColors = ['#1d2442', '#232b4d', '#1a2038', '#262040'];
  const winColors = ['#ffd23e', '#9fe8ff', '#ffb0e8', '#c8ffd8'];
  let placed = 0;
  for (let attempt = 0; attempt < 900 && placed < 150; attempt++) {
    const x = track.bounds.minX + random() * (track.bounds.maxX - track.bounds.minX);
    const y = track.bounds.minY + random() * (track.bounds.maxY - track.bounds.minY);
    const info = querySurface(track, x, y, null);
    if (info.distance < track.halfWidth + 52) continue;
    const w = 46 + random() * 90;
    const h = 40 + random() * 80;
    const bx = x - offsetX - w / 2;
    const by = y - offsetY - h / 2;
    ctx.fillStyle = roofColors[Math.floor(random() * roofColors.length)];
    ctx.fillRect(bx, by, w, h);
    ctx.strokeStyle = 'rgba(120,160,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, w, h);
    const cols = Math.max(2, Math.floor(w / 14));
    const rows = Math.max(2, Math.floor(h / 14));
    for (let cx = 0; cx < cols; cx++) {
      for (let cy = 0; cy < rows; cy++) {
        if (random() < 0.42) continue;
        ctx.fillStyle = winColors[Math.floor(random() * winColors.length)];
        ctx.globalAlpha = 0.55 + random() * 0.45;
        ctx.fillRect(bx + 5 + cx * 14, by + 5 + cy * 14, 6, 7);
      }
    }
    ctx.globalAlpha = 1;
    if (random() > 0.72) {
      ctx.fillStyle = random() > 0.5 ? '#40e0ff' : '#ff4fd8';
      ctx.fillRect(bx + 4, by + 4, w - 8, 4);
    }
    placed++;
  }
}

function drawThemeBackdrop(ctx, track, offsetX, offsetY, random) {
  if (track.theme === 'neon') {
    drawNeonCity(ctx, track, offsetX, offsetY, random);
    return;
  }
  if (track.theme === 'harbor') {
    ctx.fillStyle = '#2b6ea8';
    ctx.beginPath();
    ctx.ellipse(1590 - offsetX, 840 - offsetY, 400, 200, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 26; i++) {
      ctx.fillRect(1270 - offsetX + random() * 640, 700 - offsetY + random() * 260, 14, 2);
    }
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath();
    ctx.ellipse(1460 - offsetX, 810 - offsetY, 26, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(1740 - offsetX, 890 - offsetY, 20, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = 0; i < 30; i++) {
      const x = track.bounds.minX + random() * (track.bounds.maxX - track.bounds.minX) - offsetX;
      const y = track.bounds.minY + random() * (track.bounds.maxY - track.bounds.minY) - offsetY;
      const info = querySurface(track, x + offsetX, y + offsetY, null);
      if (info.distance < track.halfWidth + 60) continue;
      ctx.fillStyle = i % 2 ? '#8a5a34' : '#96683e';
      ctx.beginPath();
      const r = 22 + random() * 46;
      ctx.moveTo(x - r, y + r * 0.6);
      ctx.lineTo(x - r * 0.2, y - r * 0.8);
      ctx.lineTo(x + r * 0.8, y - r * 0.2);
      ctx.lineTo(x + r, y + r * 0.6);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawKerbs(ctx, track, offsetX, offsetY) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const kerbWidth = track.halfWidth * 2 + 24;
  const neon = track.theme === 'neon';
  for (let i = 0; i < track.count; i += 3) {
    const a = track.samples[i];
    const b = track.samples[(i + 3) % track.count];
    // Neon Bay kerbs glow cyan/magenta so the road edge reads at night.
    ctx.strokeStyle = neon
      ? (Math.floor(i / 3) % 2 === 0 ? '#19c8e8' : '#e04fa8')
      : (Math.floor(i / 3) % 2 === 0 ? '#d93b3b' : '#f4f4f4');
    ctx.lineWidth = kerbWidth;
    ctx.beginPath();
    ctx.moveTo(a.x - offsetX, a.y - offsetY);
    ctx.lineTo(b.x - offsetX, b.y - offsetY);
    ctx.stroke();
  }
}

function drawStartFinishLine(ctx, track, offsetX, offsetY) {
  const s = track.samples[0];
  ctx.save();
  ctx.translate(s.x - offsetX, s.y - offsetY);
  ctx.rotate(s.angle);
  const cols = 8;
  const cellW = (track.halfWidth * 2) / cols;
  const cellH = 14;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#14141a' : '#f7f7f7';
      ctx.fillRect(-cellH + row * cellH, -track.halfWidth + col * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

function drawStartGantry(ctx, track, offsetX, offsetY) {
  const s = track.samples[0];
  ctx.save();
  // The gantry stands just past the line so the chequered strip itself
  // stays visible to approaching cars.
  ctx.translate(s.x + s.tx * 36 - offsetX, s.y + s.ty * 36 - offsetY);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(-6, -track.halfWidth - 30, 12, 22);
  ctx.fillRect(-6, track.halfWidth + 8, 12, 22);
  ctx.fillStyle = '#141a26';
  ctx.fillRect(-14, -track.halfWidth - 16, 28, track.halfWidth * 2 + 32);
  // Start lights mounted on the gantry beam: three red lamps in a row
  // across the track, matching the HUD countdown lights.
  for (let i = 0; i < 3; i++) {
    const ly = -track.halfWidth + 22 + i * ((track.halfWidth * 2 - 44) / 2);
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.arc(0, ly, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f7f7f7';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = track.theme === 'neon' ? '#40e0ff' : '#ffd23e';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('APEX CIRCUIT', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawGrandstand(ctx, track, offsetX, offsetY, random) {
  const pose = pointAtDistance(track, 170, -(track.halfWidth + 92));
  ctx.save();
  ctx.translate(pose.x - offsetX, pose.y - offsetY);
  ctx.rotate(pose.angle);
  ctx.fillStyle = '#5b6472';
  ctx.fillRect(-130, -34, 260, 68);
  ctx.fillStyle = '#39404c';
  ctx.fillRect(-140, -46, 280, 16);
  const crowdColors = ['#e5484d', '#f2c230', '#3e7bfa', '#58b368', '#f4f4f4', '#f2762e'];
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = crowdColors[Math.floor(random() * crowdColors.length)];
    ctx.fillRect(-124 + random() * 248, -28 + random() * 56, 4, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(track.theme === 'neon' ? 'NEON BAY GRANDSTAND' : 'APEX GRANDSTAND', 0, -52);
  // Flag poles along the roofline; the flags themselves wave in
  // drawWorld so they animate frame to frame.
  ctx.fillStyle = '#dfe6ee';
  for (let i = 0; i < 5; i++) ctx.fillRect(-110 + i * 55, -62, 3, 22);
  ctx.restore();
}

function drawBillboards(ctx, track, offsetX, offsetY) {
  // Trackside boards on the straights, angled to face approaching cars.
  const neon = track.theme === 'neon';
  const boards = neon
    ? [['NEON BAY', '#40e0ff'], ['TURBO', '#ff4fd8'], ['APEX', '#ffd23e'], ['NIGHT GP', '#9fe8ff']]
    : [['APEX', '#ffd23e'], ['TURBO', '#f2762e'], ['GRIP+', '#58b368'], ['BRAKE LATE', '#ffffff']];
  const spots = [0.16, 0.38, 0.58, 0.8];
  for (let i = 0; i < boards.length; i++) {
    const pose = pointAtDistance(track, track.length * spots[i], -(track.halfWidth + 58));
    ctx.save();
    ctx.translate(pose.x - offsetX, pose.y - offsetY);
    ctx.rotate(pose.angle);
    ctx.fillStyle = neon ? '#10162e' : '#20242e';
    ctx.fillRect(-58, -20, 116, 40);
    ctx.strokeStyle = boards[i][1];
    ctx.lineWidth = 3;
    ctx.strokeRect(-58, -20, 116, 40);
    ctx.fillStyle = boards[i][1];
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(boards[i][0], 0, 1);
    ctx.restore();
  }
}

function drawBarriers(ctx, track, offsetX, offsetY) {
  // Red/white barrier blocks guarding the outside of the slowest corners.
  const spots = brakingBoardSpots(track);
  for (const cornerS of spots) {
    for (let k = -2; k <= 2; k++) {
      const pose = pointAtDistance(track, cornerS + k * 26, track.halfWidth + 26);
      ctx.save();
      ctx.translate(pose.x - offsetX, pose.y - offsetY);
      ctx.rotate(pose.angle);
      ctx.fillStyle = (k + 2) % 2 === 0 ? '#d93b3b' : '#f4f4f4';
      ctx.fillRect(-13, -7, 26, 14);
      ctx.restore();
    }
  }
}

function drawStreetLamps(ctx, track, offsetX, offsetY) {
  // Lamp glow pools alternating sides of the road, Neon Bay only.
  if (track.theme !== 'neon') return;
  for (let i = 0; i < track.count; i += 9) {
    const s = track.samples[i];
    const side = Math.floor(i / 9) % 2 === 0 ? 1 : -1;
    const x = s.x + s.nx * (track.halfWidth + 16) * side - offsetX;
    const y = s.y + s.ny * (track.halfWidth + 16) * side - offsetY;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrees(ctx, track, offsetX, offsetY, random) {
  let placed = 0;
  for (let attempt = 0; attempt < 320 && placed < 110; attempt++) {
    const x = track.bounds.minX + random() * (track.bounds.maxX - track.bounds.minX);
    const y = track.bounds.minY + random() * (track.bounds.maxY - track.bounds.minY);
    const info = querySurface(track, x, y, null);
    if (info.distance < track.halfWidth + 42) continue;
    const r = 9 + random() * 15;
    ctx.fillStyle = track.theme === 'canyon' ? 'rgba(96,124,52,0.9)' : 'rgba(24,84,30,0.92)';
    ctx.beginPath();
    ctx.arc(x - offsetX, y - offsetY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = track.theme === 'canyon' ? 'rgba(130,160,70,0.9)' : 'rgba(46,128,48,0.9)';
    ctx.beginPath();
    ctx.arc(x - offsetX - r * 0.25, y - offsetY - r * 0.25, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    placed++;
  }
}

function drawBrakingBoards(ctx, track, offsetX, offsetY) {
  const spots = brakingBoardSpots(track);
  for (const cornerS of spots) {
    for (const back of [150, 75]) {
      const sPos = cornerS - back;
      const pose = pointAtDistance(track, sPos, track.halfWidth + 30);
      ctx.save();
      ctx.translate(pose.x - offsetX, pose.y - offsetY);
      ctx.rotate(pose.angle);
      ctx.fillStyle = '#f7f7f7';
      ctx.fillRect(-17, -13, 34, 26);
      ctx.strokeStyle = '#d93b3b';
      ctx.lineWidth = 3;
      ctx.strokeRect(-17, -13, 34, 26);
      ctx.fillStyle = '#14141a';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(back), 0, 1);
      ctx.restore();
    }
  }
}

export function buildTrackCanvas(track, seed) {
  const offsetX = track.bounds.minX;
  const offsetY = track.bounds.minY;
  const width = Math.ceil(track.bounds.maxX - track.bounds.minX);
  const height = Math.ceil(track.bounds.maxY - track.bounds.minY);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const random = createSeededRandom(seed * 7919 + track.count);
  drawGrassTexture(ctx, track, offsetX, offsetY, width, height, random);
  drawThemeBackdrop(ctx, track, offsetX, offsetY, random);
  drawKerbs(ctx, track, offsetX, offsetY);
  const neon = track.theme === 'neon';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = neon ? '#1c2233' : '#333842';
  ctx.lineWidth = track.halfWidth * 2;
  traceCentreline(ctx, track, offsetX, offsetY);
  ctx.stroke();
  ctx.strokeStyle = neon ? '#28304a' : '#424955';
  ctx.lineWidth = track.halfWidth * 2 - 16;
  traceCentreline(ctx, track, offsetX, offsetY);
  ctx.stroke();
  ctx.strokeStyle = neon ? 'rgba(120,230,255,0.9)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  traceEdgeLine(ctx, track, offsetX, offsetY, track.halfWidth - 3);
  ctx.stroke();
  traceEdgeLine(ctx, track, offsetX, offsetY, -track.halfWidth + 3);
  ctx.stroke();
  ctx.strokeStyle = neon ? 'rgba(64,224,255,0.55)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 26]);
  traceCentreline(ctx, track, offsetX, offsetY);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStreetLamps(ctx, track, offsetX, offsetY);
  drawStartFinishLine(ctx, track, offsetX, offsetY);
  drawStartGantry(ctx, track, offsetX, offsetY);
  drawGrandstand(ctx, track, offsetX, offsetY, random);
  drawBrakingBoards(ctx, track, offsetX, offsetY);
  drawBillboards(ctx, track, offsetX, offsetY);
  drawBarriers(ctx, track, offsetX, offsetY);
  if (!neon) drawTrees(ctx, track, offsetX, offsetY, random);
  return { canvas, offsetX, offsetY, width, height, theme: track.theme };
}

function drawWheel(ctx, x, y, steerAngle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steerAngle || 0);
  ctx.fillStyle = '#101014';
  ctx.fillRect(-5, -3, 10, 6);
  ctx.fillStyle = '#3c3c44';
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
}

export function drawCarShape(ctx, car, scale) {
  const length = car.length * (scale || 1);
  const width = car.width * (scale || 1);
  const hl = length / 2;
  const hw = width / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(2, 4, hl + 2, hw + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  drawWheel(ctx, hl * 0.62, -hw - 1, car.steerVisual * 0.42);
  drawWheel(ctx, hl * 0.62, hw + 1, car.steerVisual * 0.42);
  drawWheel(ctx, -hl * 0.62, -hw - 1, 0);
  drawWheel(ctx, -hl * 0.62, hw + 1, 0);
  ctx.fillStyle = car.color;
  ctx.strokeStyle = 'rgba(10,10,16,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (car.silhouette === 1) {
    ctx.moveTo(hl, 0);
    ctx.lineTo(hl * 0.45, -hw * 0.72);
    ctx.lineTo(-hl * 0.55, -hw);
    ctx.lineTo(-hl, -hw * 0.8);
    ctx.lineTo(-hl, hw * 0.8);
    ctx.lineTo(-hl * 0.55, hw);
    ctx.lineTo(hl * 0.45, hw * 0.72);
    ctx.closePath();
  } else if (car.silhouette === 2) {
    ctx.moveTo(hl * 0.85, -hw * 0.8);
    ctx.lineTo(hl, -hw * 0.35);
    ctx.lineTo(hl, hw * 0.35);
    ctx.lineTo(hl * 0.85, hw * 0.8);
    ctx.lineTo(-hl, hw);
    ctx.lineTo(-hl, -hw);
    ctx.closePath();
  } else {
    ctx.moveTo(hl * 0.9, -hw * 0.55);
    ctx.lineTo(hl, 0);
    ctx.lineTo(hl * 0.9, hw * 0.55);
    ctx.lineTo(-hl * 0.8, hw);
    ctx.lineTo(-hl, hw * 0.6);
    ctx.lineTo(-hl, -hw * 0.6);
    ctx.lineTo(-hl * 0.8, -hw);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = car.accent;
  if (car.silhouette === 1) ctx.fillRect(-hl * 0.2, -2.2, hl * 1.05, 4.4);
  else ctx.fillRect(-hl * 0.75, -2.2, hl * 1.5, 4.4);
  ctx.fillStyle = '#151a24';
  ctx.beginPath();
  if (car.silhouette === 2) ctx.ellipse(-hl * 0.05, 0, hl * 0.34, hw * 0.55, 0, 0, Math.PI * 2);
  else ctx.ellipse(hl * 0.08, 0, hl * 0.3, hw * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fd8ef';
  ctx.beginPath();
  ctx.ellipse(hl * 0.2, 0, hl * 0.12, hw * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body style 0 (SPOILER) carries a tall rear wing with endplates and
  // diffuser fins; style 1 (CLASSIC) drops the wing for a clean tail
  // with a chrome lip, so the two read apart at a glance in a pack.
  const classic = car.bodyStyle === 1;
  ctx.fillStyle = '#151a24';
  if (classic) {
    ctx.fillRect(-hl - 1, -hw * 0.85, 4, hw * 1.7);
    ctx.fillStyle = '#dfe6ee';
    ctx.fillRect(-hl * 0.85, -1.6, hl * 1.55, 3.2);
    ctx.fillStyle = '#151a24';
  } else {
    const wingW = car.silhouette === 2 ? hw * 2.3 : hw * 1.95;
    ctx.fillRect(-hl - 4, -wingW / 2, 6, wingW);
    ctx.fillRect(-hl - 4, -wingW / 2, 8, 3);
    ctx.fillRect(-hl - 4, wingW / 2 - 3, 8, 3);
    ctx.fillRect(-hl - 1, -3, 4, 6);
    ctx.fillStyle = 'rgba(10,10,16,0.7)';
    for (let f = -2; f <= 2; f++) ctx.fillRect(-hl - 2, f * 4 - 1, 3, 2);
    ctx.fillStyle = '#151a24';
  }
  // Headlight lenses at the nose; at night drawWorld adds the beams.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(hl - 3, -hw * 0.62, 3, 4);
  ctx.fillRect(hl - 3, hw * 0.62 - 4, 3, 4);
  if (car.braking) {
    ctx.fillStyle = FEEL.brakeLightColor;
    ctx.fillRect(-hl - 1, -hw * 0.82, 4, 6);
    ctx.fillRect(-hl - 1, hw * 0.82 - 6, 4, 6);
  }
  if (car.accelerating && Math.abs(car.forwardSpeed || 0) > 180) {
    ctx.fillStyle = FEEL.exhaustColor;
    ctx.beginPath();
    ctx.moveTo(-hl - 3, -3);
    ctx.lineTo(-hl - 11, 0);
    ctx.lineTo(-hl - 3, 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-hl * 0.45, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14141a';
  ctx.font = 'bold 10px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number || 1), -hl * 0.45, 0.5);
  ctx.restore();
}

function drawHeadlightCone(ctx, car) {
  // Additive light wedge from the nose: two beams merged into one soft
  // cone plus a hot pool of light on the road just ahead of the car.
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(car.length * 0.4, 0, car.length * 0.4 + 190, 0);
  beam.addColorStop(0, 'rgba(255,244,190,0.30)');
  beam.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(car.length * 0.42, -car.width * 0.3);
  ctx.lineTo(car.length * 0.42 + 190, -52);
  ctx.lineTo(car.length * 0.42 + 190, 52);
  ctx.lineTo(car.length * 0.42, car.width * 0.3);
  ctx.closePath();
  ctx.fill();
  const pool = ctx.createRadialGradient(car.length * 0.42 + 60, 0, 4, car.length * 0.42 + 60, 0, 70);
  pool.addColorStop(0, 'rgba(255,240,180,0.20)');
  pool.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(car.length * 0.42 + 60, 0, 70, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,59,48,0.35)';
  ctx.beginPath();
  ctx.ellipse(-car.length * 0.55, 0, 14, car.width * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnimatedFlags(ctx, track, elapsed) {
  // Waving flags on the grandstand roofline and a checkered flag by the
  // start gantry; wave phase comes from elapsed so frozen shots still
  // show them mid-flutter.
  const colors = ['#e5484d', '#ffd23e', '#3e7bfa', '#58b368', '#f2762e'];
  const stand = pointAtDistance(track, 170, -(track.halfWidth + 92));
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(stand.angle);
  for (let i = 0; i < 5; i++) {
    const fx = -110 + i * 55;
    const wave = Math.sin(elapsed * 6 + i * 1.3) * 4;
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(fx, -62);
    ctx.lineTo(fx + 20, -58 + wave);
    ctx.lineTo(fx, -50);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const s = track.samples[0];
  ctx.save();
  ctx.translate(s.x + s.tx * 36 - s.nx * (track.halfWidth + 26), s.y + s.ty * 36 - s.ny * (track.halfWidth + 26));
  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(-1.5, -34, 3, 36);
  const wave = Math.sin(elapsed * 7) * 3;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#14141a' : '#f7f7f7';
      ctx.fillRect(col * 6, -34 + row * 6 + (col === 3 ? wave * 0.4 : 0), 6, 6);
    }
  }
  ctx.restore();
}

function drawCrowdBounce(ctx, track, elapsed) {
  // A second, animated layer of crowd dots hopping in the grandstand
  // over the static painted crowd.
  const stand = pointAtDistance(track, 170, -(track.halfWidth + 92));
  const colors = ['#e5484d', '#f2c230', '#3e7bfa', '#58b368', '#f4f4f4', '#f2762e'];
  const random = createSeededRandom(4242);
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(stand.angle);
  for (let i = 0; i < 90; i++) {
    const x = -120 + random() * 240;
    const y = -26 + random() * 50;
    const hop = Math.abs(Math.sin(elapsed * 5 + i * 0.7)) * 3;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x, y - hop, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, scene) {
  const { trackImage, camera, cars, skidMarks, smoke, playerCar, elapsed, track } = scene;
  const neon = trackImage.theme === 'neon';
  ctx.fillStyle = neon ? '#141a30' : trackImage.theme === 'canyon' ? '#a97e4f' : '#3d7a31';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(trackImage.canvas, trackImage.offsetX, trackImage.offsetY);
  // Twin tyre marks: each segment stores the axle offset so both rear
  // wheels leave their own dark line.
  ctx.strokeStyle = neon ? 'rgba(8,8,14,0.6)' : 'rgba(18,18,22,0.55)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const mark of skidMarks) {
    const ox = mark.ox || 0;
    const oy = mark.oy || 0;
    ctx.moveTo(mark.x1 - ox, mark.y1 - oy);
    ctx.lineTo(mark.x2 - ox, mark.y2 - oy);
    ctx.moveTo(mark.x1 + ox, mark.y1 + oy);
    ctx.lineTo(mark.x2 + ox, mark.y2 + oy);
  }
  ctx.stroke();
  for (const puff of smoke) {
    const lifeRatio = 1 - puff.life / puff.maxLife;
    ctx.fillStyle = 'rgba(238,238,242,' + (0.52 * lifeRatio).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.size * (1.9 - lifeRatio * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  if (track) {
    drawCrowdBounce(ctx, track, elapsed);
    drawAnimatedFlags(ctx, track, elapsed);
  }
  if (neon) {
    for (const car of cars) drawHeadlightCone(ctx, car);
  }
  const drawOrder = cars.slice().sort((a, b) => a.y - b.y);
  for (const car of drawOrder) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    drawCarShape(ctx, car, 1.38);
    ctx.restore();
    if (car === playerCar) {
      const bob = Math.sin(elapsed * 5) * 3;
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = '#14141a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(car.x - 10, car.y - 40 + bob);
      ctx.lineTo(car.x + 10, car.y - 40 + bob);
      ctx.lineTo(car.x, car.y - 26 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText('YOU', car.x, car.y - 47 + bob);
      ctx.fillText('YOU', car.x, car.y - 47 + bob);
    }
  }
  ctx.restore();
}

export function drawSpeedLines(ctx, speedRatio, elapsed) {
  if (speedRatio < 0.58) return;
  const strength = (speedRatio - 0.58) / 0.42;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.28 * strength).toFixed(3) + ')';
  ctx.lineWidth = 3;
  const random = createSeededRandom(Math.floor(elapsed * 24) + 7);
  for (let i = 0; i < 22; i++) {
    const side = i % 4;
    const along = random();
    const len = 40 + random() * 90 * strength;
    ctx.beginPath();
    if (side === 0) { const x = along * VIEW.width; ctx.moveTo(x, 0); ctx.lineTo(x + 14, len); }
    if (side === 1) { const x = along * VIEW.width; ctx.moveTo(x, VIEW.height); ctx.lineTo(x - 14, VIEW.height - len); }
    if (side === 2) { const y = along * VIEW.height; ctx.moveTo(0, y); ctx.lineTo(len, y + 10); }
    if (side === 3) { const y = along * VIEW.height; ctx.moveTo(VIEW.width, y); ctx.lineTo(VIEW.width - len, y - 10); }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawConfetti(ctx, particles, elapsed) {
  // Falling celebration confetti: each particle carries its own fall
  // speed and spin phase, so a frozen elapsed still frames a burst.
  const colors = ['#ffd23e', '#e5484d', '#3e7bfa', '#58b368', '#f2762e', '#e04fa8', '#40e0ff'];
  ctx.save();
  for (const p of particles) {
    const fall = (p.y + elapsed * p.vy) % (VIEW.height + 40);
    const sway = Math.sin(elapsed * 3 + p.phase) * 14;
    ctx.save();
    ctx.translate(p.x + sway, fall - 20);
    ctx.rotate(p.phase + elapsed * p.spin);
    ctx.fillStyle = colors[p.color % colors.length];
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}

export function makeConfetti(count, seed) {
  const random = createSeededRandom(seed || 99);
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: random() * VIEW.width,
      y: random() * VIEW.height,
      vy: 60 + random() * 130,
      spin: 1 + random() * 3,
      phase: random() * Math.PI * 2,
      color: Math.floor(random() * 7),
    });
  }
  return particles;
}

export function drawTrackOverview(ctx, track, rect, cars, playerCar) {
  ctx.save();
  ctx.fillStyle = track.theme === 'neon' ? 'rgba(10,14,34,0.78)' : 'rgba(10,16,12,0.72)';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  const scaleX = (rect.w - 28) / (track.bounds.maxX - track.bounds.minX);
  const scaleY = (rect.h - 28) / (track.bounds.maxY - track.bounds.minY);
  const scale = Math.min(scaleX, scaleY);
  const originX = rect.x + rect.w / 2;
  const originY = rect.y + rect.h / 2;
  const centerX = (track.bounds.minX + track.bounds.maxX) / 2;
  const centerY = (track.bounds.minY + track.bounds.maxY) / 2;
  ctx.strokeStyle = track.theme === 'neon' ? '#40e0ff' : '#e8eef2';
  ctx.lineWidth = Math.max(5, track.halfWidth * 2 * scale);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < track.count; i++) {
    const s = track.samples[i];
    const x = originX + (s.x - centerX) * scale;
    const y = originY + (s.y - centerY) * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = track.theme === 'neon' ? '#28304a' : '#424955';
  ctx.lineWidth = Math.max(3, track.halfWidth * 2 * scale - 3);
  ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(originX + (start.x - centerX) * scale - 3, originY + (start.y - centerY) * scale - 3, 6, 6);
  if (cars) {
    for (const car of cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(originX + (car.x - centerX) * scale, originY + (car.y - centerY) * scale, car === playerCar ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      if (car === playerCar) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}
