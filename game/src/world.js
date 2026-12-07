// world.js — all simulation state and rules for TARKAM NIGHT.
// Pure logic: no DOM, no canvas, no AudioContext here, so a headless
// Node run can import this file and play a full AI-vs-AI match.
//
// Directions (the trap): home attacks RIGHT, away attacks LEFT.
// A ball crossing the RIGHT line scores for HOME; crossing the LEFT
// line scores for AWAY. Kick-off after a goal goes to the conceding team.
import {
  PITCH, GOAL_Y, GOAL_HALF_W, GOAL_DEPTH, GOAL_BAR_Z, MATCH_SECONDS,
  PLAYER_R, WALK_SPEED, SPRINT_SPEED, STAMINA_DRAIN_SPRINT,
  STAMINA_DRAIN_PRESS, STAMINA_REGEN_IDLE, STAMINA_REGEN_MOVE,
  STAMINA_SPRINT_LOCK, STAMINA_SPRINT_UNLOCK, TACKLE_LUNGE_SPEED,
  TACKLE_ACTIVE, TACKLE_COOLDOWN, TACKLE_RANGE, TACKLE_GRACE,
  TACKLE_WIN_CHANCE, TACKLE_STAMINA_COST, TACKLE_POP_SPEED, NO_TRAP_TIME,
  BALL_R, GRAVITY, FRICTION_GROUND, FRICTION_MUD, BOUNCE, WALL_BOUNCE,
  PASS_SPEED, PASS_TRAP_SPEED, TRAP_SPEED, TRAP_RADIUS, RECEIVER_RADIUS,
  SHOT_BASE_SPEED, SHOT_CHARGE_SPEED, MAX_CHARGE_TIME, SHOT_VZ_BASE,
  SHOT_VZ_CHARGE, SHOT_AIM_HALF, CARRY_AHEAD, PARRY_SPEED, PARRY_RADIUS,
  PARRY_Z_MAX, MUD, MUD_PLAYER_SLOW, TEAMS, FORMATION, AI_THINK,
  PRESS_RANGE, SHOOT_RANGE, SHOOT_CENTRE_BAND, PASS_PRESSURE_DIST,
  SPRINT_DRIBBLE_GAP, KEEPER_LINE_IN, KEEPER_SHADE, KEEPER_DIVE_DELAY,
  KEEPER_DIVE_ERROR, KEEPER_DIVE_SPEED, GOAL_CELEBRATION, CROWD_SIZE,
} from './config.js';

const LEFT_LINE = PITCH.x;
const RIGHT_LINE = PITCH.x + PITCH.w;
const TOP_LINE = PITCH.y;
const BOTTOM_LINE = PITCH.y + PITCH.h;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

function inMud(x, y) {
  for (const m of MUD) {
    const dx = (x - m.x) / m.rx;
    const dy = (y - m.y) / m.ry;
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}

function formationSpot(team, i) {
  const f = FORMATION[i];
  const fx = team === 'home' ? f.fx : 1 - f.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h, role: f.role };
}

function makePlayer(team, i) {
  const spot = formationSpot(team, i);
  return {
    id: `${team}-${spot.role.toLowerCase()}${i}`,
    team,
    role: spot.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI, // home faces right, away faces left
    stamina: 100,
    sprintLocked: false,
    homeX: spot.x,
    homeY: spot.y,
    // AI order, refreshed every AI_THINK seconds
    orderX: spot.x,
    orderY: spot.y,
    orderSprint: false,
    orderPress: false,
    aiT: Math.random() * AI_THINK,
    tackleT: 0, // >0 while the lunge is active
    tackleCd: 0,
    tackleDirX: 1,
    tackleDirY: 0,
    noTrapT: 0, // tackled player cannot re-trap while this runs
    charge: 0, // seconds of held shoot charge (human carrier)
    diveTarget: null, // keeper: y to dive to while a shot is in flight
    diveDelay: 0, // keeper: reaction delay, decremented EVERY frame
  };
}

