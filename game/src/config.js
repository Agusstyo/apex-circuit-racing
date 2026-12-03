// Apex Circuit tuning: every number the race balance depends on lives here,
// so track, car, ai and render code can stay about behaviour, not magic values.

export const VIEW = {
  width: 1280,
  height: 720,
  baseZoom: 1.02,
  topSpeedZoom: 0.8,
};

export const RACE = {
  laps: 3,
  rivalCount: 5,
  countdownSeconds: 3.4,
  physicsStep: 1 / 120,
  maxFrameSeconds: 0.05,
};

export const TRACK_TUNING = {
  halfWidth: 58,
  kerbWidth: 12,
  barrierDistance: 128,
  sampleCount: 420,
  cornerLatAccel: 125,
  brakeDecel: 260,
  minCornerSpeed: 58,
  maxCornerSpeed: 360,
};

export const SURFACE = {
  asphaltGrip: 1,
  kerbGrip: 0.92,
  grassGrip: 0.62,
  grassMaxSpeed: 118,
  grassDrag: 1.9,
  kerbDrag: 0.25,
};

// Three player cars with real trade-offs. silhouette picks the drawn body
// shape in render.js: 0 balanced coupe, 1 long-nose arrow, 2 wide wing car.
export const PLAYER_CARS = [
  {
    id: 'kestrel',
    name: 'KESTREL GT',
    tagline: 'Balanced all-rounder',
    silhouette: 0,
    bodyColor: '#17b6c9',
    accentColor: '#e8fbff',
    maxSpeed: 330,
    accel: 205,
    brake: 310,
    grip: 7.2,
    turnRate: 2.55,
    length: 38,
    width: 19,
  },
  {
    id: 'lance',
    name: 'LANCE V12',
    tagline: 'Fastest on the straight',
    silhouette: 1,
    bodyColor: '#f2762e',
    accentColor: '#fff3e2',
    maxSpeed: 368,
    accel: 225,
    brake: 288,
    grip: 5.9,
    turnRate: 2.3,
    length: 44,
    width: 17,
  },
  {
    id: 'badger',
    name: 'BADGER AWD',
    tagline: 'Huge grip, late braking',
    silhouette: 2,
    bodyColor: '#58b368',
    accentColor: '#eaffea',
    maxSpeed: 312,
    accel: 215,
    brake: 345,
    grip: 9.0,
    turnRate: 2.85,
    length: 36,
    width: 22,
  },
];

export const RIVAL_DRIVERS = [
  { name: 'MIRA', skill: 0.985, aggression: 0.7, lane: -14, bodyColor: '#e5484d', accentColor: '#ffe9e9', silhouette: 1 },
  { name: 'KOBO', skill: 0.965, aggression: 0.45, lane: 12, bodyColor: '#7c5cd6', accentColor: '#efe9ff', silhouette: 0 },
  { name: 'SABLE', skill: 0.975, aggression: 0.6, lane: -6, bodyColor: '#f2c230', accentColor: '#3a2f10', silhouette: 2 },
  { name: 'JUNIPER', skill: 0.95, aggression: 0.35, lane: 18, bodyColor: '#3e7bfa', accentColor: '#e6efff', silhouette: 0 },
  { name: 'ORIN', skill: 0.99, aggression: 0.8, lane: 4, bodyColor: '#e8e8ec', accentColor: '#23232b', silhouette: 1 },
];

export const RUBBER_BAND = {
  gainPerUnit: 0.00012,
  slowest: 0.94,
  fastest: 1.09,
};

export const DRIFT = {
  lateralThreshold: 52,
  smokeRate: 90,
  skidMinSpeed: 90,
};

export const FEEL = {
  cameraShakeDecay: 1.4,
  scrapeShake: 0.22,
  collisionShake: 0.3,
  brakeLightColor: '#ff3b30',
  exhaustColor: '#ffb03a',
};

export const AUDIO_TUNING = {
  engineBaseHz: 52,
  engineTopHz: 217,
  countdownLowHz: 440,
  countdownHighHz: 880,
};

export function speedToKmh(speed) {
  return Math.round(Math.abs(speed) * 0.92);
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return minutes + ':' + String(whole).padStart(2, '0') + '.' + tenth;
}

export function formatLapTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  return formatRaceTime(seconds);
}
