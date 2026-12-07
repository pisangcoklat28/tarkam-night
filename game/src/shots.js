// shots.js — frozen staged scenes for the four screenshots, built from
// a fixed seed (mulberry32) so the same ?shot= URL always shows the
// same frame. Each scene mutates the world into a readable moment:
// title (teams lined up), play (mid-match, ball with the home FW),
// goal (ball crossing the line, GOOOL! banner, confetti, crowd up),
// end (full-time screen with a final score and stats).
import { mulberry32 } from './random.js';
import { PITCH, GOAL_Y, MATCH_SECONDS } from './config.js';
import { resetPositions } from './world.js';

function scatter(world, rng, range) {
  for (const p of world.players) {
    p.x += (rng() - 0.5) * range;
    p.y += (rng() - 0.5) * range;
    p.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, p.x));
    p.y = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, p.y));
    p.facing = (rng() - 0.5) * 1.2 + (p.team === 'home' ? 0 : Math.PI);
  }
}

function confetti(world, rng, gx, n) {
  const colors = ['#ffd23f', '#ff5964', '#ffffff', '#3fa7ff', '#7CFC66'];
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x: gx + (rng() - 0.5) * 500,
      y: GOAL_Y + (rng() - 0.5) * 260,
      vx: 0, vy: 0, life: 1.5,
      color: colors[Math.floor(rng() * colors.length)],
    });
  }
}

export function stageShot(world, name, seed = 1) {
  const rng = mulberry32(seed);
  const b = world.ball;
  if (name === 'title') {
    resetPositions(world);
    world.phase = 'title';
    world.clock = MATCH_SECONDS;
    world.score = { home: 0, away: 0 };
    world.banner = null;
    b.carrier = null;
    b.x = PITCH.x + PITCH.w / 2;
    b.y = GOAL_Y;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    return true;
  }
  if (name === 'play') {
    resetPositions(world);
    scatter(world, rng, 90);
    world.phase = 'play';
    world.clock = 73.5;
    world.score = { home: 1, away: 0 };
    world.stats = {
      home: { shots: 4, passes: 11, tackles: 6 },
      away: { shots: 2, passes: 8, tackles: 5 },
    };
    world.banner = null;
    world.crowdEnergy = 0.5;
    const fw = world.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = 760;
    fw.y = 380;
    fw.facing = 0;
    b.carrier = fw;
    b.passTarget = null;
    b.shotTeam = null;
    b.x = fw.x + 16;
    b.y = fw.y;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    if (world.controlled) world.controlled = fw;
    return true;
  }
  if (name === 'goal') {
    resetPositions(world);
    scatter(world, rng, 110);
    world.phase = 'goal';
    world.goalT = 2.6;
    world.clock = 47.3;
    world.score = { home: 1, away: 0 };
    world.stats = {
      home: { shots: 5, passes: 12, tackles: 6 },
      away: { shots: 2, passes: 8, tackles: 5 },
    };
    world.banner = 'GOOOL!';
    world.crowdEnergy = 1;
    b.carrier = null;
    b.passTarget = null;
    b.shotTeam = null;
    b.x = PITCH.x + PITCH.w + 6; // just past the right line, inside the net
    b.y = GOAL_Y + 12;
    b.z = 6;
    b.vx = 0; b.vy = 0; b.vz = 0;
    confetti(world, rng, PITCH.x + PITCH.w, 90);
    return true;
  }
  if (name === 'end') {
    resetPositions(world);
    world.phase = 'end';
    world.clock = 0;
    world.score = { home: 2, away: 1 };
    world.stats = {
      home: { shots: 9, passes: 24, tackles: 14 },
      away: { shots: 6, passes: 19, tackles: 11 },
    };
    world.banner = null;
    world.best = { diff: 1, score: '2-1' };
    b.carrier = null;
    b.x = PITCH.x + PITCH.w / 2;
    b.y = GOAL_Y;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    return true;
  }
  return false;
}