export function createWorld() {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(makePlayer('home', i));
  for (let i = 0; i < 5; i++) players.push(makePlayer('away', i));

  const world = {
    phase: 'title', // title | play | goal | end
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: {
      x: PITCH.x + PITCH.w / 2, y: GOAL_Y, z: 0,
      vx: 0, vy: 0, vz: 0,
      carrier: null, passTarget: null, shotTeam: null, lastTouch: null,
    },
    stats: {
      home: { shots: 0, passes: 0, tackles: 0 },
      away: { shots: 0, passes: 0, tackles: 0 },
    },
    crowdEnergy: 0.25,
    banner: null,
    goalT: 0,
    concedingTeam: null,
    particles: [], // confetti {x,y,vx,vy,life,color}
    controlled: null, // the human-steered home player (null = all AI)
    best: null, // best-night record {diff, score} from localStorage
    events: [], // sound hooks the renderer/main drains: 'whistle' | 'kick' | 'pass' | 'cheer'
  };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('tarkam-night-best') : null;
    if (raw) world.best = JSON.parse(raw);
  } catch {
    world.best = null;
  }
  return world;
}

// ---------------------------------------------------------------- helpers

function teamPlayers(world, team) {
  return world.players.filter((p) => p.team === team);
}
function otherTeam(team) {
  return team === 'home' ? 'away' : 'home';
}
function attackGoalX(team) {
  return TEAMS[team].attackDir > 0 ? RIGHT_LINE : LEFT_LINE;
}
function ownGoalX(team) {
  return TEAMS[team].attackDir > 0 ? LEFT_LINE : RIGHT_LINE;
}
function keeperOf(world, team) {
  return teamPlayers(world, team).find((p) => p.role === 'GK');
}
function nearestFoe(world, p) {
  let best = null;
  let bd = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) { bd = d; best = q; }
  }
  return { player: best, dist: bd };
}
function clearDives(world) {
  for (const p of world.players) {
    p.diveTarget = null;
    p.diveDelay = 0;
  }
}

// ---------------------------------------------------------------- flow

export function resetPositions(world) {
  for (const p of world.players) {
    const spot = formationSpot(p.team, world.players.indexOf(p) % 5);
    p.x = spot.x; p.y = spot.y;
    p.vx = 0; p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.tackleT = 0; p.tackleCd = 0; p.noTrapT = 0; p.charge = 0;
    p.diveTarget = null; p.diveDelay = 0;
    p.orderX = spot.x; p.orderY = spot.y;
    p.orderSprint = false; p.orderPress = false;
  }
}

export function kickoff(world, team) {
  resetPositions(world);
  const fw = teamPlayers(world, team).find((p) => p.role === 'FW');
  fw.x = PITCH.x + PITCH.w / 2;
  fw.y = GOAL_Y;
  fw.facing = TEAMS[team].attackDir > 0 ? 0 : Math.PI;
  const b = world.ball;
  b.carrier = fw;
  b.passTarget = null;
  b.shotTeam = null;
  b.x = fw.x + Math.cos(fw.facing) * CARRY_AHEAD;
  b.y = fw.y + Math.sin(fw.facing) * CARRY_AHEAD;
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  b.lastTouch = fw;
  world.phase = 'play';
  world.banner = null;
  world.goalT = 0;
  clearDives(world);
  if (world.controlled) world.controlled = fw.team === 'home' ? fw : world.controlled;
  world.events.push('whistle');
}

export function startMatch(world) {
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  world.stats = {
    home: { shots: 0, passes: 0, tackles: 0 },
    away: { shots: 0, passes: 0, tackles: 0 },
  };
  world.crowdEnergy = 0.25;
  world.particles = [];
  world.concedingTeam = null;
  kickoff(world, 'home');
}

