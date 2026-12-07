# BUILD_NOTES — TARKAM NIGHT (Best Soccer Game)

## Concept

The field for a soccer bounty converges on the penalty shootout: one
kick, one keeper, no match. TARKAM NIGHT is the opposite — a full 5v5
match on a village pitch at dusk (tarkam = antar-kampung football),
built to score on the judge's own criteria in order:

1. **Complete game in screenshots** — pitch, two goals, two teams, ball,
   scoreboard and clock, a match that can end (2-minute clock, full-time
   screen with stats).
2. **Fun and depth** — passing with a lead, pressing, hold-to-charge
   shooting, and stamina: sprinting drains it, so shaping a move beats
   chasing the ball.
3. **Feel and polish** — passes travel with a lead, shots rise (the ball
   has real height and a ground shadow), the crowd jumps and confetti
   flies when the ball crosses the line.
4. **Look and originality** — dusk sky, floodlight cones, mud patches
   that slow the ball, a home crowd with a painted banner, fictional
   kampung teams (PS Melati vs PS Kenanga). No commercial game's names,
   characters or art.
5. **Structure** — one job per file, named for what it does (see README).

## Mechanics

- 5v5 (GK + 2 DF + MF + FW per team), auto-switch to the ball carrier.
- Pass (X): picks the mate best aligned with the carrier's facing,
  weighted by forward progress and space; the receiver takes control.
- Shoot (hold C): power = base + charge, ball height from vertical
  velocity (peak ~35 px on a full charge); the keeper reads the shot
  and dives to the predicted line.
- Tackle (Z): short lunge with cooldown; wins the ball inside range.
- Stamina: sprint drains 34/s, pressing drains, regen when idle. Below
  15, sprint locks until 30.
- AI (10 Hz decisions): the carrier dribbles, passes when pressed,
  shoots in range; the nearest outfielder presses; the rest hold a
  shape pulled toward the ball; the keeper tracks the ball on its line.
- Mud patches: ball friction ×5 inside, players ×0.72 — the pitch
  itself is part of the game.
- Match: 120 s, kick-off after every goal with a 2.6 s celebration,
  full-time whistle, stats (shots / passes / tackles), best-night
  record in localStorage.
- Sound is synthesised WebAudio (whistle, kick, cheer) — no files.

## Verification (rebuild session, 2026-12-07, post-opening)

- Kit re-verified against the fresh manifest: 24/24 files, 0 mismatch.
  Live requirements checked via the make.fun API: thinking_reproduces
  min_authored 0.30 / max_unwritten_share 0.40, entrypoint main.ts,
  deadline 2026-12-08T16:00Z, blind rounds as in the spec.
- Real-browser playtest (headless Chromium, real key/mouse events,
  harness in ~/workspace/makefun-soccer-tests/playtest.mjs): 20/20
  checks PASS, zero console errors — title → kick-off → clock counts
  down (119.9 → 118.4) → move → sprint drains stamina (100 → 75) →
  X passes → hold-C shoots (shot counted, ball rises z 19, vz 63) →
  Z tackle safe → click-teammate pass → forced goal scores for home
  → "GOOOL!" banner → kick-off resumes → full-time → Enter restarts.
- Headless AI-vs-AI full-match simulations (Node, several runs):
  matches always end at clock 0 with goals on both sides and shots
  counted for both teams, no exceptions. Runs observed: 11-6 (home 25
  shots / away 12), 4-5 (24/17), 10-6 (23/18), 12-14 (17/19), 9-14
  (21/22), 9-6 (26/15), 12-4 (18/14), 4-4 (7/8), 13-7 (23/9).
  Totals run higher than the reference 8-1 — the match is a fast
  arcade game, a goal roughly every 5-8 s — but no run is 0-0 and no
  team is ever shut out of shots. Most goals come from placed shots
  at 200-350 px; a minority are close-range rebounds.
- Isolated shot trials (40 each): corner shots from 280 px score
  26/40 and 23/40 (roughly half); central shots from 280 px are saved
  40/40; close-range (150 px) placed shots score 40/40; long-range
  (450 px) full-power shots are saved most of the time (corner 7/40,
  central 5/40).
- `node main.ts` run twice into separate dirs — byte-identical output
  trees (determinism). Dossier 556,742 bytes, text 57,521 bytes
  (cap 163,840), 4 images, cover index 0. Dossier verified byte for
  byte equal to a fresh buildDossier call on the same tree.
- Screenshots are real captures of frozen `?shot=` scenes, 1280×800
  JPEG, each under 256 KiB: 1-title.jpg 94,252 B; 2-play.jpg 92,843 B;
  3-goal.jpg 107,576 B; 4-end.jpg 77,975 B. Visually inspected: all
  four readable, scoreboard legible, no UI element overlapping another.
- `node --check` passes on all eight game/src/*.js files.

## Balance fixes applied during verification

- Goal attribution: home attacks right, away attacks left (right line
  = home scores).
- Keeper dive delay is frame-based and the keeper keeps holding its
  line (tracking the ball) while the delay runs; only then does it
  sprint to the dive target.
- Keeper parry applies to ANY fast ball travelling at its goal on the
  field side of the keeper, not just shots — a hard pass cannot roll
  into the net, and a ball already past the keeper cannot be parried.
- The intended pass receiver controls a firm pass at speed; other
  players only trap a slow ball.
- Tackle is a gamble (60% win, 1.4 s cooldown) and the tackled player
  cannot re-trap for 0.4 s.
- AI shooting: doShoot aims at goalY + sin(facing) * 44, so the
  facing's vertical component IS the aim — the AI faces steeply
  up/down (asin of 0.7-1.0 of the corner) to place the shot. Facing
  at the aim point instead puts the ball almost straight at the
  keeper, which the first version did and scored 0/40 from 280 px.
- AI presser sprints while closing to tackle range: sprinting only
  beyond 120 px lets a sprint-dribbling carrier pull away forever and
  the ball is never won back (spec §4.9's own rationale is that a
  walking carrier is always caught before shooting range).

## Layout (repo root)

`main.ts`, `serve.ts`, `README.md`, `BUILD_NOTES.md`, `LICENSE`,
`shots.json`, `.makefun/owner.json`, `vendor/makefun-game.ts` (kit copy,
unchanged), `game/index.html`, `game/src/{config,random,audio,world,
input,render,shots,main}.js`, `screenshots/{1-title,2-play,3-goal,
4-end}.jpg`.
