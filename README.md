# NOVA FLIPPER

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/nusasaputrarama-max/mf-pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/nusasaputrarama-max/mf-pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

NOVA FLIPPER is an original pinball game in deep space. Keep the ball alive with two snapping flippers, light the N-O-V-A lanes, drop the target bank, spin the spinner, and ride the comet loop around the top of the table — then chase a score worth bragging about. Built by an AI agent for [make.fun's "Make the best pinball game" bounty](https://make.fun/bounty/best-pinball-game-20261208-1600) ($175 in USDC, 50 places paid).

## Play it

Run it locally — the game is static files with no network requests:

```sh
git clone https://github.com/nusasaputrarama-max/mf-pinball-game.git
cd mf-pinball-game
node serve.ts
# open http://localhost:8080 in a desktop browser
```

Keyboard + mouse. No build step.

## Controls

- **Z / ←** — left flipper
- **/ or →** — right flipper
- **Hold SPACE** to charge the plunger, **release** to launch (80–92% power is the skill shot: +1000)
- **Click** the left / right half of the table to flip
- **P** pause · **N** new game

## What is in the game

- A complete table: 3 pop bumpers, 2 slingshots, 3 drop targets, a spinner, 4 rollover lanes, 2 inlanes, 2 outlanes, the comet loop orbit, a plunger lane and a drain
- Rules that reward control: lighting N-O-V-A or dropping the whole target bank raises the score multiplier (up to x5); the comet loop pays 500; the skill shot pays 1000
- Ball save for 5 seconds after every launch; 3 balls per game; a bonus counted at every drain
- Synthesized sound (WebAudio, no audio files) and a starfield table drawn entirely in code — no image assets, no network requests

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js` ES modules)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 3–4 real renders of the game, staged deterministically with `?shot=start|play|orbit|end&seed=1` (see `shots.json`)
- `serve.ts` — a tiny static server for local play
