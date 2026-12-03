// Car physics: one arcade model shared by the player and every rival.
// Velocity is split into forward and lateral parts; grip eats the lateral
// part, and when hard steering at speed overwhelms grip the car drifts.
// No DOM access in this file, so node can simulate whole races headlessly.

import { SURFACE, DRIFT, TRACK_TUNING } from './config.js';
import { querySurface, startGridPose } from './track.js';

export function createCar(spec, driverName, isPlayer) {
  return {
    spec,
    name: driverName,
    isPlayer: !!isPlayer,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0,
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    steerVisual: 0,
    braking: false,
    accelerating: false,
    startedLap: false,
    drifting: false,
    surface: 'asphalt',
    sampleIndex: 0,
    lastSPos: 0,
    progress: 0,
    lap: 1,
    lapStartTime: 0,
    lastLap: 0,
    bestLap: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    wrongWay: false,
    wrongWayTimer: 0,
    scrapeTimer: 0,
    smokeAccumulator: 0,
    position: 6,
    color: spec.bodyColor,
    accent: spec.accentColor,
    silhouette: spec.silhouette,
    bodyStyle: spec.bodyStyle === 1 ? 1 : 0,
    length: spec.length || 38,
    width: spec.width || 19,
    radius: 16,
  };
}

export function placeCarOnGrid(car, track, slot) {
  const pose = startGridPose(track, slot);
  car.x = pose.x;
  car.y = pose.y;
  car.angle = pose.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.forwardSpeed = 0;
  car.lateralSpeed = 0;
  car.sampleIndex = pose.index;
  car.lastSPos = track.length - pose.back;
  car.progress = -pose.back;
  car.lap = 1;
  car.startedLap = false;
  car.braking = false;
  car.accelerating = false;
  car.lapStartTime = 0;
  car.lastLap = 0;
  car.bestLap = 0;
  car.lapTimes = [];
  car.finished = false;
  car.finishTime = 0;
  car.wrongWay = false;
  car.wrongWayTimer = 0;
  car.drifting = false;
  car.smokeAccumulator = 0;
  car.lastSkidX = undefined;
  car.lastSkidY = undefined;
  return car;
}

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function stepCarPhysics(car, input, track, dt, raceTime) {
  const events = { drifting: false, scrape: false, onGrass: false, onKerb: false, smoke: 0 };
  const spec = car.spec;
  car.braking = !!input.brake && car.forwardSpeed > 4;
  car.accelerating = !!input.accelerate;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const lx = -fy;
  const ly = fx;
  let forward = car.vx * fx + car.vy * fy;
  let lateral = car.vx * lx + car.vy * ly;

  const surfaceInfo = querySurface(track, car.x, car.y, car.sampleIndex);
  car.surface = surfaceInfo.surface;
  events.onGrass = surfaceInfo.surface === 'grass';
  events.onKerb = surfaceInfo.surface === 'kerb';

  let gripScale = SURFACE.asphaltGrip;
  if (surfaceInfo.surface === 'kerb') gripScale = SURFACE.kerbGrip;
  if (surfaceInfo.surface === 'grass') gripScale = SURFACE.grassGrip;

  // Steering rotates the nose; the velocity vector is rebuilt in the
  // frame the step started in, so the carcass lags the nose and real
  // slip builds up. Grip then pulls the velocity back toward the nose:
  // at cornering speeds that fight is exactly what makes braking matter.
  const steer = clamp(input.steer || 0, -1, 1);
  car.steerVisual += (steer - car.steerVisual) * Math.min(1, dt * 14);
  const speedAbs = Math.abs(forward);
  const rolling = clamp(speedAbs / 55, 0, 1);
  const speedFactor = 1 / (1 + Math.pow(speedAbs / 190, 1.6) * 0.55);
  const reverseSign = forward < -2 ? -1 : 1;
  const turnRateNow = steer * spec.turnRate * rolling * speedFactor * reverseSign;

  // Engine and brakes act along the nose.
  if (input.accelerate) {
    const headroom = clamp(1 - forward / spec.maxSpeed, 0, 1);
    forward += spec.accel * (0.55 + 0.45 * headroom) * dt;
  }
  if (input.brake) {
    if (forward > 4) forward -= spec.brake * dt;
    else forward = Math.max(forward - 90 * dt, -62);
  }
  if (input.handbrake) {
    forward -= forward * 1.4 * dt;
  }

  // Drag: gentle on asphalt, punishing on grass so cutting corners loses time.
  let drag = 0.14 + speedAbs * 0.00028;
  if (surfaceInfo.surface === 'kerb') drag += SURFACE.kerbDrag;
  if (surfaceInfo.surface === 'grass') {
    drag += SURFACE.grassDrag;
    if (forward > SURFACE.grassMaxSpeed) forward -= (forward - SURFACE.grassMaxSpeed) * 2.2 * dt;
  }
  forward -= forward * drag * dt;
  if (!input.accelerate && !input.brake) forward -= forward * 0.25 * dt;

  // Grip: lateral velocity decays toward the nose direction; hard
  // steering at speed lowers the decay and the car slides. Handbrake
  // lowers it much further. A big slide also scrubs forward speed, so
  // arriving too fast costs time even before the barrier does.
  const driftDemand = clamp((speedAbs - 120) / 190, 0, 1) * Math.abs(steer);
  let gripRate = spec.grip * gripScale * (1 - 0.45 * driftDemand);
  if (input.handbrake) gripRate *= 0.32;
  lateral -= lateral * Math.min(1, gripRate * dt);
  if (input.handbrake && speedAbs > 60) {
    lateral += steer * speedAbs * 0.8 * dt;
  }
  if (Math.abs(lateral) > 45) {
    forward -= Math.sign(forward) * Math.abs(lateral) * 1.15 * dt;
  }

  car.drifting = Math.abs(lateral) > DRIFT.lateralThreshold && speedAbs > 70;
  events.drifting = car.drifting;
  if (car.drifting) {
    car.smokeAccumulator += DRIFT.smokeRate * dt;
    events.smoke = Math.floor(car.smokeAccumulator);
    car.smokeAccumulator -= events.smoke;
    forward -= forward * 0.55 * dt;
  }

  car.vx = fx * forward + lx * lateral;
  car.vy = fy * forward + ly * lateral;
  car.angle += turnRateNow * dt;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.forwardSpeed = forward;
  car.lateralSpeed = lateral;
  car.speed = Math.hypot(car.vx, car.vy);

  applyBarrierCollision(car, track, events);
  updateCarProgress(car, track, dt, raceTime);
  if (car.scrapeTimer > 0) car.scrapeTimer -= dt;
  return events;
}

