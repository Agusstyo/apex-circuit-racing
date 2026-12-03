// Interface drawing: menu cards, the race HUD in the screen corners,
// countdown lights, centre messages and the results table. Everything is
// drawn on the canvas so screenshots show one consistent interface.

import { VIEW, PLAYER_CARS, formatRaceTime, formatLapTime, speedToKmh } from './config.js';
import { drawCarShape, drawTrackOverview } from './render.js';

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
    carCards: [0, 1, 2].map((i) => ({ x: 36 + i * 416, y: 138, w: 392, h: 218 })),
    trackCards: [0, 1].map((i) => ({ x: 36 + i * 620, y: 386, w: 596, h: 178 })),
    startButton: { x: 430, y: 592, w: 420, h: 66 },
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
  label(ctx, 'APEX CIRCUIT', VIEW.width / 2, 72, 58, '#ffd23e', 'center');
  label(ctx, '3 laps  ·  6 cars  ·  corners reward braking early', VIEW.width / 2, 104, 20, '#cfe3f2', 'center', 'normal');
  label(ctx, 'CHOOSE YOUR CAR', 36, 130, 19, '#9fb6c9', 'left');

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
    const previewCar = {
      spec, color: spec.bodyColor, accent: spec.accentColor,
      silhouette: spec.silhouette, length: spec.length, width: spec.width,
      steerVisual: 0, number: i + 1,
    };
    ctx.save();
    ctx.translate(card.x + card.w / 2, card.y + 62);
    ctx.rotate(-0.12);
    drawCarShape(ctx, previewCar, 2.5);
    ctx.restore();
    label(ctx, spec.name, card.x + card.w / 2, card.y + 126, 27, '#ffffff', 'center');
    label(ctx, spec.tagline, card.x + card.w / 2, card.y + 150, 16, '#b9cddd', 'center', 'normal');
    label(ctx, 'SPEED', card.x + 22, card.y + 176, 13, '#9fb6c9', 'left');
    statBar(ctx, card.x + 92, card.y + 166, 130, spec.maxSpeed / 360, '#f2762e');
    label(ctx, 'GRIP', card.x + 22, card.y + 198, 13, '#9fb6c9', 'left');
    statBar(ctx, card.x + 92, card.y + 188, 130, spec.grip / 9.5, '#58b368');
    label(ctx, 'BRAKE', card.x + 236, card.y + 176, 13, '#9fb6c9', 'left');
    statBar(ctx, card.x + 306, card.y + 166, 68, spec.brake / 340, '#3e7bfa');
    label(ctx, 'ACCEL', card.x + 236, card.y + 198, 13, '#9fb6c9', 'left');
    statBar(ctx, card.x + 306, card.y + 188, 68, spec.accel / 190, '#ffd23e');
    if (selected) label(ctx, 'SELECTED', card.x + card.w - 16, card.y + 28, 15, '#ffd23e', 'right');
  }

  label(ctx, 'CHOOSE YOUR TRACK', 36, 380, 19, '#9fb6c9', 'left');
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
    drawTrackOverview(ctx, track, { x: card.x + 16, y: card.y + 14, w: 300, h: 150 }, null, null);
    label(ctx, track.name, card.x + 338, card.y + 58, 30, '#ffffff', 'left');
    label(ctx, track.def.tagline, card.x + 338, card.y + 88, 16, '#b9cddd', 'left', 'normal');
    label(ctx, '3 LAPS · 6 CARS', card.x + 338, card.y + 120, 16, '#ffd23e', 'left');
    if (selected) label(ctx, 'SELECTED', card.x + card.w - 16, card.y + 30, 15, '#ffd23e', 'right');
  }

  const btn = layout.startButton;
  const hovered = hoverPoint && hoverPoint.x >= btn.x && hoverPoint.x <= btn.x + btn.w && hoverPoint.y >= btn.y && hoverPoint.y <= btn.y + btn.h;
  ctx.fillStyle = hovered ? '#3ecf6e' : '#2ea855';
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 16);
  ctx.fill();
  label(ctx, 'START RACE', VIEW.width / 2, btn.y + 44, 32, '#ffffff', 'center');
  label(ctx, 'Drive: Arrow keys / WASD   ·   Handbrake: Space   ·   Pause: P   ·   Sound: M   ·   Click cards or use arrow keys + Enter', VIEW.width / 2, 692, 16, '#8fa8bc', 'center', 'normal');
  return layout;
}

export function drawRaceHud(ctx, race) {
  const player = race.playerCar;
  panel(ctx, 16, 16, 258, 158);
  label(ctx, 'LAP ' + player.lap + '/3', 34, 68, 46, '#ffffff', 'left');
  label(ctx, 'TIME  ' + formatRaceTime(race.time), 34, 100, 21, '#cfe3f2', 'left', 'normal');
  label(ctx, 'LAST  ' + formatLapTime(player.lastLap), 34, 128, 19, '#9fb6c9', 'left', 'normal');
  label(ctx, 'BEST  ' + formatLapTime(player.bestLap), 34, 154, 19, '#ffd23e', 'left', 'normal');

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
    label(ctx, race.message, VIEW.width / 2, 210, 44, '#ffd23e', 'center');
  }
}

export function drawCountdown(ctx, countdown) {
  panel(ctx, VIEW.width / 2 - 170, 54, 340, 118);
  // Lights come on one by one, then all turn green for GO.
  const lit = countdown > 2.55 ? 1 : countdown > 1.7 ? 2 : 3;
  const go = countdown <= 0;
  for (let i = 0; i < 3; i++) {
    const x = VIEW.width / 2 - 84 + i * 84;
    ctx.fillStyle = go ? '#2ea855' : i < lit ? '#e5484d' : '#3a414d';
    ctx.beginPath();
    ctx.arc(x, 104, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14141a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  label(ctx, go ? 'GO!' : 'GET READY', VIEW.width / 2, 160, 26, go ? '#2ea855' : '#ffffff', 'center');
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
    againButton: { x: 300, y: 592, w: 300, h: 58 },
    menuButton: { x: 680, y: 592, w: 300, h: 58 },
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
