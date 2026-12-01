# Emberwild — Survive the Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/aminmaghfuriprive/emberwild-survival-privem/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/aminmaghfuriprive/emberwild-survival-privem/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original 2D survival game for the [make.fun bounty “Make the best survival game”](https://make.fun/bounty/best-survival-game-20261130-2200) (`best-survival-game-20261130-2200`).

You are Ash, a survivor dropped in a wild clearing with nothing but an axe.
Chop wood, crack stone, gather berries and fibre, and build a campfire before
dusk — because when night falls, the wolves come hunting, and they fear only
firelight. Eat to stay fed, keep your health up, and survive **3 nights** to win.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server — `node serve.ts` serves it on http://localhost:8080). No network, no
build step, no install.

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Space or Click | Swing the axe — chop, gather, fight |
| E | Gather (same as swing) |
| Q | Eat berries / meat |
| 1 | Build a Campfire (5 Wood + 3 Stone) |
| 2 | Light a Torch (2 Wood + 1 Fibre) |
| C | Crafting panel |
| 3 | Raise a Log Wall (8 Wood) |
| R | Restart after game over / victory |
| Enter / Click | Start from the title screen |

## The survival loop

- **Day** — gather: trees give wood, rocks give stone, bushes give berries,
  grass gives fibre. Hunger drains the whole time.
- **Dusk** — build before dark: a campfire heals you, lights the night, and
  keeps wolves at bay; a torch does the same around you; a log wall blocks
  wolves outright.
- **Night** — wolves spawn at the edge of the clearing and hunt you. Fight
  them off with the axe (a slain wolf drops meat) or hold your ground by the
  fire. Survive the night: +100 score, and the next night brings a bigger pack.
- **Starving** (hunger 0) drains health. Eat berries (+26 hunger) or meat
  (+42 hunger). Being fed slowly heals you; sitting by a fire heals faster.

Survive 3 nights to win — then keep going for score.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the kit's vendored library.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `game/index.html` — the game page (canvas, no external files).
- `game/src/` — the game's own source, one job per file:
  - `config.js` — all tuning numbers and colours
  - `random.js` — the seeded RNG (same seed, same world)
  - `world.js` — the simulation: resources, hunger, wolves, crafting
  - `render.js` — all drawing: terrain, creatures, firelight, HUD, screens
  - `input.js` — keyboard and mouse
  - `audio.js` — synthesized sound effects (WebAudio, no audio files)
  - `shots.js` — the deterministic screenshot scenes (`?shot=…`)
  - `main.js` — the game loop and screen flow
- `screenshots/` — 4 real renders of the game's own code (see `shots.json`).
- `shots.json` — which `?shot=` scene each screenshot was taken from.

## Screenshots

Each screenshot is a real render of the game in a headless browser, staged by
playing the real rules forward from a fixed seed (`game/src/shots.js`):

1. `1-day.jpg` — mid-day play: survivor, campfire built, full HUD
   (health, hunger, day clock, inventory, crafting)
2. `2-night.jpg` — night: firelight, torch, wolves closing in
3. `3-craft.jpg` — the crafting panel with a stocked inventory
4. `4-start.jpg` — the title screen over the dawn clearing

## License

MIT — see `LICENSE`.