function applyBarrierCollision(car, track, events) {
  const info = querySurface(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = info.index;
  const limit = TRACK_TUNING.barrierDistance;
  if (info.distance <= limit) return;
  const s = info.sample;
  const dx = car.x - s.x;
  const dy = car.y - s.y;
  const dist = Math.max(info.distance, 0.001);
  const ux = dx / dist;
  const uy = dy / dist;
  car.x = s.x + ux * limit;
  car.y = s.y + uy * limit;
  const outward = car.vx * ux + car.vy * uy;
  if (outward > 0) {
    car.vx -= ux * outward * 1.35;
    car.vy -= uy * outward * 1.35;
  }
  car.vx *= 0.62;
  car.vy *= 0.62;
  car.speed = Math.hypot(car.vx, car.vy);
  car.scrapeTimer = 0.35;
  events.scrape = true;
}

export function updateCarProgress(car, track, dt, raceTime) {
  const info = querySurface(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = info.index;
  let ds = info.sPos - car.lastSPos;
  const half = track.length / 2;
  if (ds > half) ds -= track.length;
  if (ds < -half) ds += track.length;
  // A jump bigger than the car could drive in one step is a cut across the
  // infield seen by the nearest-sample search; it earns no progress.
  const maxStep = Math.max(14, car.speed * dt * 2.4);
  if (Math.abs(ds) <= maxStep) {
    car.progress += ds;
  }
  car.lastSPos = info.sPos;

  const alongTrack = car.vx * info.sample.tx + car.vy * info.sample.ty;
  if (car.speed > 45 && alongTrack < -28) car.wrongWayTimer += dt;
  else car.wrongWayTimer = Math.max(0, car.wrongWayTimer - dt * 2);
  car.wrongWay = car.wrongWayTimer > 0.45;

  if (car.finished) return;
  if (!car.startedLap && car.progress >= 0) {
    // First crossing of the line starts the lap clock; the run from the
    // grid slot to the line is not part of lap one.
    car.startedLap = true;
    car.lapStartTime = raceTime;
  }
  const lapIndex = Math.floor(car.progress / track.length);
  const shownLap = Math.max(1, Math.min(3, lapIndex + 1));
  if (shownLap !== car.lap && car.progress > 0) {
    const lapTime = raceTime - car.lapStartTime;
    if (car.lapStartTime > 0 || lapIndex >= 1) {
      car.lastLap = lapTime;
      car.lapTimes.push(lapTime);
      if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lapStartTime = raceTime;
    car.lap = shownLap;
  }
  if (car.progress >= track.length * 3) {
    const finalLap = raceTime - car.lapStartTime;
    car.lastLap = finalLap;
    car.lapTimes.push(finalLap);
    if (car.bestLap === 0 || finalLap < car.bestLap) car.bestLap = finalLap;
    car.finished = true;
    car.finishTime = raceTime;
    car.lap = 3;
  }
}

export function collideCarPair(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const minDist = a.radius + b.radius;
  if (distSq >= minDist * minDist || distSq === 0) return false;
  const dist = Math.sqrt(distSq);
  const ux = dx / dist;
  const uy = dy / dist;
  const overlap = (minDist - dist) * 0.62;
  a.x -= ux * overlap;
  a.y -= uy * overlap;
  b.x += ux * overlap;
  b.y += uy * overlap;
  const closing = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (closing < 0) {
    const impulse = -closing * 0.55;
    a.vx -= ux * impulse;
    a.vy -= uy * impulse;
    b.vx += ux * impulse;
    b.vy += uy * impulse;
  }
  a.vx *= 0.9; a.vy *= 0.9;
  b.vx *= 0.9; b.vy *= 0.9;
  a.scrapeTimer = 0.3;
  b.scrapeTimer = 0.3;
  return true;
}

export function rankCarsByProgress(cars) {
  const ordered = cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  for (let i = 0; i < ordered.length; i++) ordered[i].position = i + 1;
  return ordered;
}
