// Players: movement, stamina, tackling, team AI, goalkeeper.
import { PITCH, GOAL_MOUTH, TUNE, FORM_HOME, FORM_AWAY, MENTALITIES } from './config.js';
import { clamp, dist, mulberry32 } from './random.js';

let uid = 0;

export function makeSquad(team, form) {
  const P = PITCH;
  const names = team.key === 'home'
    ? ['Kip', 'Moss', 'Fern', 'Ash', 'Bram', 'Cole', 'Rowan']
    : ['Slade', 'Furn', 'Cobb', 'Hale', 'Rook', 'Tarn', 'Vex'];
  const hairs = ['#241a12', '#0d0d0d', '#6b4a1f', '#3a2a1a', '#111111', '#4a2f16', '#222'];
  return form.map((f, i) => ({
    id: ++uid,
    team,
    role: f.role,
    num: f.num,
    name: names[i],
    hair: hairs[i % hairs.length],
    x: P.x + P.w * f.fx,
    y: P.y + P.h * f.fy,
    hx: P.x + P.w * f.fx, // home formation anchor
    hy: P.y + P.h * f.fy,
    vx: 0,
    vy: 0,
    dir: team.attackDir,
    stamina: 78 + ((i * 7) % 22),
    controlled: false,
    hasBall: false,
    tackleCd: 0,
    shootCd: 0,
    surgeBoost: 1, // set each frame by the match (1.18 while their team surges)
    slipT: 0, // >0 while sliding out of control on the snow
    slipVx: 0,
    slipVy: 0,
    slipCd: 0,
    slipCount: 0, // slips this player has taken (maker verification)
    trail: [], // snow trail left while slipping
  }));
}

export function formationAnchor(p, G) {
  const P = PITCH;
  const m = MENTALITIES[G.mentality];
  const push = m.push * P.w * p.team.attackDir;
  const ballPull = 0.16;
  let ax = p.hx + push;
  let ay = p.hy;
  // drift toward the ball a little when defending
  if (G.ball.carrier && G.ball.carrier.team !== p.team) {
    ax += (G.ball.x - ax) * ballPull * 0.5;
    ay += (G.ball.y - ay) * ballPull * 0.5;
  } else if (G.ball.carrier && G.ball.carrier.team === p.team) {
    // support run: push upfield of the carrier
    ax += p.team.attackDir * 40;
  }
  return { x: clamp(ax, P.x + 14, P.x + P.w - 14), y: clamp(ay, P.y + 16, P.y + P.h - 16) };
}

export function movePlayer(p, tx, ty, dt, sprint) {
  // slipping: no steering, the player just slides (handled in stepPlayer)
  if (p.slipT > 0) return;
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  // Snow slip: a sharp turn at full sprint can send the player sliding.
  // Old velocity vs the new direction: a hard reversal is the trigger.
  const oldSp = Math.hypot(p.vx, p.vy);
  if (sprint && p.stamina > 5 && oldSp > 150 && p.slipCd <= 0) {
    const nx = (tx - p.x) / d;
    const ny = (ty - p.y) / d;
    const dot = (p.vx / oldSp) * nx + (p.vy / oldSp) * ny;
    if (dot < TUNE.slipTurnDot && Math.random() < TUNE.slipChance) {
      p.slipT = TUNE.slipTime;
      p.slipVx = p.vx * 1.35;
      p.slipVy = p.vy * 1.35;
      p.slipCd = 2.2;
      p.slipCount++;
      p.trail = [{ x: p.x, y: p.y, a: 0.8 }];
      return;
    }
  }
  const sp = TUNE.playerSpeed * (sprint && p.stamina > 5 ? TUNE.sprintMult : 1) * (p.surgeBoost || 1);
  p.vx = ((tx - p.x) / d) * sp;
  p.vy = ((ty - p.y) / d) * sp;
  p.dir = p.vx >= 0 ? 1 : -1;
  if (sprint && p.stamina > 0) p.stamina = Math.max(0, p.stamina - TUNE.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + TUNE.staminaRegen * dt);
}

export function stepPlayer(p, dt) {
  // slip slide: keep sliding in the old direction, decaying, leaving a trail
  if (p.slipT > 0) {
    p.slipT -= dt;
    p.x += p.slipVx * dt;
    p.y += p.slipVy * dt;
    p.slipVx *= Math.pow(0.25, dt);
    p.slipVy *= Math.pow(0.25, dt);
    p.trail.push({ x: p.x, y: p.y, a: 0.8 });
    if (p.trail.length > 40) p.trail.shift();
    const P = PITCH;
    p.x = clamp(p.x, P.x - 10, P.x + P.w + 10);
    p.y = clamp(p.y, P.y - 8, P.y + P.h + 8);
    if (p.slipT <= 0) {
      p.slipVx = 0;
      p.slipVy = 0;
    }
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.slipCd = Math.max(0, p.slipCd - dt);
    return;
  }
  for (const t of p.trail) t.a -= dt * 0.18;
  while (p.trail.length && p.trail[0].a <= 0) p.trail.shift();
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const P = PITCH;
  p.x = clamp(p.x, P.x - 10, P.x + P.w + 10);
  p.y = clamp(p.y, P.y - 8, P.y + P.h + 8);
  p.vx *= Math.pow(0.2, dt);
  p.vy *= Math.pow(0.2, dt);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.shootCd = Math.max(0, p.shootCd - dt);
  p.slipCd = Math.max(0, p.slipCd - dt);
}

