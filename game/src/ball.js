// Ball physics: friction, passes, rising shots, finesse curl, goal/post detection.
import { PITCH, GOAL_MOUTH, BALL_R, TUNE } from './config.js';
import { clamp, dist } from './random.js';

export function createBall(x, y) {
  return { x, y, px: x, py: y, vx: 0, vy: 0, z: 0, vz: 0, curl: 0, carrier: null, lastTouch: null, spin: 0 };
}

export function kickBall(ball, tx, ty, speed, opts) {
  const d = Math.max(1, dist(ball.x, ball.y, tx, ty));
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.z = 0;
  ball.vz = (opts && opts.rise) || 0;
  ball.curl = (opts && opts.curl) || 0;
  ball.carrier = null;
}

export function updateBall(G, dt) {
  const ball = G.ball;
  // finesse curl bends the flight — harder on slick snow
  if (ball.curl !== 0) {
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 60) {
      const nx = -ball.vy / sp;
      const ny = ball.vx / sp;
      ball.vx += nx * ball.curl * TUNE.curlSnowMult * dt;
      ball.vy += ny * ball.curl * TUNE.curlSnowMult * dt;
      ball.curl *= Math.pow(0.55, dt);
    }
  }
  ball.px = ball.x;
  ball.py = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // snow: the ball slides far longer than on dry grass
  const fr = Math.pow(TUNE.ballFrictionSnow, dt);
  ball.vx *= fr;
  ball.vy *= fr;
  const spNow = Math.hypot(ball.vx, ball.vy);
  // skid trail: a fast ball on the ground carves a visible track in the snow
  if (spNow > 380 && ball.z === 0) {
    G.skid.push({ x1: ball.px, y1: ball.py, x2: ball.x, y2: ball.y, a: 0.55 });
    if (G.skid.length > 90) G.skid.shift();
  }
  if (spNow < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // rising shot arc (visual height + shadow)
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.spin += dt * 6;
}

export function ballGoalCheck(ball) {
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const half = GOAL_MOUTH / 2;
  if (ball.x < P.x - 4 && Math.abs(ball.y - cy) < half) return 'away'; // ball in left goal => away scores? no: left goal is HOME's goal, so AWAY scores
  if (ball.x > P.x + P.w + 4 && Math.abs(ball.y - cy) < half) return 'home';
  return null;
}

export function ballOutCheck(ball) {
  const P = PITCH;
  if (ball.x < P.x - 2) return 'goal-line-left';
  if (ball.x > P.x + P.w + 2) return 'goal-line-right';
  if (ball.y < P.y - 2) return 'touch-top';
  if (ball.y > P.y + P.h + 2) return 'touch-bottom';
  return null;
}

// xG model for a shot: distance + angle to goal centre.
export function shotXG(fromX, fromY, goalX) {
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const d = dist(fromX, fromY, goalX, cy);
  const ang = Math.abs(Math.atan2(fromY - cy, goalX - fromX));
  const base = clamp(1 - d / 620, 0.02, 0.9);
  const angF = clamp(1 - ang / 1.1, 0.25, 1);
  return +(base * angF).toFixed(2);
}

export function drawBall(ctx, ball) {
  const sh = ball.z;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_R + sh * 0.06, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - sh;
  const r = BALL_R + sh * 0.05;
  // ball
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = 1;
  ctx.stroke();
  // pentagon patches (rotating)
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.72, by + Math.sin(a) * r * 0.72, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // motion trail when fast
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ball.x, by);
    ctx.lineTo(ball.x - (ball.vx / sp) * 26, by - (ball.vy / sp) * 26);
    ctx.stroke();
  }
}