function endMatch(world) {
  world.phase = 'end';
  world.clock = 0;
  world.banner = null;
  world.events.push('whistle-long');
  const diff = world.score.home - world.score.away;
  const rec = { diff, score: `${world.score.home}-${world.score.away}` };
  if (!world.best || diff > world.best.diff) {
    world.best = rec;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('tarkam-night-best', JSON.stringify(rec));
      }
    } catch { /* record is a nicety, never break the game */ }
  }
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam]++;
  world.phase = 'goal';
  world.goalT = GOAL_CELEBRATION;
  world.banner = 'GOOOL!';
  world.concedingTeam = otherTeam(scoringTeam);
  world.crowdEnergy = 1;
  world.events.push('cheer');
  const b = world.ball;
  b.vx = 0; b.vy = 0; b.vz = 0;
  b.carrier = null; b.passTarget = null; b.shotTeam = null;
  // Confetti burst from the goal that was just scored.
  const gx = scoringTeam === 'home' ? RIGHT_LINE : LEFT_LINE;
  const colors = ['#ffd23f', '#ff5964', '#ffffff', '#3fa7ff', '#7CFC66'];
  for (let i = 0; i < 90; i++) {
    world.particles.push({
      x: gx + rand(-30, 30), y: GOAL_Y + rand(-60, 60),
      vx: rand(-160, 160), vy: rand(-260, -40),
      life: rand(0.9, 1.8),
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
  clearDives(world);
}

// ---------------------------------------------------------------- actions

function setCarrier(world, p) {
  const b = world.ball;
  b.carrier = p;
  b.passTarget = null;
  b.shotTeam = null;
  b.lastTouch = p;
  clearDives(world);
  if (world.controlled && p.team === 'home') world.controlled = p;
}

export function doPass(world, passer, target = null) {
  const b = world.ball;
  if (b.carrier !== passer) return false;
  const mates = teamPlayers(world, passer.team).filter((m) => m !== passer);
  if (mates.length === 0) return false;
  let mate = target;
  if (!mate) {
    // Best mate by alignment with facing, forward progress, open space, distance.
    const fx = Math.cos(passer.facing);
    const fy = Math.sin(passer.facing);
    const dir = TEAMS[passer.team].attackDir;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - passer.x;
      const dy = m.y - passer.y;
      const d = Math.hypot(dx, dy) || 1;
      const align = (dx * fx + dy * fy) / d;
      const forward = (m.x - passer.x) * dir;
      let space = Infinity;
      for (const q of world.players) {
        if (q.team === passer.team) continue;
        space = Math.min(space, dist(m.x, m.y, q.x, q.y));
      }
      const score = align * 2 + forward / 300 + Math.min(space, 300) / 200 - d / 500;
      if (score > bestScore) { bestScore = score; mate = m; }
    }
  }
  if (!mate) return false;
  // Small lead so the receiver can run onto the ball.
  const lead = 0.3;
  const tx = mate.x + mate.vx * lead;
  const ty = mate.y + mate.vy * lead;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * PASS_SPEED;
  b.vy = (dy / d) * PASS_SPEED;
  b.vz = 0;
  b.carrier = null;
  b.passTarget = mate;
  b.shotTeam = null;
  b.lastTouch = passer;
  world.stats[passer.team].passes++;
  world.events.push('pass');
  return true;
}

export function doShoot(world, shooter, chargeFrac) {
  const b = world.ball;
  if (b.carrier !== shooter) return false;
  const team = shooter.team;
  const dir = TEAMS[team].attackDir;
  const goalX = attackGoalX(team);
  // Aim at the attacked goal line; the shooter's up/down steering at
  // release picks the corner (facingY * 44). Straight at the keeper = saved.
  const aimY = GOAL_Y + Math.sin(shooter.facing) * SHOT_AIM_HALF;
  const dx = goalX - b.x;
  const dy = aimY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = SHOT_BASE_SPEED + SHOT_CHARGE_SPEED * clamp(chargeFrac, 0, 1);
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = SHOT_VZ_BASE + SHOT_VZ_CHARGE * clamp(chargeFrac, 0, 1);
  b.carrier = null;
  b.passTarget = null;
  b.shotTeam = team;
  b.lastTouch = shooter;
  world.stats[team].shots++;
  world.events.push('kick-hard');
  // The defending keeper reads the shot and starts its dive.
  const keeper = keeperOf(world, otherTeam(team));
  if (keeper) {
    keeper.diveTarget = clamp(aimY + rand(-KEEPER_DIVE_ERROR, KEEPER_DIVE_ERROR),
      GOAL_Y - GOAL_HALF_W, GOAL_Y + GOAL_HALF_W);
    keeper.diveDelay = KEEPER_DIVE_DELAY;
  }
  return true;
}

export function doTackle(world, tackler) {
  if (tackler.tackleCd > 0 || tackler.tackleT > 0) return false;
  tackler.tackleCd = TACKLE_COOLDOWN;
  tackler.tackleT = TACKLE_ACTIVE;
  tackler.tackleDirX = Math.cos(tackler.facing);
  tackler.tackleDirY = Math.sin(tackler.facing);
  tackler.stamina = Math.max(0, tackler.stamina - TACKLE_STAMINA_COST);
  const b = world.ball;
  const carrier = b.carrier;
  if (!carrier || carrier.team === tackler.team) return true; // whiff: lunge anyway
  const d = dist(tackler.x, tackler.y, carrier.x, carrier.y);
  if (d > TACKLE_RANGE + TACKLE_GRACE) return true; // out of range: lunge past
  if (Math.random() >= TACKLE_WIN_CHANCE) return true; // gamble lost: lunge past
  // Won the ball: it pops loose in front of the tackler, the tackled
  // player is down briefly and cannot instantly re-trap it.
  const ang = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x);
  b.carrier = null;
  b.passTarget = null;
  b.shotTeam = null;
  b.vx = Math.cos(ang) * TACKLE_POP_SPEED;
  b.vy = Math.sin(ang) * TACKLE_POP_SPEED;
  b.vz = 0;
  b.lastTouch = tackler;
  carrier.noTrapT = NO_TRAP_TIME;
  world.stats[tackler.team].tackles++;
  world.events.push('kick');
  if (world.controlled && tackler.team === 'home') world.controlled = tackler;
  return true;
}

