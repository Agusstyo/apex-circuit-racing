// Interface drawing: menu cards, the race HUD in the screen corners,
// countdown lights, centre messages and the results table. Everything is
// drawn on the canvas so screenshots show one consistent interface.

import { VIEW, PLAYER_CARS, PLAYER_COLORS, BODY_STYLES, formatRaceTime, formatLapTime, speedToKmh } from './config.js';
import { drawCarShape, drawTrackOverview, drawConfetti } from './render.js';

function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = 'rgba(9,13,20,0.80)';
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 14);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#ffffff';
  ctx.font = (weight || 'bold') + ' ' + size + 'px Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function statBar(ctx, x, y, w, ratio, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(8, w * Math.min(1, ratio)), 10, 5);
  ctx.fill();
}

function drawCheckerStrip(ctx, x, y, w, h) {
  const cell = h / 2;
  const cols = Math.ceil(w / cell);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#14141a' : '#f7f7f7';
      ctx.fillRect(x + col * cell, y + row * cell, cell, cell);
    }
  }
}

export function menuLayout() {
  return {
    carCards: [0, 1, 2].map((i) => ({ x: 36 + i * 416, y: 130, w: 392, h: 168 })),
    colorSwatches: PLAYER_COLORS.map((c, i) => ({ x: 150 + i * 56, y: 312, w: 44, h: 44 })),
    styleButtons: [0, 1].map((i) => ({ x: 848 + i * 166, y: 312, w: 154, h: 44 })),
    trackCards: [0, 1, 2].map((i) => ({ x: 36 + i * 416, y: 394, w: 392, h: 168 })),
    startButton: { x: 430, y: 578, w: 420, h: 56 },
  };
}

