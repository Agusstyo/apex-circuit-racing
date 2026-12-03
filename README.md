# Apex Circuit

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Agusstyo/apex-circuit-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Agusstyo/apex-circuit-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Apex Circuit is a top-down 2D circuit racer for the desktop browser. Pick one of three cars with real trade-offs — the balanced Kestrel GT, the straight-line Lance V12, or the high-grip Badger AWD — paint it in one of eight liveries, choose a spoiler or classic tail, then race three laps against five rivals on the flowing Harbor Loop, the technical Canyon GP, or Neon Bay, a night-city circuit of lit buildings, street lamps and headlight beams where tight hairpins reward braking early.

## How to play

- On the select screen, use ↑↓ to pick a row (car, paint, body, track) and ←→ to change it, or click the cards. Enter starts the race.
- Drive with the arrow keys or WASD. Space is the handbrake for tight drifts.
- Hard steering at speed breaks traction: watch for tyre smoke and twin skid marks, and use the grass runoff sparingly — it slows you down.
- The HUD shows lap, position, speed, race time, last and best lap, the delta to your best lap, position-change popups, and a live minimap. A FINAL LAP banner and a wrong-way warning keep you oriented.
- Rival drivers brake for corners, fight for the racing line, and rubber-band gently so the field stays close to the finish. The top three take the podium under confetti and a checkered flag.

## Run it

Serve the game folder with the bundled static server, then open the printed local address in a desktop browser:

```sh
node serve.ts
```

To produce the hand-in output (game, screenshots, and dossier) locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The game is plain static files under `game/` with no build step and no network requests: every script it loads lives in this repository.

## Race notes

- Harbor Loop is the flowing circuit: fast sweepers where the Lance V12 stretches its legs, with a lakeside infield and the grandstand on the start straight.
- Canyon GP is the technical circuit: a long straight into a tight hairpin with 150 and 75 braking boards, then a chicane that punishes late braking.
- Neon Bay is the night circuit: a street course between lit city blocks and the bay, with glowing cyan-magenta kerbs, street lamps, headlight beams, and two tight hairpins that reward patience on the throttle.
- Engine, skid, and countdown sounds are synthesized in the browser; press M to mute. P pauses, R restarts.

<sub>Entered on [make.fun](https://make.fun/?ref=hh8nsv3m&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