// ---------------------------------------------------------------- AI (10 Hz)

function aiThink(world, p) {
  const b = world.ball;
  const team = p.team;
  const foe = otherTeam(team);
  const goalX = attackGoalX(team);
  const keeper = keeperOf(world, team);

  // Dive orders override the keeper's normal order while a shot is in
  // flight — but only AFTER the frame-based reaction delay has run out.
  // The delay is decremented every frame in step(); until it hits zero
  // the keeper holds its line. Skipping the wait would let the keeper
  // cheat its reaction time and save everything.
  if (p.role === 'GK' && p.diveTarget !== null) {
    if (p.diveDelay > 0) {
      holdLine(world, p);
      return;
    }
    p.orderX = ownGoalX(team) + (team === 'home' ? KEEPER_LINE_IN : -KEEPER_LINE_IN);
    p.orderY = p.diveTarget;
    p.orderSprint = true;
    p.orderPress = false;
    return;
  }

  if (b.carrier === p) {
    // I have the ball.
    const dGoal = dist(p.x, p.y, goalX, GOAL_Y);
    const near = nearestFoe(world, p);
    if (dGoal <= SHOOT_RANGE && Math.abs(p.y - GOAL_Y) <= SHOOT_CENTRE_BAND) {
      // Shoot at the far corner from the keeper's side. doShoot aims at
      // goalY + sin(facing) * 44, so the facing's vertical component IS
      // the aim: face steeply up/down to place it in the corner (an aim
      // offset of 0.7-1.0 of the 44 px corner). Facing at the aim point
      // instead would put the shot almost straight at the keeper.
      const k = keeperOf(world, foe);
      const keeperSide = k ? Math.sign(k.y - GOAL_Y) || 1 : 1;
      const aimSign = -keeperSide;
      p.facing = aimSign * Math.asin(rand(0.7, 1.0));
      doShoot(world, p, rand(0.35, 0.55));
      return;
    }
    if (near.player && near.dist <= PASS_PRESSURE_DIST) {
      doPass(world, p);
      return;
    }
    // Dribble toward the attacked goal, converging toward centre height.
    p.orderX = goalX;
    p.orderY = GOAL_Y + (p.y - GOAL_Y) * 0.4;
    // Sprint-dribble with space ahead, or the presser always catches us.
    p.orderSprint = !near.player || near.dist > SPRINT_DRIBBLE_GAP;
    p.orderPress = false;
    return;
  }

  if (b.carrier && b.carrier.team === foe) {
    // Opponent has the ball: nearest outfielder presses, the rest hold
    // a shape pulled toward the ball; the keeper holds its line.
    if (p.role === 'GK') {
      holdLine(world, p);
      return;
    }
    const mates = teamPlayers(world, team).filter((m) => m.role !== 'GK');
    let presser = mates[0];
    let bd = Infinity;
    for (const m of mates) {
      const d = dist(m.x, m.y, b.carrier.x, b.carrier.y);
      if (d < bd) { bd = d; presser = m; }
    }
    if (p === presser) {
      p.orderX = b.carrier.x;
      p.orderY = b.carrier.y;
      // Sprint while closing: the spec's own rationale is that a
      // walking carrier is always caught before shooting range, so the
      // presser must stay faster than the carrier until tackle range.
      // (Sprinting only beyond 120 px would let a sprint-dribbling
      // carrier pull away forever and the ball would never be won back.)
      p.orderSprint = true;
      p.orderPress = true;
      if (bd <= TACKLE_RANGE + 8) doTackle(world, p);
    } else {
      p.orderX = p.homeX + (b.x - p.homeX) * 0.35;
      p.orderY = p.homeY + (b.y - p.homeY) * 0.35;
      p.orderSprint = false;
      p.orderPress = false;
    }
    return;
  }

  if (b.carrier && b.carrier.team === team) {
    // A mate has the ball: spread forward, drift toward the ball's height.
    if (p.role === 'GK') { holdLine(world, p); return; }
    const dir = TEAMS[team].attackDir;
    p.orderX = p.homeX + 90 * dir;
    p.orderY = p.homeY + (b.y - p.homeY) * 0.25;
    p.orderSprint = false;
    p.orderPress = false;
    return;
  }

  if (b.passTarget && b.passTarget.team === team) {
    // A pass is flying to a mate: the receiver chases the ball, the
    // rest spread; the opponents converge on the ball below.
    if (p === b.passTarget) {
      p.orderX = b.x + b.vx * 0.15;
      p.orderY = b.y + b.vy * 0.15;
      p.orderSprint = true;
      p.orderPress = false;
    } else if (p.role === 'GK') {
      holdLine(world, p);
    } else {
      const dir = TEAMS[team].attackDir;
      p.orderX = p.homeX + 90 * dir;
      p.orderY = p.homeY + (b.y - p.homeY) * 0.25;
      p.orderSprint = false;
      p.orderPress = false;
    }
    return;
  }

  // Loose ball: everyone converges except the keeper.
  if (p.role === 'GK') { holdLine(world, p); return; }
  p.orderX = b.x;
  p.orderY = b.y;
  p.orderSprint = dist(p.x, p.y, b.x, b.y) > 120;
  p.orderPress = false;
}