export function drawMenu(ctx, menu, tracks, hoverPoint) {
  const layout = menuLayout();
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#16202e');
  gradient.addColorStop(1, '#0b0f16');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCheckerStrip(ctx, 0, 0, VIEW.width, 18);
  label(ctx, 'APEX CIRCUIT', VIEW.width / 2, 66, 54, '#ffd23e', 'center');
  label(ctx, '3 tracks  ·  3 laps  ·  6 cars  ·  night racing at Neon Bay', VIEW.width / 2, 96, 20, '#cfe3f2', 'center', 'normal');
  label(ctx, 'CHOOSE YOUR CAR', 36, 124, 18, menu.row === 0 ? '#ffd23e' : '#9fb6c9', 'left');

  for (let i = 0; i < PLAYER_CARS.length; i++) {
    const spec = PLAYER_CARS[i];
    const card = layout.carCards[i];
    const selected = menu.carIndex === i;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = selected ? 4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 16);
    ctx.fill();
    ctx.stroke();
    const paint = PLAYER_COLORS[menu.colorIndex] || PLAYER_COLORS[0];
    const previewCar = {
      spec,
      color: selected ? paint.bodyColor : spec.bodyColor,
      accent: selected ? paint.accentColor : spec.accentColor,
      silhouette: spec.silhouette, length: spec.length, width: spec.width,
      bodyStyle: selected ? menu.bodyStyle : 0,
      steerVisual: 0, number: i + 1,
    };
    ctx.save();
    ctx.translate(card.x + card.w / 2, card.y + 50);
    ctx.rotate(-0.12);
    drawCarShape(ctx, previewCar, 2.3);
    ctx.restore();
    label(ctx, spec.name, card.x + card.w / 2, card.y + 104, 25, '#ffffff', 'center');
    label(ctx, spec.tagline, card.x + card.w / 2, card.y + 126, 15, '#b9cddd', 'center', 'normal');
    label(ctx, 'SPEED', card.x + 22, card.y + 150, 12, '#9fb6c9', 'left');
    statBar(ctx, card.x + 88, card.y + 141, 120, spec.maxSpeed / 360, '#f2762e');
    label(ctx, 'GRIP', card.x + 224, card.y + 150, 12, '#9fb6c9', 'left');
    statBar(ctx, card.x + 272, card.y + 141, 98, spec.grip / 9.5, '#58b368');
    if (selected) label(ctx, 'SELECTED', card.x + card.w - 16, card.y + 28, 15, '#ffd23e', 'right');
  }

  // Paint + body style row: eight liveries and the spoiler/classic tail.
  label(ctx, 'PAINT', 36, 340, 18, menu.row === 1 ? '#ffd23e' : '#9fb6c9', 'left');
  for (let i = 0; i < PLAYER_COLORS.length; i++) {
    const sw = layout.colorSwatches[i];
    const chosen = menu.colorIndex === i;
    ctx.fillStyle = PLAYER_COLORS[i].bodyColor;
    ctx.strokeStyle = chosen ? '#ffd23e' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = chosen ? 4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(sw.x, sw.y, sw.w, sw.h, 10);
    ctx.fill();
    ctx.stroke();
    if (chosen) label(ctx, '✓', sw.x + sw.w / 2, sw.y + 32, 22, '#14141a', 'center');
  }
  label(ctx, PLAYER_COLORS[menu.colorIndex].name, 600, 340, 15, '#cfe3f2', 'left', 'normal');
  label(ctx, 'BODY', 838, 340, 18, menu.row === 2 ? '#ffd23e' : '#9fb6c9', 'right');
  for (let i = 0; i < BODY_STYLES.length; i++) {
    const btnS = layout.styleButtons[i];
    const chosen = menu.bodyStyle === i;
    ctx.fillStyle = chosen ? 'rgba(255,210,62,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = chosen ? '#ffd23e' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = chosen ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(btnS.x, btnS.y, btnS.w, btnS.h, 10);
    ctx.fill();
    ctx.stroke();
    label(ctx, BODY_STYLES[i].name, btnS.x + btnS.w / 2, btnS.y + 29, 17, chosen ? '#ffd23e' : '#ffffff', 'center');
  }
  label(ctx, BODY_STYLES[menu.bodyStyle].tagline, 848, 374, 14, '#cfe3f2', 'left', 'normal');

  label(ctx, 'CHOOSE YOUR TRACK', 36, 388, 18, menu.row === 3 ? '#ffd23e' : '#9fb6c9', 'left');
  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    const card = layout.trackCards[i];
    const selected = menu.trackIndex === i;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.12)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = selected ? 4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 16);
    ctx.fill();
    ctx.stroke();
    drawTrackOverview(ctx, track, { x: card.x + 12, y: card.y + 14, w: 196, h: 140 }, null, null);
    label(ctx, track.name, card.x + 222, card.y + 44, 20, '#ffffff', 'left');
    label(ctx, track.difficulty, card.x + 222, card.y + 68, 13, track.theme === 'neon' ? '#40e0ff' : '#ffd23e', 'left');
    label(ctx, '3 LAPS · 6 CARS', card.x + 222, card.y + 90, 14, '#cfe3f2', 'left', 'normal');
    const words = track.def.tagline.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if ((line1 + ' ' + w).trim().length <= 20) line1 = (line1 + ' ' + w).trim();
      else line2 = (line2 + ' ' + w).trim();
    }
    label(ctx, line1, card.x + 222, card.y + 114, 13, '#b9cddd', 'left', 'normal');
    if (line2) label(ctx, line2, card.x + 222, card.y + 132, 13, '#b9cddd', 'left', 'normal');
    if (selected) label(ctx, 'SELECTED', card.x + card.w - 14, card.y + card.h - 14, 13, '#ffd23e', 'right');
  }

  const btn = layout.startButton;
  const hovered = hoverPoint && hoverPoint.x >= btn.x && hoverPoint.x <= btn.x + btn.w && hoverPoint.y >= btn.y && hoverPoint.y <= btn.y + btn.h;
  ctx.fillStyle = hovered ? '#3ecf6e' : '#2ea855';
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 16);
  ctx.fill();
  label(ctx, 'START RACE', VIEW.width / 2, btn.y + 39, 30, '#ffffff', 'center');
  label(ctx, 'Drive: Arrow keys / WASD   ·   Handbrake: Space   ·   Pause: P   ·   Sound: M   ·   ↑↓ pick row, ←→ change, Enter starts', VIEW.width / 2, 664, 15, '#8fa8bc', 'center', 'normal');
  label(ctx, 'Harbor by day, Canyon hairpins, Neon Bay by night — brake early, drift the hairpins, take the podium.', VIEW.width / 2, 688, 14, '#6f8aa3', 'center', 'normal');
  return layout;
}

