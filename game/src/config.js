// config.js — every tuned number for TARKAM NIGHT in one place.
// Canvas and pitch geometry, movement, ball physics, stamina, mud,
// teams and formations, AI cadence. Nothing else in the game hard-codes
// one of these values.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Pitch rectangle (top-left x/y, size). Goals sit on the left/right lines.
export const PITCH = { x: 90, y: 90, w: 1100, h: 620 };
export const GOAL_Y = 400; // centre height of the pitch / goal mouth
export const GOAL_HALF_W = 48; // goal mouth half-width
export const GOAL_DEPTH = 26; // how far the net extends past the line
export const GOAL_BAR_Z = 60; // a ball above this height flies over the bar

export const MATCH_SECONDS = 120;

// Players
export const PLAYER_R = 15;
export const WALK_SPEED = 225; // px/s
export const SPRINT_SPEED = 305; // px/s
export const STAMINA_DRAIN_SPRINT = 34; // per second
export const STAMINA_DRAIN_PRESS = 16; // per second while pressing (AI chase)
export const STAMINA_REGEN_IDLE = 16; // per second
export const STAMINA_REGEN_MOVE = 9; // per second while moving
export const STAMINA_SPRINT_LOCK = 15; // sprint locks below this
export const STAMINA_SPRINT_UNLOCK = 30; // sprint re-enables at this
export const TACKLE_LUNGE_SPEED = 330; // px/s
export const TACKLE_ACTIVE = 0.18; // seconds the lunge lasts
export const TACKLE_COOLDOWN = 1.4; // seconds
export const TACKLE_RANGE = 34; // px, plus 14 px grace on connect
export const TACKLE_GRACE = 14;
export const TACKLE_WIN_CHANCE = 0.6; // a tackle is a gamble, not a guarantee
export const TACKLE_STAMINA_COST = 8;
export const TACKLE_POP_SPEED = 190; // px/s the ball pops loose at
export const NO_TRAP_TIME = 0.4; // tackled player cannot re-trap for this long

// Ball
export const BALL_R = 9;
export const GRAVITY = 700; // px/s^2; full-charge shot peaks ~35 px (spec 4.6)
export const FRICTION_GROUND = 0.45; // per second, exponential decay
export const FRICTION_MUD = 2.4; // per second inside a mud patch
export const BOUNCE = 0.55; // vertical bounce factor on landing
export const WALL_BOUNCE = 0.6; // horizontal bounce factor off the walls
export const PASS_SPEED = 560; // px/s
export const PASS_TRAP_SPEED = 700; // intended receiver controls below this
export const TRAP_SPEED = 430; // anyone traps a ball slower than this
export const TRAP_RADIUS = 20; // px
export const RECEIVER_RADIUS = 22; // px, intended receiver's trap radius
export const SHOT_BASE_SPEED = 640; // px/s
export const SHOT_CHARGE_SPEED = 400; // px/s added at full charge
export const MAX_CHARGE_TIME = 0.55; // seconds of holding C
export const SHOT_VZ_BASE = 100; // vertical velocity at zero charge
export const SHOT_VZ_CHARGE = 120; // added vertical velocity at full charge
export const SHOT_AIM_HALF = 44; // shots aim at goalY +/- this at most
export const CARRY_AHEAD = 16; // carried ball sits this far ahead of carrier
export const PARRY_SPEED = 400; // keeper parries a ball faster than this
export const PARRY_RADIUS = 20; // px
export const PARRY_Z_MAX = 60;

// Mud patches: ellipses (x, y, rx, ry). Ball friction x5, players x0.72.
export const MUD = [
  { x: 430, y: 300, rx: 95, ry: 42 },
  { x: 820, y: 520, rx: 110, ry: 46 },
  { x: 640, y: 395, rx: 70, ry: 34 },
];
export const MUD_BALL_FRICTION = 2.4; // same as FRICTION_MUD
export const MUD_PLAYER_SLOW = 0.72;

// Teams. Home attacks right (+1), away attacks left (-1).
export const TEAMS = {
  home: {
    name: 'PS MELATI',
    short: 'MEL',
    shirt: '#d92626',
    trim: '#ffffff',
    socks: '#7a1010',
    attackDir: 1,
  },
  away: {
    name: 'PS KENANGA',
    short: 'KEN',
    shirt: '#2456d8',
    trim: '#ffffff',
    socks: '#122a66',
    attackDir: -1,
  },
};

// Formation spots as fractions of the pitch from the team's own goal.
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.24, fy: 0.24 },
  { role: 'DF', fx: 0.24, fy: 0.76 },
  { role: 'MF', fx: 0.46, fy: 0.5 },
  { role: 'FW', fx: 0.62, fy: 0.5 },
];

// AI
export const AI_THINK = 0.1; // seconds between decisions
export const PRESS_RANGE = 250; // px, presser engages inside this
export const SHOOT_RANGE = 350; // px from the attacked goal
export const SHOOT_CENTRE_BAND = 130; // px from centre height to shoot
export const PASS_PRESSURE_DIST = 70; // px, carrier passes when a foe is this close
export const SPRINT_DRIBBLE_GAP = 60; // px, sprint-dribble while foe farther than this

// Keeper
export const KEEPER_LINE_IN = 26; // px inside its own goal line
export const KEEPER_SHADE = 0.7; // tracks the ball's height by this factor
export const KEEPER_DIVE_DELAY = 0.28; // seconds reaction delay (frame-based)
export const KEEPER_DIVE_ERROR = 30; // px random error on the dive target
export const KEEPER_DIVE_SPEED = 305; // px/s

// Match flow
export const GOAL_CELEBRATION = 2.6; // seconds of "GOOOL!" before kick-off
export const CROWD_SIZE = 96;
