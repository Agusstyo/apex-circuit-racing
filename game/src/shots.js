// Screenshot staging: each shot builds a deterministic scene from the seed
// so the four dossier images always show the same readable moments: the
// grid under start lights, a lap-2 pack fight by the finish line, a smoky
// hairpin drift, and the results table.

import { pointAtDistance } from './track.js';
import { rankCarsByProgress } from './car.js';

export function placeCarAtProgress(car, track, progress, lateral, speed, angleOffset) {
  const sPos = ((progress % track.length) + track.length) % track.length;
  const pose = pointAtDistance(track, sPos, lateral);
  car.x = pose.x;
  car.y = pose.y;
  car.angle = pose.angle + (angleOffset || 0);
  car.vx = Math.cos(pose.angle) * speed;
  car.vy = Math.sin(pose.angle) * speed;
  car.speed = Math.abs(speed);
  car.forwardSpeed = speed;
  car.lateralSpeed = 0;
  car.sampleIndex = pose.index;
  car.lastSPos = sPos;
  car.progress = progress;
  car.lap = Math.max(1, Math.min(3, Math.floor(progress / track.length) + 1));
  car.startedLap = progress >= 0;
  car.finished = false;
  car.finishTime = 0;
  car.wrongWay = false;
  car.wrongWayTimer = 0;
  return car;
}

function settleRace(race, helpers, seconds, playerInput) {
  const steps = Math.round(seconds * 120);
  race.shotInput = playerInput || null;
  for (let i = 0; i < steps; i++) helpers.stepRace(race, 1 / 120);
  race.shotInput = null;
  rankCarsByProgress(race.cars);
  race.orderedCars = rankCarsByProgress(race.cars);
}

function slowestCornerS(track) {
  let slowest = Infinity;
  let at = 0;
  for (let i = 0; i < track.count; i++) {
    if (track.samples[i].cornerSpeed < slowest) {
      slowest = track.samples[i].cornerSpeed;
      at = track.samples[i].s;
    }
  }
  return at;
}

function turnDirectionAt(track, sPos) {
  const index = Math.floor((((sPos % track.length) + track.length) % track.length) / track.spacing);
  const n = track.count;
  const before = track.samples[(index - 6 + n) % n].angle;
  const after = track.samples[(index + 6) % n].angle;
  let diff = after - before;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff >= 0 ? 1 : -1;
}

export function stageGridShot(race, helpers) {
  helpers.setupRace(race, 0, 0);
  race.state = 'countdown';
  race.countdown = 1.75;
  race.time = 0;
  race.message = '';
  race.messageTimer = 0;
  const player = race.playerCar;
  race.camera.x = player.x + 80;
  race.camera.y = player.y - 24;
  race.camera.zoom = 1.08;
  race.orderedCars = rankCarsByProgress(race.cars);
  return race;
}

export function stageRaceShot(race, helpers) {
  helpers.setupRace(race, 0, 0);
  const track = race.track;
  const L = track.length;
  race.state = 'racing';
  race.time = 42.3;
  const base = L + (L - 165);
  const player = race.playerCar;
  placeCarAtProgress(player, track, base, -16, 288, 0.04);
  player.lastLap = 16.1;
  player.bestLap = 15.8;
  player.lapTimes = [16.1];
  player.lapStartTime = race.time - 14.2;
  const offsets = [58, 26, -34, -68, -104];
  const laterals = [14, -26, 20, -8, 28];
  const speeds = [282, 292, 274, 266, 258];
  for (let i = 0; i < race.rivalCars.length; i++) {
    const rival = race.rivalCars[i];
    placeCarAtProgress(rival, track, base + offsets[i], laterals[i], speeds[i], 0);
    rival.lastLap = 15.9 + i * 0.4;
    rival.bestLap = 15.6 + i * 0.35;
    rival.lapTimes = [rival.lastLap];
    rival.lapStartTime = race.time - 14 - i * 0.3;
  }
  settleRace(race, helpers, 0.3, null);
  race.message = 'LAP 2/3';
  race.messageTimer = 2;
  race.camera.x = player.x;
  race.camera.y = player.y;
  race.camera.zoom = 1.02;
  return race;
}

export function stageDriftShot(race, helpers) {
  helpers.setupRace(race, 1, 2);
  const track = race.track;
  const L = track.length;
  race.state = 'racing';
  race.time = 44.6;
  const hairpinS = slowestCornerS(track);
  const player = race.playerCar;
  const direction = turnDirectionAt(track, hairpinS);
  const base = L + hairpinS - 38;
  placeCarAtProgress(player, track, base, direction * 14, 262, direction * 0.42);
  player.lastLap = 21.3;
  player.bestLap = 20.8;
  player.lapTimes = [21.3];
  player.lapStartTime = race.time - 13.5;
  const offsets = [130, -95, -150, -205, 190];
  const laterals = [-12, 18, -20, 8, 24];
  const speeds = [170, 222, 212, 202, 152];
  for (let i = 0; i < race.rivalCars.length; i++) {
    const rival = race.rivalCars[i];
    placeCarAtProgress(rival, track, base + offsets[i], laterals[i], speeds[i], 0);
    rival.lastLap = 20.9 + i * 0.5;
    rival.bestLap = 20.5 + i * 0.4;
    rival.lapTimes = [rival.lastLap];
    rival.lapStartTime = race.time - 13 - i * 0.4;
  }
  settleRace(race, helpers, 0.32, {
    accelerate: true,
    brake: false,
    steer: direction,
    handbrake: true,
  });
  race.message = '';
  race.messageTimer = 0;
  race.camera.x = player.x;
  race.camera.y = player.y;
  race.camera.zoom = 1.0;
  return race;
}

export function stageFinishShot(race, helpers) {
  helpers.setupRace(race, 0, 0);
  const track = race.track;
  const L = track.length;
  race.state = 'finished';
  race.time = 57.6;
  const gaps = [0, 1.8, 3.9, 7.2, 10.5, 15.9];
  const bests = [14.8, 15.2, 15.0, 15.7, 16.0, 16.4];
  const ordered = [race.playerCar].concat(race.rivalCars);
  for (let i = 0; i < ordered.length; i++) {
    const car = ordered[i];
    placeCarAtProgress(car, track, L * 3 - 40 - i * 55, i % 2 === 0 ? -14 : 16, 120, 0);
    car.finished = true;
    car.finishTime = 57.6 + gaps[i];
    car.displayTime = car.finishTime;
    car.bestLap = bests[i];
    car.lastLap = bests[i] + 0.7;
    car.lapTimes = [bests[i] + 1.2, bests[i] + 0.4, bests[i] + 0.7];
    car.lap = 3;
    car.position = i + 1;
  }
  race.orderedCars = ordered;
  race.camera.x = (track.bounds.minX + track.bounds.maxX) / 2;
  race.camera.y = (track.bounds.minY + track.bounds.maxY) / 2;
  race.camera.zoom = 0.44;
  race.message = '';
  race.messageTimer = 0;
  return race;
}

export function stageMenuShot(menu) {
  // The menu shot shows the top-speed car and the technical circuit
  // selected, so both choices read as deliberate in one frame.
  menu.carIndex = 1;
  menu.trackIndex = 1;
  menu.row = 0;
  return menu;
}

export function stageShotByName(name, race, helpers) {
  if (name === 'grid') return stageGridShot(race, helpers);
  if (name === 'race') return stageRaceShot(race, helpers);
  if (name === 'drift') return stageDriftShot(race, helpers);
  if (name === 'finish') return stageFinishShot(race, helpers);
  return null;
}
