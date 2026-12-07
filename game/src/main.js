// main.js — boots TARKAM NIGHT: wires canvas + audio + world + renderer
// + input, runs the frame loop with dt clamped to 0.05 s, and stages a
// ?shot= scene when the query param is present. Exposes window.__game
// for the playtest harness ({world, api, shot}).
import { CANVAS_W, CANVAS_H } from './config.js';
import { createWorld, startMatch, step, doPass } from './world.js';
import { render } from './render.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';
import { audio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const world = createWorld();
// The human steers a home player; the match starts with the home FW.
world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'FW');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');

// Drain world sound events into the synthesiser.
function drainEvents() {
  for (const ev of world.events.splice(0)) {
    if (ev === 'whistle') audio.whistle(false);
    else if (ev === 'whistle-long') audio.whistle(true);
    else if (ev === 'kick') audio.kick(false);
    else if (ev === 'kick-hard') audio.kick(true);
    else if (ev === 'pass') audio.pass();
    else if (ev === 'cheer') audio.cheer();
  }
}

// Click a teammate to pass straight to them.
const input = new Input(canvas, (x, y) => {
  if (world.phase !== 'play') return;
  const carrier = world.ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  let best = null;
  let bd = 40; // click radius in px
  for (const m of world.players) {
    if (m.team !== 'home' || m === carrier) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < bd) { bd = d; best = m; }
  }
  if (best) {
    doPass(world, carrier, best);
    audio.click();
  }
});

const api = {
  controlledPlayer() {
    return world.controlled;
  },
  teamPlayers(team) {
    return world.players.filter((p) => p.team === team);
  },
};

window.__game = { world, api, shot: shotName };

if (shotName && stageShot(world, shotName, seed)) {
  // Frozen staged scene: render once, no loop, same frame every time.
  render(ctx, world, 1.35);
  drainEvents();
} else {
  let last = performance.now();
  let elapsed = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;

    if (input.consumeEnter()) {
      if (world.phase === 'title') {
        startMatch(world);
        world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'FW');
        audio.click();
      } else if (world.phase === 'end') {
        startMatch(world);
        world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'FW');
        audio.click();
      }
    }

    let human = null;
    if (world.phase === 'play' && world.controlled) {
      const { mx, my } = input.moveVector();
      const shootReleased = input.consumeShootRelease();
      human = {
        mx, my,
        sprint: input.sprint,
        pass: input.consumePass(),
        shootHeld: input.shootHeld,
        shootRelease: shootReleased ? world.controlled.charge : null,
        tackle: input.consumeTackle(),
        switch: input.consumeSwitch(),
      };
    } else {
      // Still consume edge queues so a key pressed on another screen
      // does not fire later.
      input.consumePass();
      input.consumeTackle();
      input.consumeSwitch();
      input.consumeShootRelease();
    }

    step(world, dt, human);
    drainEvents();
    render(ctx, world, elapsed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
