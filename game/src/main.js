// Apex Circuit entry point: owns the state machine (menu, countdown,
// racing, paused, results), the fixed-step simulation loop, camera work,
// particles, and the deterministic screenshot staging hooks.

import { VIEW, RACE, PLAYER_CARS, PLAYER_COLORS, BODY_STYLES, RIVAL_DRIVERS, FEEL, speedToKmh } from './config.js';
import { TRACK_DEFS, buildTrack } from './track.js';
import { createCar, placeCarOnGrid, stepCarPhysics, collideCarPair, rankCarsByProgress } from './car.js';
import { createDriver, computeAIInput, estimateFinishTime } from './ai.js';
import { createInput, pointInRect } from './input.js';
import { buildTrackCanvas, drawWorld, drawSpeedLines, createSeededRandom, makeConfetti } from './render.js';
import { drawMenu, drawRaceHud, drawCountdown, drawResults, drawPodium, drawPaused, menuLayout, resultsLayout, podiumLayout } from './hud.js';
import { createAudio } from './audio.js';
import { stageShotByName, stageMenuShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

window.addEventListener('error', (event) => {
  document.title = 'APEX-ERROR ' + (event.message || 'unknown');
  if (statusEl) statusEl.textContent = 'error: ' + (event.message || 'unknown');
});

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const SEED = Number.isFinite(seedParam) ? seedParam : 7;
const SHOT = params.get('shot');
const AUTODRIVE = params.get('autodrive') === '1';
const AUTOSTART = params.get('autostart') === '1';

const input = createInput(canvas, VIEW.width, VIEW.height);
const audio = createAudio();
const tracks = TRACK_DEFS.map((def) => buildTrack(def));
const trackImages = tracks.map(() => null);

function trackImageFor(index) {
  if (!trackImages[index]) trackImages[index] = buildTrackCanvas(tracks[index], SEED);
  return trackImages[index];
}

// The select screen is also reachable by URL (?track=2&car=1&color=3
// &style=1) so screenshots and shared links open on a chosen setup.
function paramIndex(name, fallback, count) {
  const value = Number.parseInt(params.get(name) || '', 10);
  return Number.isFinite(value) && value >= 0 && value < count ? value : fallback;
}

const menu = {
  carIndex: paramIndex('car', 0, PLAYER_CARS.length),
  trackIndex: paramIndex('track', 0, tracks.length),
  colorIndex: paramIndex('color', 0, PLAYER_COLORS.length),
  bodyStyle: paramIndex('style', 0, BODY_STYLES.length),
  row: 0,
};

function rivalSpecFor(rivalDef, rivalIndex) {
  const base = PLAYER_CARS[rivalDef.silhouette];
  const pace = 0.94 + rivalDef.skill * 0.07;
  return {
    id: 'rival-' + rivalDef.name.toLowerCase(),
    name: rivalDef.name,
    silhouette: rivalDef.silhouette,
    // Alternate spoiler/classic tails through the field so the pack
    // shows both body styles at once.
    bodyStyle: rivalIndex % 2,
    bodyColor: rivalDef.bodyColor,
    accentColor: rivalDef.accentColor,
    maxSpeed: Math.round(330 * pace),
    accel: Math.round(205 * pace),
    brake: 305,
    grip: base.grip,
    turnRate: base.turnRate,
    length: base.length,
    width: base.width,
  };
}

function createRaceObject() {
  return {
    track: tracks[0],
    trackIndex: 0,
    carIndex: 0,
    trackImage: trackImageFor(0),
    cars: [],
    rivalCars: [],
    playerCar: null,
    driverByCar: new Map(),
    playerDriver: createDriver({ name: 'YOU', skill: 1.0, aggression: 0.6, lane: 0 }, 1.7),
    time: 0,
    state: 'menu',
    countdown: 0,
    beepStage: 0,
    orderedCars: [],
    skidMarks: [],
    smoke: [],
    camera: { x: 800, y: 550, zoom: 1 },
    message: '',
    messageTimer: 0,
    lastPlayerLap: 1,
    lapDelta: null,
    posPopupText: '',
    posPopupTimer: 0,
    posPopupGained: true,
    prevPlayerPos: 4,
    confetti: [],
    shake: 0,
    shotInput: null,
    frozen: false,
    elapsed: 0,
  };
}

const race = createRaceObject();
let appState = 'menu';

function setupRace(targetRace, trackIndex, carIndex, colorIndex, bodyStyle) {
  targetRace.trackIndex = trackIndex;
  targetRace.carIndex = carIndex;
  targetRace.track = tracks[trackIndex];
  targetRace.trackImage = trackImageFor(trackIndex);
  const track = targetRace.track;
  const paint = PLAYER_COLORS[colorIndex || 0] || PLAYER_COLORS[0];
  const playerSpec = {
    ...PLAYER_CARS[carIndex],
    bodyColor: paint.bodyColor,
    accentColor: paint.accentColor,
    bodyStyle: bodyStyle === 1 ? 1 : 0,
  };
  const player = createCar(playerSpec, 'YOU', true);
  const gridOrder = [4, 0, 2, -1, 1, 3];
  const cars = [];
  const rivals = [];
  targetRace.driverByCar = new Map();
  const random = createSeededRandom(SEED * 31 + trackIndex * 7 + carIndex);
  for (let slot = 0; slot < 6; slot++) {
    const rivalIndex = gridOrder[slot];
    if (rivalIndex === -1) {
      player.number = slot + 1;
      placeCarOnGrid(player, track, slot);
      cars.push(player);
    } else {
      const rivalDef = RIVAL_DRIVERS[rivalIndex];
      const rival = createCar(rivalSpecFor(rivalDef, rivalIndex), rivalDef.name, false);
      rival.number = slot + 1;
      placeCarOnGrid(rival, track, slot);
      targetRace.driverByCar.set(rival, createDriver(rivalDef, random() * 20));
      cars.push(rival);
      rivals.push(rival);
    }
  }
  targetRace.cars = cars;
  targetRace.rivalCars = rivals;
  targetRace.playerCar = player;
  targetRace.time = 0;
  targetRace.state = 'countdown';
  targetRace.countdown = RACE.countdownSeconds;
  targetRace.beepStage = 0;
  targetRace.skidMarks = [];
  targetRace.smoke = [];
  targetRace.message = '';
  targetRace.messageTimer = 0;
  targetRace.lastPlayerLap = 1;
  targetRace.lapDelta = null;
  targetRace.posPopupText = '';
  targetRace.posPopupTimer = 0;
  targetRace.confetti = [];
  targetRace.shake = 0;
  targetRace.shotInput = null;
  targetRace.orderedCars = rankCarsByProgress(cars);
  targetRace.prevPlayerPos = player.position;
  targetRace.camera.x = player.x;
  targetRace.camera.y = player.y;
  targetRace.camera.zoom = 1;
  return targetRace;
}

function spawnSmoke(targetRace, car, count) {
  const rearX = car.x - Math.cos(car.angle) * car.length * 0.42;
  const rearY = car.y - Math.sin(car.angle) * car.length * 0.42;
  for (let i = 0; i < count; i++) {
    targetRace.smoke.push({
      x: rearX + (Math.sin(targetRace.time * 37 + i * 2.3) * 5),
      y: rearY + (Math.cos(targetRace.time * 29 + i * 1.7) * 5),
      vx: -car.vx * 0.12,
      vy: -car.vy * 0.12 - 6,
      life: 0,
      maxLife: 1.2,
      size: 14 + (i % 5) * 2.2,
    });
  }
  if (targetRace.smoke.length > 340) targetRace.smoke.splice(0, targetRace.smoke.length - 340);
}

function addSkidMark(targetRace, car) {
  const rearX = car.x - Math.cos(car.angle) * car.length * 0.4;
  const rearY = car.y - Math.sin(car.angle) * car.length * 0.4;
  // Axle offset so render can draw one dark line per rear tyre.
  const ox = -Math.sin(car.angle) * car.width * 0.34;
  const oy = Math.cos(car.angle) * car.width * 0.34;
  if (car.lastSkidX !== undefined) {
    targetRace.skidMarks.push({ x1: car.lastSkidX, y1: car.lastSkidY, x2: rearX, y2: rearY, ox, oy });
    if (targetRace.skidMarks.length > 900) targetRace.skidMarks.splice(0, targetRace.skidMarks.length - 900);
  }
  car.lastSkidX = rearX;
  car.lastSkidY = rearY;
}

function stepRace(targetRace, dt) {
  const track = targetRace.track;
  const player = targetRace.playerCar;
  const bestBeforeStep = player.bestLap;
  targetRace.time += dt;
  for (const car of targetRace.cars) {
    let drive;
    if (car === player) {
      if (targetRace.shotInput) drive = targetRace.shotInput;
      else if (AUTODRIVE || targetRace.frozen) drive = computeAIInput(car, targetRace.playerDriver, track, targetRace.cars, player.progress, dt, targetRace.time);
      else drive = input.driveInput();
    } else {
      const driver = targetRace.driverByCar.get(car);
      drive = computeAIInput(car, driver, track, targetRace.cars, player.progress, dt, targetRace.time);
    }
    const events = stepCarPhysics(car, drive, track, dt, targetRace.time);
    if (events.smoke > 0) spawnSmoke(targetRace, car, events.smoke);
    if (car.drifting && car.speed > 90) addSkidMark(targetRace, car);
    else { car.lastSkidX = undefined; car.lastSkidY = undefined; }
    if (car === player && events.scrape && !targetRace.frozen) {
      audio.thud();
      targetRace.shake = Math.max(targetRace.shake, FEEL.scrapeShake);
    }
  }
  for (let i = 0; i < targetRace.cars.length; i++) {
    for (let j = i + 1; j < targetRace.cars.length; j++) {
      const hit = collideCarPair(targetRace.cars[i], targetRace.cars[j]);
      if (hit && (targetRace.cars[i] === player || targetRace.cars[j] === player) && !targetRace.frozen) {
        audio.thud();
        targetRace.shake = Math.max(targetRace.shake, FEEL.collisionShake);
      }
    }
  }
  for (let i = targetRace.smoke.length - 1; i >= 0; i--) {
    const puff = targetRace.smoke[i];
    puff.life += dt;
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
    if (puff.life >= puff.maxLife) targetRace.smoke.splice(i, 1);
  }
  targetRace.orderedCars = rankCarsByProgress(targetRace.cars);
  if (player.position !== targetRace.prevPlayerPos && targetRace.state === 'racing' && targetRace.time > 2) {
    targetRace.posPopupGained = player.position < targetRace.prevPlayerPos;
    targetRace.posPopupText = 'P' + player.position + (targetRace.posPopupGained ? ' ▲' : ' ▼');
    targetRace.posPopupTimer = 1.6;
  }
  targetRace.prevPlayerPos = player.position;
  if (player.lap !== targetRace.lastPlayerLap) {
    targetRace.lastPlayerLap = player.lap;
    targetRace.lapDelta = bestBeforeStep > 0 && player.lastLap > 0 ? player.lastLap - bestBeforeStep : null;
    if (player.lap === 2) { targetRace.message = 'LAP 2/3'; targetRace.messageTimer = 2.2; }
    if (player.lap === 3) { targetRace.message = 'FINAL LAP!'; targetRace.messageTimer = 2.6; }
    if (!targetRace.frozen) audio.lapChime(player.lap === 3);
  }
  if (player.finished && targetRace.state === 'racing') {
    targetRace.state = 'finished';
    appState = 'finished';
    for (const car of targetRace.cars) {
      car.displayTime = car.finished ? car.finishTime : estimateFinishTime(car, track, targetRace.time);
    }
    targetRace.orderedCars = targetRace.cars.slice().sort((a, b) => a.displayTime - b.displayTime);
    for (let i = 0; i < targetRace.orderedCars.length; i++) targetRace.orderedCars[i].position = i + 1;
    targetRace.confetti = makeConfetti(150, SEED * 13 + targetRace.trackIndex);
    if (!targetRace.frozen) audio.fanfare();
  }
}

function updateCamera(targetRace, dt) {
  const player = targetRace.playerCar;
  if (!player) return;
  const speedRatio = Math.min(1, Math.abs(player.forwardSpeed) / player.spec.maxSpeed);
  const targetZoom = VIEW.baseZoom + (VIEW.topSpeedZoom - VIEW.baseZoom) * speedRatio;
  // Lookahead leads the car by its velocity so corners open up early;
  // the blend keeps the follow smooth instead of snapping to the nose.
  const lookX = player.x + player.vx * 0.32;
  const lookY = player.y + player.vy * 0.32;
  const blend = Math.min(1, dt * 3.6);
  targetRace.camera.x += (lookX - targetRace.camera.x) * blend;
  targetRace.camera.y += (lookY - targetRace.camera.y) * blend;
  targetRace.camera.zoom += (targetZoom - targetRace.camera.zoom) * Math.min(1, dt * 2.2);
  if (targetRace.shake > 0) {
    targetRace.camera.x += (Math.sin(targetRace.elapsed * 61) * 7) * targetRace.shake;
    targetRace.camera.y += (Math.cos(targetRace.elapsed * 53) * 7) * targetRace.shake;
    targetRace.shake = Math.max(0, targetRace.shake - dt * 1.4);
  }
}

function startRaceFromMenu() {
  setupRace(race, menu.trackIndex, menu.carIndex, menu.colorIndex, menu.bodyStyle);
  appState = 'countdown';
  audio.unlock();
}

function restartRace() {
  setupRace(race, menu.trackIndex, menu.carIndex, menu.colorIndex, menu.bodyStyle);
  appState = 'countdown';
}

function updateMenu() {
  const layout = menuLayout();
  const click = input.takeClick();
  const rowCounts = [PLAYER_CARS.length, PLAYER_COLORS.length, BODY_STYLES.length, tracks.length];
  function adjustRow(delta) {
    const count = rowCounts[menu.row];
    const next = (value) => (value + delta + count) % count;
    if (menu.row === 0) menu.carIndex = next(menu.carIndex);
    else if (menu.row === 1) menu.colorIndex = next(menu.colorIndex);
    else if (menu.row === 2) menu.bodyStyle = next(menu.bodyStyle);
    else menu.trackIndex = next(menu.trackIndex);
  }
  if (input.state.menuLeftPressed) adjustRow(-1);
  if (input.state.menuRightPressed) adjustRow(1);
  if (input.state.menuDownPressed) menu.row = Math.min(3, menu.row + 1);
  if (input.state.menuUpPressed) menu.row = Math.max(0, menu.row - 1);
  if (click) {
    audio.unlock();
    for (let i = 0; i < layout.carCards.length; i++) {
      if (pointInRect(click, layout.carCards[i])) { menu.carIndex = i; menu.row = 0; }
    }
    for (let i = 0; i < layout.colorSwatches.length; i++) {
      if (pointInRect(click, layout.colorSwatches[i])) { menu.colorIndex = i; menu.row = 1; }
    }
    for (let i = 0; i < layout.styleButtons.length; i++) {
      if (pointInRect(click, layout.styleButtons[i])) { menu.bodyStyle = i; menu.row = 2; }
    }
    for (let i = 0; i < layout.trackCards.length; i++) {
      if (pointInRect(click, layout.trackCards[i])) { menu.trackIndex = i; menu.row = 3; }
    }
    if (pointInRect(click, layout.startButton)) startRaceFromMenu();
  }
  if (input.state.confirmPressed) startRaceFromMenu();
}

function updateCountdown(dt) {
  race.countdown -= dt;
  const stage = race.countdown > 2.55 ? 1 : race.countdown > 1.7 ? 2 : race.countdown > 0 ? 3 : 4;
  if (stage !== race.beepStage) {
    race.beepStage = stage;
    if (stage >= 1 && stage <= 3) audio.countdownBeep(false);
    if (stage === 4) audio.countdownBeep(true);
  }
  if (race.countdown <= 0) {
    race.state = 'racing';
    appState = 'racing';
    race.message = 'GO!';
    race.messageTimer = 1.1;
  }
  updateCamera(race, dt);
}

function updateFinished() {
  const layout = resultsLayout();
  const click = input.takeClick();
  if (click && pointInRect(click, layout.podiumButton)) {
    appState = 'podium';
  } else if (click && pointInRect(click, layout.againButton)) {
    restartRace();
  } else if (click && pointInRect(click, layout.menuButton)) {
    appState = 'menu';
    race.state = 'menu';
  }
  if (input.state.confirmPressed) appState = 'podium';
  if (input.state.restartPressed) restartRace();
}

function updatePodium() {
  const layout = podiumLayout();
  const click = input.takeClick();
  if (click && pointInRect(click, layout.againButton)) {
    restartRace();
  } else if (click && pointInRect(click, layout.resultsButton)) {
    appState = 'finished';
  } else if (click && pointInRect(click, layout.menuButton)) {
    appState = 'menu';
    race.state = 'menu';
  }
  if (input.state.confirmPressed || input.state.restartPressed) restartRace();
}

function drawRaceScene() {
  drawWorld(ctx, {
    trackImage: race.trackImage,
    track: race.track,
    camera: race.camera,
    cars: race.cars,
    skidMarks: race.skidMarks,
    smoke: race.smoke,
    playerCar: race.playerCar,
    elapsed: race.frozen ? 1.25 : race.elapsed,
  });
  const player = race.playerCar;
  if (player && race.state === 'racing') {
    drawSpeedLines(ctx, Math.min(1, Math.abs(player.forwardSpeed) / player.spec.maxSpeed), race.frozen ? 3.7 : race.elapsed);
  }
}

function renderFrame() {
  if (appState === 'menu') {
    drawMenu(ctx, menu, tracks, input.state.hover);
    return;
  }
  drawRaceScene();
  if (appState === 'countdown') {
    drawRaceHud(ctx, race);
    drawCountdown(ctx, Math.max(race.countdown, 0));
  } else if (appState === 'racing') {
    drawRaceHud(ctx, race);
  } else if (appState === 'paused') {
    drawRaceHud(ctx, race);
    drawPaused(ctx);
  } else if (appState === 'finished') {
    drawResults(ctx, race, input.state.hover);
  } else if (appState === 'podium') {
    drawPodium(ctx, race, input.state.hover, race.frozen ? 2.4 : race.elapsed);
  }
}

let lastTimestamp = 0;
let accumulator = 0;

function frameLoop(timestamp) {
  requestAnimationFrame(frameLoop);
  if (!lastTimestamp) lastTimestamp = timestamp;
  let frameSeconds = Math.min((timestamp - lastTimestamp) / 1000, RACE.maxFrameSeconds);
  lastTimestamp = timestamp;
  if (frameSeconds < 0) frameSeconds = 0;
  race.elapsed += frameSeconds;
  if (input.state.anyKeyPressed) audio.unlock();
  if (input.state.mutePressed) audio.toggleMuted();

  if (!race.frozen) {
    if (appState === 'menu') {
      updateMenu();
    } else if (appState === 'countdown') {
      if (input.state.pausePressed) appState = 'paused';
      else updateCountdown(frameSeconds);
    } else if (appState === 'racing') {
      if (input.state.pausePressed) appState = 'paused';
      else if (input.state.restartPressed) { restartRace(); }
      else {
        accumulator += frameSeconds;
        while (accumulator >= RACE.physicsStep) {
          stepRace(race, RACE.physicsStep);
          accumulator -= RACE.physicsStep;
          if (appState !== 'racing') break;
        }
        updateCamera(race, frameSeconds);
      }
    } else if (appState === 'paused') {
      if (input.state.pausePressed) appState = race.state === 'countdown' ? 'countdown' : 'racing';
      if (input.state.restartPressed) { restartRace(); }
    } else if (appState === 'finished') {
      updateFinished();
    } else if (appState === 'podium') {
      updatePodium();
    }
    if (race.messageTimer > 0) race.messageTimer -= frameSeconds;
    if (race.posPopupTimer > 0) race.posPopupTimer -= frameSeconds;
    const player = race.playerCar;
    if (player) {
      audio.updateEngine(Math.abs(player.forwardSpeed) / player.spec.maxSpeed, player.drifting, appState === 'racing');
    }
  }
  input.clearFrameFlags();
  renderFrame();
  if (statusEl) {
    const player = race.playerCar;
    const detail = player
      ? ' t=' + race.time.toFixed(1) + ' lap=' + player.lap + ' pos=' + player.position + ' kmh=' + speedToKmh(player.speed)
      : '';
    statusEl.textContent = 'apex-circuit state=' + appState + ' seed=' + SEED + detail;
  }
}

function boot() {
  if (SHOT === 'menu' || SHOT === 'select') {
    stageMenuShot(menu);
    appState = 'menu';
    race.frozen = true;
  } else if (SHOT) {
    const helpers = { setupRace, stepRace };
    const staged = stageShotByName(SHOT, race, helpers);
    if (staged) {
      race.frozen = true;
      if (race.state === 'podium') appState = 'podium';
      else if (race.state === 'finished') appState = 'finished';
      else if (race.state === 'countdown') appState = 'countdown';
      else appState = 'racing';
    } else {
      appState = 'menu';
    }
  } else if (AUTOSTART) {
    // Demo mode: skip the menu and let the autopilot race, so a plain
    // page load shows the game playing itself.
    restartRace();
  } else {
    appState = 'menu';
  }
  renderFrame();
  requestAnimationFrame(frameLoop);
}

boot();
