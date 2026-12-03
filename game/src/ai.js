// Rival drivers: each steers toward a lookahead point on the racing line,
// brakes for the corner speeds track.js precomputed, overtakes when a car
// blocks the lane, and rubber-bands gently so the field stays close.
// No DOM access in this file.

import { RUBBER_BAND } from './config.js';
import { pointAtDistance } from './track.js';

export function createDriver(rivalDef, seedPhase) {
  return {
    name: rivalDef.name,
    skill: rivalDef.skill,
    aggression: rivalDef.aggression,
    homeLane: rivalDef.lane,
    phase: seedPhase,
    lane: rivalDef.lane,
    targetLane: rivalDef.lane,
    wanderTimer: 0,
  };
}

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function rubberBandFactor(driverProgress, playerProgress) {
  const gap = playerProgress - driverProgress;
  return clamp(1 + gap * RUBBER_BAND.gainPerUnit, RUBBER_BAND.slowest, RUBBER_BAND.fastest);
}

function findCarAhead(car, others) {
  let nearest = null;
  let nearestGap = Infinity;
  for (const other of others) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 4 && gap < 95) {
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      if (Math.hypot(dx, dy) < 110 && gap < nearestGap) {
        nearestGap = gap;
        nearest = other;
      }
    }
  }
  return nearest;
}

export function brakingTargetSpeed(track, sPos, brakeDecel) {
  // The fastest speed now that still allows braking down to every corner
  // ahead: each sample caps speed by its own corner speed plus the braking
  // distance available before it. Straights stay fast, hairpins bite.
  const n = track.count;
  const wrapped = ((sPos % track.length) + track.length) % track.length;
  const start = Math.floor(wrapped / track.spacing);
  const steps = Math.ceil(300 / track.spacing);
  let target = Infinity;
  for (let k = 0; k <= steps; k++) {
    const sample = track.samples[(start + k) % n];
    const distance = k * track.spacing;
    const allowed = Math.sqrt(sample.cornerSpeed * sample.cornerSpeed + 2 * brakeDecel * distance);
    if (allowed < target) target = allowed;
  }
  return target;
}

export function computeAIInput(car, driver, track, others, playerProgress, dt, elapsed) {
  const input = { accelerate: false, brake: false, steer: 0, handbrake: false };
  const speed = Math.max(car.forwardSpeed, 0);

  // Lane choice: hold a home line, drift slowly for variety, and step
  // sideways to pass when the car ahead is close.
  driver.wanderTimer -= dt;
  if (driver.wanderTimer <= 0) {
    driver.wanderTimer = 2.5 + (Math.sin(driver.phase * 7.3 + elapsed * 0.11) * 0.5 + 0.5) * 3;
    driver.targetLane = driver.homeLane + Math.sin(driver.phase + elapsed * 0.23) * 10;
  }
  const ahead = findCarAhead(car, others);
  let liftOff = false;
  if (ahead) {
    const side = ahead.progress > car.progress ? (car.x < ahead.x ? -1 : 1) : 1;
    const passSide = (Math.sin(driver.phase * 3.1) > 0 ? 1 : -1) * side;
    driver.targetLane = clamp(driver.homeLane + passSide * 30 * (0.5 + driver.aggression), -38, 38);
    if (car.speed > ahead.speed + 26) liftOff = true;
  }
  driver.lane += (driver.targetLane - driver.lane) * Math.min(1, dt * 1.6);
  driver.lane += defensiveLaneShift(car, others, driver.aggression) * Math.min(1, dt * 2.2);
  driver.lane = clamp(driver.lane, -42, 42);

  // Steering toward a lookahead point that grows with speed. The cap
  // keeps the target inside the hairpin instead of chord-cutting it.
  const lookahead = Math.min(58 + speed * 0.34, 150);
  const target = pointAtDistance(track, car.lastSPos + lookahead, driver.lane);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDifference(desired, car.angle);
  input.steer = clamp(diff * 2.7, -1, 1);

  // Throttle and brake from the braking-aware corner target ahead.
  const band = rubberBandFactor(car.progress, playerProgress);
  const cornerCap = brakingTargetSpeed(track, car.lastSPos, car.spec.brake * 0.82);
  const targetSpeed = Math.min(car.spec.maxSpeed, cornerCap * (0.94 + driver.skill * 0.14)) * band;
  if (car.surface === 'grass') {
    input.accelerate = speed < 105;
    input.steer = clamp(diff * 2.0, -1, 1);
  } else if (ahead && car.speed > ahead.speed + 55) {
    input.brake = true;
  } else if (speed < targetSpeed - 6 && !liftOff) {
    input.accelerate = true;
  } else if (speed > targetSpeed + 10) {
    input.brake = true;
  } else if (liftOff) {
    input.accelerate = false;
  } else {
    input.accelerate = speed < targetSpeed;
  }
  if (Math.abs(diff) > 0.85 && speed > 150) input.brake = true;
  return input;
}

export function estimateFinishTime(car, track, raceTime) {
  if (car.finished) return car.finishTime;
  const remaining = Math.max(0, track.length * 3 - car.progress);
  const pace = Math.max(car.speed, 120);
  return raceTime + remaining / pace;
}

export function gapToCarAhead(car, others) {
  const ahead = findCarAhead(car, others);
  if (!ahead) return null;
  return { car: ahead, gapUnits: ahead.progress - car.progress };
}

export function defensiveLaneShift(car, others, aggression) {
  // A rival running alongside pushes the lane choice away, so side-by-side
  // cars leave room instead of grinding through each other.
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    if (Math.hypot(dx, dy) < 46 && Math.abs(other.progress - car.progress) < 30) {
      const side = dx * -Math.sin(car.angle) + dy * Math.cos(car.angle) > 0 ? -1 : 1;
      return side * (10 + aggression * 14);
    }
  }
  return 0;
}