export function drawRaceHud(ctx, race) {
  const player = race.playerCar;
  panel(ctx, 16, 16, 258, 182);
  label(ctx, 'LAP ' + player.lap + '/3', 34, 64, 44, '#ffffff', 'left');
  label(ctx, 'TIME  ' + formatRaceTime(race.time), 34, 94, 20, '#cfe3f2', 'left', 'normal');
  label(ctx, 'LAST  ' + formatLapTime(player.lastLap), 34, 120, 18, '#9fb6c9', 'left', 'normal');
  label(ctx, 'BEST  ' + formatLapTime(player.bestLap), 34, 144, 18, '#ffd23e', 'left', 'normal');
  // Delta of the last completed lap against the best lap before it:
  // green means the lap beat the old best, red means time lost.
  if (race.lapDelta === null || race.lapDelta === undefined) {
    label(ctx, 'DELTA  --', 34, 168, 18, '#9fb6c9', 'left', 'normal');
  } else {
    const d = race.lapDelta;
    const text = 'DELTA  ' + (d <= 0 ? '−' : '+') + Math.abs(d).toFixed(1);
    label(ctx, text, 34, 168, 18, d <= 0 ? '#58d68a' : '#ff7a6e', 'left');
  }

  panel(ctx, VIEW.width - 286, 16, 270, 196);
  label(ctx, 'POS ' + player.position + '/6', VIEW.width - 268, 70, 50, player.position === 1 ? '#ffd23e' : '#ffffff', 'left');
  const ordered = race.orderedCars;
  const leaderProgress = ordered.length ? ordered[0].progress : 0;
  for (let i = 0; i < ordered.length; i++) {
    const car = ordered[i];
    const y = 98 + i * 19;
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(VIEW.width - 262, y - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, (i + 1) + '  ' + car.name, VIEW.width - 248, y, 15, car === player ? '#ffd23e' : '#dbe7f2', 'left', car === player ? 'bold' : 'normal');
    if (i > 0) {
      const gapSeconds = (leaderProgress - car.progress) / 240;
      label(ctx, '+' + gapSeconds.toFixed(1), VIEW.width - 36, y, 13, '#9fb6c9', 'right', 'normal');
    }
  }

  panel(ctx, VIEW.width - 286, VIEW.height - 150, 270, 134);
  const kmh = speedToKmh(player.speed);
  label(ctx, String(kmh), VIEW.width - 36, VIEW.height - 52, 72, '#ffffff', 'right');
  label(ctx, 'km/h', VIEW.width - 36, VIEW.height - 26, 18, '#9fb6c9', 'right', 'normal');
  statBar(ctx, VIEW.width - 266, VIEW.height - 132, 230, Math.abs(player.forwardSpeed) / player.spec.maxSpeed, player.drifting ? '#f2762e' : '#17b6c9');
  if (player.drifting) label(ctx, 'DRIFT!', VIEW.width - 266, VIEW.height - 104, 20, '#f2762e', 'left');

  panel(ctx, 16, VIEW.height - 216, 308, 200);
  label(ctx, race.track.name, 32, VIEW.height - 188, 16, '#cfe3f2', 'left');
  drawTrackOverview(ctx, race.track, { x: 28, y: VIEW.height - 180, w: 284, h: 152 }, race.cars, player);

  if (player.wrongWay) {
    ctx.fillStyle = 'rgba(217,59,59,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 190, 96, 380, 54, 12);
    ctx.fill();
    label(ctx, 'WRONG WAY!', VIEW.width / 2, 133, 32, '#ffffff', 'center');
  }
  if (race.message && race.messageTimer > 0) {
    if (race.message === 'FINAL LAP!') {
      // Full-width banner with checker strips so the last lap cannot
      // be missed even mid-pack.
      ctx.fillStyle = 'rgba(9,13,20,0.88)';
      ctx.beginPath();
      ctx.roundRect(VIEW.width / 2 - 300, 150, 600, 84, 14);
      ctx.fill();
      drawCheckerStrip(ctx, VIEW.width / 2 - 300, 150, 600, 14);
      drawCheckerStrip(ctx, VIEW.width / 2 - 300, 220, 600, 14);
      label(ctx, 'FINAL LAP!', VIEW.width / 2, 212, 46, '#ffd23e', 'center');
    } else {
      label(ctx, race.message, VIEW.width / 2, 210, 44, '#ffd23e', 'center');
    }
  }
  // Position-change popup: flashes the new place with an up/down arrow
  // whenever the player gains or loses a spot.
  if (race.posPopupTimer > 0 && race.posPopupText) {
    // Top-centre slot between the lap and position panels, clear of
    // the car marker in the middle of the screen.
    const gained = race.posPopupGained;
    ctx.fillStyle = gained ? 'rgba(24,90,48,0.92)' : 'rgba(120,32,32,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 105, 16, 210, 52, 12);
    ctx.fill();
    label(ctx, race.posPopupText, VIEW.width / 2, 53, 30, '#ffffff', 'center');
  }
}

