# NOVA BLOOM — Neon Arena Arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/farcasteralpha/makefun-best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/farcasteralpha/makefun-best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A complete, original arcade game that runs in the browser. Pure canvas, no
libraries, no build step, no network requests: serve `game/` with any static
server and open `game/index.html` in desktop Chrome to play.

You are the Wisp, one small light against a garden that wants to bloom over
everything. Shoot the blooms, chain kills into a combo, graze their thorns
for bonus points, and hold the arena wave after wave. Every fifth wave the
Bloom Monarch rises — beat it for +1000.

## How to play

- **WASD / arrows** — move
- **Mouse** — aim
- **Hold click / Space** — fire
- **Shift** — dash (brief invulnerability, 1.5 s recharge)
- **P / Esc** — pause, **M** — mute, **R** — instant restart

## What is in the garden

- **Waves that escalate** — Sprouts drift in, Darts telegraph then lunge,
  Spinners keep their distance and fire thorn orbs, Splitters break into
  two Sprouts when they die. Every 5th wave is a boss wave.
- **Combo scoring** — kills chained within 2.5 s raise the multiplier, up
  to x8. Clearing a wave banks a bonus of 100 per wave.
- **Graze bonus** — let a thorn orb pass within a hair of the Wisp without
  touching it: +25, and it counts toward nothing but nerve.
- **Petal pickups** — shield (one free hit), rapid fire, triple shot, star
  magnet, and a rare extra life (max 5).
- **Boss fights** — the Bloom Monarch fires radial thorn bursts and spawns
  Sprouts. Its health bar sits under the score.
- **Feel** — screen shake, hit flashes, particle bursts, floating score
  popups, and a full WebAudio synth soundtrack of blips and booms. No
  audio files, no downloads.
- **Instant restarts** — R from anywhere, even mid-wave. Every death names
  its cause on the game-over screen, next to the final score, wave,
  kills, grazes and hit accuracy.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and
writes `dossier.json` there with the vendored make.fun library.