// --- AI ---
export function updateAI(G, dt) {
  const P = PITCH;
  const ball = G.ball;
  for (const p of G.players) {
    if (p.controlled) continue;
    if (p.role === 'GK') {
      updateGK(G, p, dt);
      // after a save the keeper distributes — never holds the ball in the box
      if (G.ball.carrier === p) {
        p.holdT = (p.holdT || 0) + dt;
        if (p.holdT > 0.9) {
          G.aiPass = { passer: p };
          p.holdT = 0;
        }
      } else {
        p.holdT = 0;
      }
      continue;
    }
    const carrier = ball.carrier;
    if (carrier && carrier.team === p.team) {
      // teammate of carrier: support run to open space
      const a = formationAnchor(p, G);
      movePlayer(p, a.x, a.y, dt, false);
    } else if (carrier && carrier.team !== p.team) {
      // defend: nearest two press, rest hold shape
      const d = dist(p.x, p.y, ball.x, ball.y);
      const pressers = G.players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
        .slice(0, 2);
      const m = MENTALITIES[G.mentality];
      const nPress = p.team.key === 'away' ? 2 : Math.max(1, Math.round(2 * m.press));
      const shouldPress = pressers.slice(0, nPress).includes(p);
      if (shouldPress) {
        movePlayer(p, ball.x, ball.y, dt, d > 120);
      } else {
        const a = formationAnchor(p, G);
        movePlayer(p, a.x, a.y, dt, false);
      }
    } else {
      // loose ball: nearest chases
      const chasers = G.players
        .filter((q) => q.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      if (chasers[0] === p) movePlayer(p, ball.x, ball.y, dt, true);
      else {
        const a = formationAnchor(p, G);
        movePlayer(p, a.x, a.y, dt, false);
      }
    }
    // AI carrier decisions
    if (carrier === p) aiCarrier(G, p, dt);
  }
}

function updateGK(G, p, dt) {
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const goalX = p.team.key === 'home' ? P.x + 6 : P.x + P.w - 6;
  // position on the angle between ball and goal centre; track the ball
  // harder and step off the line when it comes close
  const t = clamp((G.ball.x - goalX) / (P.w || 1), 0, 1);
  const out = dist(G.ball.x, G.ball.y, goalX, cy) < 220 ? 34 : 14;
  const tx = goalX + (p.team.key === 'home' ? out : -out);
  const ty = cy + (G.ball.y - cy) * 0.55;
  movePlayer(p, tx, ty, dt, false);
  // dive at a fast incoming shot
  const sp = Math.hypot(G.ball.vx, G.ball.vy);
  const toGoal = p.team.key === 'home' ? G.ball.vx < -260 : G.ball.vx > 260;
  if (sp > 420 && toGoal && Math.abs(G.ball.y - cy) < 120 && dist(p.x, p.y, G.ball.x, G.ball.y) < 340) {
    const dy = G.ball.y - p.y;
    p.vy = clamp(dy * 6, -TUNE.gkDiveSpeed, TUNE.gkDiveSpeed);
    p.vx = (p.team.key === 'home' ? 1 : -1) * 120;
  }
}

function aiCarrier(G, p, dt) {
  const P = PITCH;
  const goalX = p.team.key === 'home' ? P.x + P.w : P.x;
  const cy = P.y + P.h / 2;
  const dGoal = dist(p.x, p.y, goalX, cy);
  const press = nearestOpponent(G, p);
  const pressed = press && dist(p.x, p.y, press.x, press.y) < 46;
  // shoot when in range and roughly in front; shoot early from close range
  // instead of dribbling the ball over the line
  const ang = Math.abs(Math.atan2(p.y - cy, goalX - p.x));
  const closeShot = dGoal < 150 && ang < 0.95;
  if ((dGoal < TUNE.aiShootRange && ang < TUNE.aiShootAngle && p.shootCd <= 0) || (closeShot && p.shootCd <= 0)) {
    G.aiShoot = { shooter: p, power: 0.55 + Math.random() * 0.3, finesse: Math.random() < 0.3 };
    p.shootCd = 2.8;
    return;
  }
  // pass when pressed
  if (pressed && Math.random() < dt * 2.2) {
    G.aiPass = { passer: p };
    return;
  }
  // dribble toward goal with a little weave — never walk the ball over the line
  const weave = Math.sin(G.time * 2.2 + p.id) * 46;
  const tx = clamp(p.x + p.team.attackDir * 120, P.x + 50, P.x + P.w - 50);
  const ty = clamp(cy + (p.y - cy) * 0.55 + weave * 0.3, P.y + 20, P.y + P.h - 20);
  movePlayer(p, tx, ty, dt, dGoal > 200);
}

export function nearestOpponent(G, p) {
  let best = null;
  let bd = 1e9;
  for (const q of G.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
}

// Tackle: defender within range of the carrier steals with a chance.
export function tryTackle(G, def, dt) {
  const ball = G.ball;
  if (!ball.carrier || ball.carrier.team === def.team) return false;
  if (def.tackleCd > 0) return false;
  if (dist(def.x, def.y, ball.x, ball.y) > TUNE.tackleRange + 6) return false;
  def.tackleCd = 0.9;
  const chance = 0.34 + (def.role === 'DF' ? 0.1 : 0);
  if (Math.random() < chance) {
    ball.carrier.hasBall = false;
    ball.carrier = def;
    def.hasBall = true;
    ball.lastTouch = def;
    G.passChain = 0; // turnover ends the passing move
    G.passChainTeam = null;
    G.stats[def.team.key].tackles = (G.stats[def.team.key].tackles || 0) + 1;
    // a won tackle feeds the Aurora Surge meter
    if (G.surge && !G.surge.activeTeam) {
      G.surge[def.team.key] = Math.min(100, (G.surge[def.team.key] || 0) + TUNE.surgeChargeTackle);
    }
    return true;
  }
  return false;
}