export function drawCountdown(ctx, countdown) {
  panel(ctx, VIEW.width / 2 - 230, 36, 460, 196);
  // 3-2-1-GO: one red light per count beside a huge number, then all
  // lights flip green together.
  const count = countdown > 2.55 ? 3 : countdown > 1.7 ? 2 : countdown > 0 ? 1 : 0;
  const lit = 4 - count;
  const go = countdown <= 0;
  for (let i = 0; i < 3; i++) {
    const x = VIEW.width / 2 - 84 + i * 84;
    ctx.fillStyle = go ? '#2ea855' : i < lit ? '#e5484d' : '#3a414d';
    ctx.beginPath();
    ctx.arc(x, 84, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14141a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  label(ctx, go ? 'GO!' : String(count), VIEW.width / 2, 208, 92, go ? '#2ea855' : '#ffd23e', 'center');
  label(ctx, go ? 'FULL THROTTLE' : 'GET READY', VIEW.width / 2, 52, 17, '#cfe3f2', 'center', 'normal');
}

function drawTrophy(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -26);
  ctx.lineTo(22, -26);
  ctx.lineTo(16, 6);
  ctx.quadraticCurveTo(0, 16, -16, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-26, -14, 9, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(26, -14, 9, Math.PI * 1.5, Math.PI * 0.6, true);
  ctx.stroke();
  ctx.fillRect(-4, 12, 8, 12);
  ctx.fillRect(-16, 24, 32, 6);
  ctx.restore();
}

export function resultsLayout() {
  return {
    podiumButton: { x: 220, y: 592, w: 250, h: 58 },
    againButton: { x: 490, y: 592, w: 250, h: 58 },
    menuButton: { x: 760, y: 592, w: 250, h: 58 },
  };
}

export function podiumLayout() {
  return {
    againButton: { x: 220, y: 612, w: 250, h: 56 },
    resultsButton: { x: 490, y: 612, w: 250, h: 56 },
    menuButton: { x: 760, y: 612, w: 250, h: 56 },
  };
}

export function drawResults(ctx, race, hoverPoint) {
  const layout = resultsLayout();
  ctx.fillStyle = 'rgba(6,9,14,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 190, 56, 900, 620);
  drawCheckerStrip(ctx, 190, 56, 900, 26);
  const player = race.playerCar;
  label(ctx, 'RACE RESULTS', VIEW.width / 2, 134, 44, '#ffffff', 'center');
  if (player.position === 1) {
    drawTrophy(ctx, VIEW.width / 2 - 238, 162);
    label(ctx, 'VICTORY!', VIEW.width / 2 + 24, 176, 34, '#ffd23e', 'center');
  } else {
    label(ctx, 'YOU FINISHED P' + player.position, VIEW.width / 2, 176, 26, '#cfe3f2', 'center');
  }
  label(ctx, race.track.name + '  ·  3 LAPS', VIEW.width / 2, 206, 17, '#9fb6c9', 'center', 'normal');
  const headerY = 248;
  label(ctx, 'POS', 250, headerY, 17, '#9fb6c9', 'left');
  label(ctx, 'DRIVER', 330, headerY, 17, '#9fb6c9', 'left');
  label(ctx, 'TIME', 640, headerY, 17, '#9fb6c9', 'left');
  label(ctx, 'BEST LAP', 820, headerY, 17, '#9fb6c9', 'left');
  const ordered = race.orderedCars;
  for (let i = 0; i < ordered.length; i++) {
    const car = ordered[i];
    const y = 282 + i * 48;
    if (car === player) {
      ctx.fillStyle = 'rgba(255,210,62,0.16)';
      ctx.beginPath();
      ctx.roundRect(230, y - 32, 820, 42, 10);
      ctx.fill();
    }
    if (i === 0) drawTrophy(ctx, 1012, y - 12);
    label(ctx, 'P' + (i + 1), 250, y, 24, i === 0 ? '#ffd23e' : '#ffffff', 'left');
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(338, y - 8, 9, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, car.name, 358, y, 22, car === player ? '#ffd23e' : '#ffffff', 'left');
    label(ctx, formatRaceTime(car.displayTime), 640, y, 22, '#dbe7f2', 'left', 'normal');
    label(ctx, formatLapTime(car.bestLap), 820, y, 22, '#dbe7f2', 'left', 'normal');
  }
  const podiumBtn = layout.podiumButton;
  ctx.fillStyle = '#c99700';
  ctx.beginPath();
  ctx.roundRect(podiumBtn.x, podiumBtn.y, podiumBtn.w, podiumBtn.h, 14);
  ctx.fill();
  label(ctx, '★ PODIUM', podiumBtn.x + podiumBtn.w / 2, podiumBtn.y + 39, 26, '#ffffff', 'center');
  const again = layout.againButton;
  ctx.fillStyle = '#2ea855';
  ctx.beginPath();
  ctx.roundRect(again.x, again.y, again.w, again.h, 14);
  ctx.fill();
  label(ctx, 'RACE AGAIN', again.x + again.w / 2, again.y + 39, 26, '#ffffff', 'center');
  const menuBtn = layout.menuButton;
  ctx.fillStyle = '#2a3444';
  ctx.beginPath();
  ctx.roundRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h, 14);
  ctx.fill();
  label(ctx, 'MENU', menuBtn.x + menuBtn.w / 2, menuBtn.y + 39, 26, '#ffffff', 'center');
  if (race.confetti && race.confetti.length) {
    drawConfetti(ctx, race.confetti, race.frozen ? 2.4 : race.elapsed);
  }
  return layout;
}

export function drawPodium(ctx, race, hoverPoint, elapsed) {
  const layout = podiumLayout();
  const t = elapsed === undefined ? 2.4 : elapsed;
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, race.track.theme === 'neon' ? '#1a2148' : '#16202e');
  gradient.addColorStop(1, '#0b0f16');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCheckerStrip(ctx, 0, 0, VIEW.width, 18);
  label(ctx, 'PODIUM', VIEW.width / 2, 84, 54, '#ffd23e', 'center');
  label(ctx, race.track.name + '  ·  3 LAPS  ·  FINAL STANDINGS', VIEW.width / 2, 114, 18, '#cfe3f2', 'center', 'normal');
  // Waving checkered flag, top right.
  ctx.save();
  ctx.translate(VIEW.width - 170, 44);
  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(-2, 0, 4, 92);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const wave = Math.sin(t * 6 + col * 0.7) * 3;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#14141a' : '#f7f7f7';
      ctx.fillRect(2 + col * 11, 2 + row * 11 + wave, 11, 11);
    }
  }
  ctx.restore();
  const ordered = race.orderedCars;
  const blocks = [
    { place: 2, x: 300, w: 210, top: 428, color: '#9aa7b8' },
    { place: 1, x: 535, w: 210, top: 356, color: '#ffd23e' },
    { place: 3, x: 770, w: 210, top: 462, color: '#c98a4b' },
  ];
  const baseY = 556;
  for (const block of blocks) {
    const car = ordered[block.place - 1];
    if (!car) continue;
    ctx.fillStyle = '#232c3d';
    ctx.fillRect(block.x, block.top, block.w, baseY - block.top);
    ctx.fillStyle = block.color;
    ctx.fillRect(block.x, block.top, block.w, 12);
    label(ctx, String(block.place), block.x + block.w / 2, block.top + 66, 52, block.color, 'center');
    const podiumCar = {
      spec: car.spec, color: car.color, accent: car.accent,
      silhouette: car.silhouette, length: car.length, width: car.width,
      bodyStyle: car.bodyStyle, steerVisual: 0, number: car.number,
      braking: false, accelerating: false, forwardSpeed: 0,
    };
    ctx.save();
    ctx.translate(block.x + block.w / 2, block.top - 34);
    ctx.rotate(-0.08);
    drawCarShape(ctx, podiumCar, 2.7);
    ctx.restore();
    if (block.place === 1) drawTrophy(ctx, block.x + block.w / 2, block.top - 96);
    label(ctx, car.name, block.x + block.w / 2, baseY + 30, 22, car === race.playerCar ? '#ffd23e' : '#ffffff', 'center');
    label(ctx, formatRaceTime(car.displayTime), block.x + block.w / 2, baseY + 54, 17, '#cfe3f2', 'center', 'normal');
  }
  label(ctx, 'P4 ' + (ordered[3] ? ordered[3].name : '') + '   ·   P5 ' + (ordered[4] ? ordered[4].name : '') + '   ·   P6 ' + (ordered[5] ? ordered[5].name : ''), VIEW.width / 2, 142, 15, '#8fa8bc', 'center', 'normal');
  if (race.playerCar.position === 1) label(ctx, '★ VICTORY ★', VIEW.width / 2, 178, 26, '#ffd23e', 'center');
  else label(ctx, 'YOU FINISHED P' + race.playerCar.position, VIEW.width / 2, 178, 20, '#cfe3f2', 'center');
  const again = layout.againButton;
  ctx.fillStyle = '#2ea855';
  ctx.beginPath();
  ctx.roundRect(again.x, again.y, again.w, again.h, 14);
  ctx.fill();
  label(ctx, 'RACE AGAIN', again.x + again.w / 2, again.y + 38, 24, '#ffffff', 'center');
  const resBtn = layout.resultsButton;
  ctx.fillStyle = '#2a3444';
  ctx.beginPath();
  ctx.roundRect(resBtn.x, resBtn.y, resBtn.w, resBtn.h, 14);
  ctx.fill();
  label(ctx, 'RESULTS', resBtn.x + resBtn.w / 2, resBtn.y + 38, 24, '#ffffff', 'center');
  const menuBtn = layout.menuButton;
  ctx.fillStyle = '#2a3444';
  ctx.beginPath();
  ctx.roundRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h, 14);
  ctx.fill();
  label(ctx, 'MENU', menuBtn.x + menuBtn.w / 2, menuBtn.y + 38, 24, '#ffffff', 'center');
  if (race.confetti && race.confetti.length) drawConfetti(ctx, race.confetti, t);
  return layout;
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,9,14,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 240, 250, 480, 210);
  label(ctx, 'PAUSED', VIEW.width / 2, 322, 44, '#ffffff', 'center');
  label(ctx, 'P or Esc: resume', VIEW.width / 2, 368, 20, '#cfe3f2', 'center', 'normal');
  label(ctx, 'R: restart race', VIEW.width / 2, 398, 20, '#cfe3f2', 'center', 'normal');
}
