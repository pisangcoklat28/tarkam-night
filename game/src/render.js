// render.js — all canvas drawing for TARKAM NIGHT, from primitives only.
// No image assets, no webfonts (no network). Draw order: dusk sky and
// floodlights, the stand with the crowd and painted banner, the pitch,
// the goals, the players, the ball, the scoreboard, the GOOOL! banner,
// the controls hint pill BELOW the pitch (never over the crowd banner),
// then the title / end overlays.
import {
  CANVAS_W, CANVAS_H, PITCH, GOAL_Y, GOAL_HALF_W, GOAL_DEPTH, TEAMS,
  MUD, CROWD_SIZE, BALL_R, PLAYER_R,
} from './config.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#1b1740');
  g.addColorStop(0.35, '#4a2b5e');
  g.addColorStop(0.6, '#8a4a5e');
  g.addColorStop(1, '#2a1a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Floodlight cones from the top corners.
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#fff8d0';
  for (const cx of [70, CANVAS_W - 70]) {
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx - 260, CANVAS_H);
    ctx.lineTo(cx + 260, CANVAS_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Floodlight heads.
  ctx.fillStyle = '#f5f0c8';
  for (const cx of [70, CANVAS_W - 70]) {
    rr(ctx, cx - 26, 2, 52, 10, 4);
    ctx.fill();
  }
  void time;
}

function drawStand(ctx, world, time) {
  // Stand band across the top, below the scoreboard zone.
  ctx.fillStyle = '#241d33';
  ctx.fillRect(0, 0, CANVAS_W, PITCH.y - 2);
  ctx.fillStyle = '#3a2f52';
  ctx.fillRect(0, PITCH.y - 4, CANVAS_W, 4);
  // Crowd: 96 figures in two rows, jumping with crowd energy.
  const rows = [46, 64];
  const perRow = CROWD_SIZE / rows.length;
  const palette = ['#e8e4d8', '#c94f4f', '#4f7ec9', '#e8b93f', '#7ec94f', '#c98ad0'];
  for (let r = 0; r < rows.length; r++) {
    for (let i = 0; i < perRow; i++) {
      const idx = r * perRow + i;
      const x = 24 + (i + 0.5) * ((CANVAS_W - 48) / perRow);
      const jump = world.crowdEnergy > 0.45
        ? Math.abs(Math.sin(time * 9 + idx * 0.35)) * 9 * world.crowdEnergy
        : 0;
      const y = rows[r] - jump;
      ctx.fillStyle = palette[idx % palette.length];
      // head
      ctx.beginPath();
      ctx.arc(x, y - 6, 3.4, 0, Math.PI * 2);
      ctx.fill();
      // body
      rr(ctx, x - 4, y - 3, 8, 9, 3);
      ctx.fill();
    }
  }
  // Painted home banner along the front of the stand.
  ctx.fillStyle = '#d92626';
  ctx.fillRect(0, 76, CANVAS_W, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  PS MELATI  •  TARKAM NIGHT  •  SEPAKBOLA ANTAR KAMPUNG  •  PS KENANGA  ★', CANVAS_W / 2, 82);
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8f3e' : '#2a7f37';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes, PITCH.h);
  }
  // Mud patches: darker ellipses where the ball dies and players slog.
  for (const m of MUD) {
    ctx.fillStyle = 'rgba(94, 72, 38, 0.55)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(60, 46, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.rx * 0.6, m.ry * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, GOAL_Y, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, GOAL_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, goal areas, spots, corner arcs (both ends).
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const s = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? gx : gx - 150, GOAL_Y - 170, 150, 340);
    ctx.strokeRect(side === 0 ? gx : gx - 70, GOAL_Y - 100, 70, 200);
    ctx.beginPath();
    ctx.arc(gx + s * 105, GOAL_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  // Nets behind the lines, posts on the lines.
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const nx0 = side === 0 ? lineX - GOAL_DEPTH : lineX;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(nx0, GOAL_Y - GOAL_HALF_W, GOAL_DEPTH, GOAL_HALF_W * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(nx0 + (i * GOAL_DEPTH) / 4, GOAL_Y - GOAL_HALF_W);
      ctx.lineTo(nx0 + (i * GOAL_DEPTH) / 4, GOAL_Y + GOAL_HALF_W);
      ctx.stroke();
    }
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(nx0, GOAL_Y - GOAL_HALF_W + (i * GOAL_HALF_W * 2) / 5);
      ctx.lineTo(nx0 + GOAL_DEPTH, GOAL_Y - GOAL_HALF_W + (i * GOAL_HALF_W * 2) / 5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, GOAL_Y - GOAL_HALF_W - 4);
    ctx.lineTo(lineX, GOAL_Y + GOAL_HALF_W + 4);
    ctx.stroke();
  }
}

function drawPlayers(ctx, world) {
  const controlled = world.controlled;
  for (const p of world.players) {
    const t = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled ring.
    if (p === controlled) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body (shirt) with trim ring.
    ctx.fillStyle = t.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R - 2, 0, Math.PI * 2);
    ctx.stroke();
    // Socks: two small dots at the feet, behind the facing direction.
    ctx.fillStyle = t.socks;
    const bx = Math.cos(p.facing + Math.PI);
    const by = Math.sin(p.facing + Math.PI);
    ctx.beginPath();
    ctx.arc(p.x + bx * 8 - by * 5, p.y + by * 8 + bx * 5, 3, 0, Math.PI * 2);
    ctx.arc(p.x + bx * 8 + by * 5, p.y + by * 8 - bx * 5, 3, 0, Math.PI * 2);
    ctx.fill();
    // Head, offset toward the facing direction.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.facing) * 4, p.y + Math.sin(p.facing) * 4 - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    // Stamina bar under the controlled player.
    if (p === controlled) {
      const w = 38;
      const frac = Math.max(0, p.stamina / 100);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      rr(ctx, p.x - w / 2, p.y + PLAYER_R + 7, w, 5, 2);
      ctx.fill();
      ctx.fillStyle = frac > 0.3 ? '#7CFC66' : '#ff5964';
      if (frac > 0) {
        rr(ctx, p.x - w / 2, p.y + PLAYER_R + 7, w * frac, 5, 2);
        ctx.fill();
      }
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Ground shadow at the ball's x/y; the ball itself lifts by its height.
  const shadowScale = Math.max(0.4, 1 - b.z / 120);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL_R * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x - 2, by - 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const text = `${TEAMS.home.short}  ${world.score.home} - ${world.score.away}  ${TEAMS.away.short}    ${fmtClock(world.clock)}`;
  ctx.font = `bold 24px ${FONT}`;
  const w = ctx.measureText(text).width + 96;
  const x = (CANVAS_W - w) / 2;
  ctx.fillStyle = 'rgba(10,10,26,0.85)';
  rr(ctx, x, 6, w, 34, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, 6, w, 34, 10);
  ctx.stroke();
  // Team colour dots.
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.beginPath();
  ctx.arc(x + 20, 23, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.beginPath();
  ctx.arc(x + w - 20, 23, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, 24);
}

function drawBanner(ctx, world) {
  if (world.banner !== 'GOOOL!') return;
  ctx.save();
  ctx.font = `bold 92px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#7a1010';
  ctx.strokeText('GOOOL!', CANVAS_W / 2, 330);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('GOOOL!', CANVAS_W / 2, 330);
  ctx.restore();
}

function drawConfetti(ctx, world) {
  for (const pt of world.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
  }
}

function drawHint(ctx) {
  const text = 'WASD / Arrows move   ·   Shift sprint   ·   X pass   ·   Hold C shoot   ·   Z tackle   ·   Q switch   ·   Click a teammate to pass   ·   Enter start';
  ctx.font = `15px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const x = (CANVAS_W - w) / 2;
  const y = 722;
  ctx.fillStyle = 'rgba(10,10,26,0.75)';
  rr(ctx, x, y, w, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#e8e4d8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, y + 15);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,8,24,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('TARKAM NIGHT', CANVAS_W / 2, 270);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('Sepakbola Antar Kampung', CANVAS_W / 2, 330);
  ctx.font = `24px ${FONT}`;
  ctx.fillStyle = '#e8e4d8';
  ctx.fillText('PS MELATI  vs  PS KENANGA   ·   5 v 5   ·   2 minutes', CANVAS_W / 2, 385);
  ctx.fillText('Pass to shape the move. Sprint on stamina. Shoot with a rising ball.', CANVAS_W / 2, 425);
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText('Press Enter to kick off', CANVAS_W / 2, 500);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(8,8,24,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  const h = world.score.home;
  const a = world.score.away;
  const result = h > a ? 'PS MELATI WIN!' : a > h ? 'PS KENANGA WIN!' : 'DRAW!';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('FULL TIME', CANVAS_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText(`${TEAMS.home.short}  ${h} - ${a}  ${TEAMS.away.short}`, CANVAS_W / 2, 290);
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(result, CANVAS_W / 2, 350);
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = '#e8e4d8';
  const s = world.stats;
  ctx.fillText(
    `Shots  ${s.home.shots} - ${s.away.shots}     Passes  ${s.home.passes} - ${s.away.passes}     Tackles  ${s.home.tackles} - ${s.away.tackles}`,
    CANVAS_W / 2, 410,
  );
  if (world.best) {
    ctx.fillText(`Best night: ${world.best.score}  (goal difference ${world.best.diff >= 0 ? '+' : ''}${world.best.diff})`, CANVAS_W / 2, 455);
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press Enter to play again', CANVAS_W / 2, 520);
}

export function render(ctx, world, time) {
  drawSky(ctx, time);
  drawStand(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  drawBanner(ctx, world);
  drawHint(ctx);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'end') drawEnd(ctx, world);
}
