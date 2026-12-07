# tarkam-night

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/pisangcoklat28/tarkam-night/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/pisangcoklat28/tarkam-night/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

TARKAM NIGHT — a 5v5 village football match at dusk under floodlights. PS Melati vs PS Kenanga, two minutes on a muddy kampung pitch: pass to shape the move, sprint on stamina, shoot with a rising ball, press and tackle to win it back. The crowd jumps when the ball crosses the line.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## Play

- **WASD / arrows** — move the highlighted player
- **Shift** — sprint (drains stamina)
- **X** — pass to the best teammate ahead
- **Hold C, release** — shoot (longer hold = harder, higher shot)
- **Z** — tackle / lunge for the ball
- **Q** — switch to the teammate nearest the ball
- **Click a teammate** — pass straight to them
- **Enter** — kick-off / play again

A match lasts 2 minutes. Most goals at the final whistle wins; the night's record is kept in your browser.

## How it is built

- `game/src/world.js` — match state, ball physics, AI (pressing, runs, keeper dives)
- `game/src/render.js` — canvas drawing: dusk sky, floodlights, pitch, crowd, players
- `game/src/config.js` — every tuned number in one place
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised whistle, kicks and crowd (no audio files)
- `game/src/random.js` — seeded RNG for reproducible staged scenes
- `game/src/shots.js` — the four frozen scenes the screenshots are taken from
- `game/src/main.js` — boot, frame loop, state machine

---

<sub>Entered on [make.fun](https://make.fun/?ref=pnkygqwg&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