function holdLine(world, keeper) {
  const b = world.ball;
  const team = keeper.team;
  keeper.orderX = ownGoalX(team) + (team === 'home' ? KEEPER_LINE_IN : -KEEPER_LINE_IN);
  keeper.orderY = clamp(GOAL_Y + (b.y - GOAL_Y) * KEEPER_SHADE,
    GOAL_Y - GOAL_HALF_W + 8, GOAL_Y + GOAL_HALF_W - 8);
  keeper.orderSprint = false;
  keeper.orderPress = false;
}

// ---------------------------------------------------------------- step

// human: null (all AI) or {mx, my, sprint, pass, shootHeld, shootRelease,
// tackle, switch} — mx/my is the human move vector (-1..1 each).
export function step(world, dt, human = null) {
  // Crowd and confetti always animate.
  world.crowdEnergy = Math.max(0.15, world.crowdEnergy - dt * 0.03);
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { world.particles.splice(i, 1); continue; }
    pt.vy += 500 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }

  if (world.phase === 'title' || world.phase === 'end') return;

  if (world.phase === 'goal') {
    world.goalT -= dt;
    if (world.goalT <= 0) kickoff(world, world.concedingTeam || 'home');
    return;
  }

  // --- play ---
  world.clock -= dt;
  if (world.clock <= 0) {
    endMatch(world);
    return;
  }

  const b = world.ball;

  // Human input steers the controlled player; everyone else follows AI.
  const controlled = world.controlled;
  if (human && controlled && b.carrier === controlled) {
    if (human.shootHeld) controlled.charge = Math.min(MAX_CHARGE_TIME, controlled.charge + dt);
    if (human.shootRelease !== null && human.shootRelease !== undefined) {
      doShoot(world, controlled, human.shootRelease / MAX_CHARGE_TIME);
      controlled.charge = 0;
    }
  } else if (controlled) {
    controlled.charge = 0;
  }
  if (human && controlled) {
    if (human.pass) doPass(world, controlled);
    if (human.tackle) doTackle(world, controlled);
    if (human.switch) {
      let best = null;
      let bd = Infinity;
      for (const m of teamPlayers(world, 'home')) {
        if (m === controlled) continue;
        const d = dist(m.x, m.y, b.x, b.y);
        if (d < bd) { bd = d; best = m; }
      }
      if (best) world.controlled = best;
    }
  }

  // AI decisions at 10 Hz (not for the human-controlled player, and not
  // for a carrier the human is steering).
  for (const p of world.players) {
    p.aiT -= dt;
    if (p.aiT <= 0) {
      p.aiT = AI_THINK;
      if (!(human && p === controlled)) aiThink(world, p);
    }
  }

  // Keeper dive reaction delay ticks EVERY frame, not in the 10 Hz think.
  for (const p of world.players) {
    if (p.diveDelay > 0) p.diveDelay -= dt;
  }

  // --- move players ---
  for (const p of world.players) {
    if (p.noTrapT > 0) p.noTrapT -= dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;

    let tx = p.orderX;
    let ty = p.orderY;
    let sprint = p.orderSprint;
    let pressing = p.orderPress;

    if (human && p === controlled) {
      // Human steering overrides the AI order.
      const mx = human.mx || 0;
      const my = human.my || 0;
      if (mx !== 0 || my !== 0) {
        tx = p.x + mx * 100;
        ty = p.y + my * 100;
      } else {
        tx = p.x;
        ty = p.y;
      }
      sprint = !!human.sprint;
      pressing = false;
    }

    if (p.tackleT > 0) {
      // Tackle lunge: fixed direction, fixed speed.
      p.tackleT -= dt;
      p.vx = p.tackleDirX * TACKLE_LUNGE_SPEED;
      p.vy = p.tackleDirY * TACKLE_LUNGE_SPEED;
    } else {
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      let speed = 0;
      if (d > 4) {
        const wantSprint = sprint && !p.sprintLocked && p.stamina > 0;
        speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
        if (inMud(p.x, p.y)) speed *= MUD_PLAYER_SLOW;
        p.vx = (dx / d) * speed;
        p.vy = (dy / d) * speed;
        p.facing = Math.atan2(dy, dx);
      } else {
        p.vx = 0;
        p.vy = 0;
      }
      // Stamina: sprint drains, pressing drains, otherwise regen.
      if (d > 4 && sprint && !p.sprintLocked) {
        p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN_SPRINT * dt);
      } else if (pressing && d > 4) {
        p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN_PRESS * dt);
      } else {
        p.stamina = Math.min(100, p.stamina + (d > 4 ? STAMINA_REGEN_MOVE : STAMINA_REGEN_IDLE) * dt);
      }
      if (p.stamina <= STAMINA_SPRINT_LOCK) p.sprintLocked = true;
      if (p.stamina >= STAMINA_SPRINT_UNLOCK) p.sprintLocked = false;
    }

    p.x = clamp(p.x + p.vx * dt, LEFT_LINE + 8, RIGHT_LINE - 8);
    p.y = clamp(p.y + p.vy * dt, TOP_LINE + 8, BOTTOM_LINE - 8);
  }

  // --- move the ball ---
  if (b.carrier) {
    b.x = b.carrier.x + Math.cos(b.carrier.facing) * CARRY_AHEAD;
    b.y = b.carrier.y + Math.sin(b.carrier.facing) * CARRY_AHEAD;
    b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
  } else {
    const mud = inMud(b.x, b.y);
    const friction = mud ? FRICTION_MUD : FRICTION_GROUND;
    const decay = Math.exp(-friction * dt);
    b.vx *= decay;
    b.vy *= decay;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // Height: gravity pulls down, bounce on landing.
    if (b.z > 0 || b.vz !== 0) {
      b.vz -= GRAVITY * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        if (b.vz < -40) b.vz = -b.vz * BOUNCE;
        else b.vz = 0;
      }
    }
    // Walls: bounce off the edges, except inside the goal mouth below
    // the bar, where the ball may travel into the net (GOAL_DEPTH).
    const inMouth = Math.abs(b.y - GOAL_Y) < GOAL_HALF_W && b.z < GOAL_BAR_Z;
    if (b.x < LEFT_LINE) {
      if (inMouth && b.x > LEFT_LINE - GOAL_DEPTH) {
        // inside the net; the wall at the back of the net stops it
      } else {
        b.x = LEFT_LINE;
        b.vx = Math.abs(b.vx) * WALL_BOUNCE;
      }
    } else if (b.x > RIGHT_LINE) {
      if (inMouth && b.x < RIGHT_LINE + GOAL_DEPTH) {
        // inside the net
      } else {
        b.x = RIGHT_LINE;
        b.vx = -Math.abs(b.vx) * WALL_BOUNCE;
      }
    }
    // Back of the net.
    if (b.x < LEFT_LINE - GOAL_DEPTH) { b.x = LEFT_LINE - GOAL_DEPTH; b.vx = 0; }
    if (b.x > RIGHT_LINE + GOAL_DEPTH) { b.x = RIGHT_LINE + GOAL_DEPTH; b.vx = 0; }
    if (b.y < TOP_LINE) { b.y = TOP_LINE; b.vy = Math.abs(b.vy) * WALL_BOUNCE; }
    if (b.y > BOTTOM_LINE) { b.y = BOTTOM_LINE; b.vy = -Math.abs(b.vy) * WALL_BOUNCE; }

    // Goal test: beyond the line, inside the mouth, under the bar.
    if (b.x > RIGHT_LINE && Math.abs(b.y - GOAL_Y) < GOAL_HALF_W && b.z < GOAL_BAR_Z) {
      onGoal(world, 'home');
      return;
    }
    if (b.x < LEFT_LINE && Math.abs(b.y - GOAL_Y) < GOAL_HALF_W && b.z < GOAL_BAR_Z) {
      onGoal(world, 'away');
      return;
    }

    // Keeper parry: any FAST ball travelling at its goal, on the field
    // side of the keeper, within reach. Slow balls are trapped, not parried.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > PARRY_SPEED && b.z < PARRY_Z_MAX) {
      for (const team of ['home', 'away']) {
        const k = keeperOf(world, team);
        if (!k) continue;
        const towardsGoal = team === 'home' ? b.vx < 0 : b.vx > 0;
        const fieldSide = team === 'home' ? b.x > k.x : b.x < k.x;
        if (towardsGoal && fieldSide && dist(b.x, b.y, k.x, k.y) <= PARRY_RADIUS) {
          b.vx = -b.vx * 0.45 + (team === 'home' ? 120 : -120);
          b.vy = (Math.random() - 0.5) * 420;
          b.vz = 90;
          b.passTarget = null;
          b.shotTeam = null;
          world.crowdEnergy = Math.min(1, world.crowdEnergy + 0.35);
          world.events.push('kick');
          break;
        }
      }
    }

    // Traps: the intended receiver controls a firm pass at speed; anyone
    // else only traps a slow ball. A tackled player cannot re-trap yet.
    for (const p of world.players) {
      if (p.noTrapT > 0) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (b.passTarget === p) {
        if (d <= RECEIVER_RADIUS && speed < PASS_TRAP_SPEED) { setCarrier(world, p); break; }
      } else if (d <= TRAP_RADIUS && speed < TRAP_SPEED) {
        setCarrier(world, p);
        break;
      }
    }
  }
}
