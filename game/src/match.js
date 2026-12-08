// Match flow: phases, clock, kickoff/restarts, goals, stats, key moments,
// live ticker, WIN% model.
import { PITCH, GOAL_MOUTH, MATCH_LEN, HALF_LEN, HOME, AWAY, FORM_HOME, FORM_AWAY, TUNE } from './config.js';
import { clamp, dist, matchMinute } from './random.js';
import { createBall, kickBall, ballGoalCheck, ballOutCheck, shotXG } from './ball.js';
import { makeSquad, formationAnchor, tryTackle, nearestOpponent } from './players.js';

export function createGame() {
  const G = {
    time: 0, // elapsed seconds
    clock: MATCH_LEN,
    phase: 'title',
    phaseT: 0,
    score: { home: 0, away: 0 },
    players: [],
    ball: createBall(0, 0),
    controlled: null,
    mentality: 1, // BAL
    weather: 'snow', // 'snow' | 'clear' — live play is always snow; screenshot scenes may clear it
    subs: 3,
    stats: {
      home: { poss: 0, shots: 0, onTarget: 0, passes: 0, passesOk: 0, xg: 0, tackles: 0 },
      away: { poss: 0, shots: 0, onTarget: 0, passes: 0, passesOk: 0, xg: 0, tackles: 0 },
    },
    moments: [],
    ticker: [],
    tickerT: 0,
    shotPower: 0,
    charging: false,
    finesse: false,
    offsideX: null,
    lastGoal: null,
    aiPass: null,
    aiShoot: null,
    goalScorer: null,
    result: null,
    rngSeed: 1,
    passChain: 0, // consecutive completed passes by one team
    passChainTeam: null,
    lastPass: null, // { fx, fy, tx, ty, t, team } — drawn as the pass arc
    // Aurora Surge: 0..100 per team, charged by passes + tackles + goals.
    // activeTeam set while a surge runs (10 s), activeT counts it down.
    surge: { home: 0, away: 0, activeTeam: null, activeT: 0, activations: 0 },
    skid: [], // ball skid marks on the snow: { x1, y1, x2, y2, a }
    shootout: null, // set while a penalty shootout runs
  };
  resetPositions(G, 'home');
  return G;
}

export function resetPositions(G, kickoffTeam) {
  const P = PITCH;
  G.players = [
    ...makeSquad(HOME, FORM_HOME),
    ...makeSquad(AWAY, FORM_AWAY),
  ];
  const cy = P.y + P.h / 2;
  G.ball = createBall(P.x + P.w / 2, cy);
  // kickoff: FW of kickoff team takes the ball
  const fw = G.players.find((p) => p.team.key === kickoffTeam && p.role === 'FW');
  fw.x = P.x + P.w / 2 - (kickoffTeam === 'home' ? 26 : -26);
  fw.y = cy;
  G.ball.x = fw.x + (kickoffTeam === 'home' ? 14 : -14);
  G.ball.y = cy;
  G.ball.carrier = fw;
  fw.hasBall = true;
  G.ball.lastTouch = fw;
  G.passChain = 0;
  G.passChainTeam = null;
  G.lastPass = null;
  setControlled(G, nearestHomeToBall(G));
}

export function setControlled(G, p) {
  for (const q of G.players) q.controlled = false;
  if (p) p.controlled = true;
  G.controlled = p || null;
}

export function nearestHomeToBall(G) {
  let best = null;
  let bd = 1e9;
  for (const p of G.players) {
    if (p.team.key !== 'home' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, G.ball.x, G.ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

export function addMoment(G, kind, text, min) {
  G.moments.unshift({ min: min != null ? min : matchMinute(G.time), kind, text });
  if (G.moments.length > 5) G.moments.length = 5;
}

export function addTicker(G, text) {
  G.ticker.push(text);
  if (G.ticker.length > 6) G.ticker.shift();
  G.tickerT = 0;
}

export function winPct(G) {
  const gd = G.score.home - G.score.away;
  const xgd = G.stats.home.xg - G.stats.away.xg;
  const tLeft = clamp(G.clock / MATCH_LEN, 0, 1);
  let home = 50 + gd * 22 + xgd * 14;
  home += (1 - tLeft) * (gd >= 0 ? 6 : -6);
  home = clamp(home, 3, 97);
  const draw = clamp(14 - Math.abs(gd) * 6 - (1 - tLeft) * 6, 2, 22);
  return { home: Math.round(home), draw: Math.round(draw), away: Math.round(100 - home - draw) };
}

export function doPass(G, passer) {
  const P = PITCH;
  // best teammate: ahead in attack direction, open
  let best = null;
  let bs = -1e9;
  for (const q of G.players) {
    if (q.team !== passer.team || q === passer) continue;
    const ahead = (q.x - passer.x) * passer.team.attackDir;
    const d = dist(passer.x, passer.y, q.x, q.y);
    if (d < 26) continue;
    const opp = nearestOpponent(G, q);
    const oppD = opp ? dist(q.x, q.y, opp.x, opp.y) : 999;
    const s = ahead * 0.9 - d * 0.45 + Math.min(oppD, 120) * 0.5;
    if (s > bs) {
      bs = s;
      best = q;
    }
  }
  if (!best) return false;
  const st = G.stats[passer.team.key];
  st.passes++;
  const lead = 14;
  const tx = best.x + best.vx * 0.12 + passer.team.attackDir * lead;
  const ty = best.y + best.vy * 0.12;
  kickBall(G.ball, tx, ty, TUNE.passSpeed, {});
  G.ball.lastTouch = passer;
  passer.hasBall = false;
  G.ball.carrier = null;
  // remember the pass for the arc overlay + the N-pass pill
  G.lastPass = { fx: passer.x, fy: passer.y, tx, ty, t: G.time, team: passer.team.key };
  // auto-switch control to the receiver when it is our pass
  if (passer.team.key === 'home') setControlled(G, best);
  // mark completion when the receiver collects it
  G.pendingPass = { receiver: best, team: passer.team.key };
  return true;
}

export function doShoot(G, shooter, power, finesse) {
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const goalX = shooter.team.key === 'home' ? P.x + P.w : P.x;
  const aimY = cy + (Math.random() - 0.5) * GOAL_MOUTH * 1.35;
  // Aurora Surge: shots fly harder and curl more while the team surges
  const surging = G.surge && G.surge.activeTeam === shooter.team.key;
  const speed = (TUNE.shotBase + power * (TUNE.shotMax - TUNE.shotBase)) * (surging ? TUNE.surgeShotMult : 1);
  const xg = shotXG(shooter.x, shooter.y, goalX);
  const st = G.stats[shooter.team.key];
  st.shots++;
  st.xg = +(st.xg + xg).toFixed(2);
  const onTarget = Math.abs(aimY - cy) < GOAL_MOUTH / 2 - 4;
  if (onTarget) st.onTarget++;
  kickBall(G.ball, goalX, aimY, speed, {
    rise: 120 + power * 260,
    curl: finesse ? (shooter.team.attackDir * (Math.random() < 0.5 ? -1 : 1)) * 260 * (surging ? 1.4 : 1) : 0,
  });
  G.ball.lastTouch = shooter;
  shooter.hasBall = false;
  G.ball.carrier = null;
  G.shotInfo = { shooter, xg, onTarget, finesse, power };
  return { xg, onTarget };
}

export function checkPickups(G) {
  const ball = G.ball;
  if (ball.carrier) return;
  const sp = Math.hypot(ball.vx, ball.vy);
  for (const p of G.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    // goalkeeper save: catches a fast ball on target, incl. balls that
    // tunnel past in one coarse step (segment distance to the ball's path)
    if (p.role === 'GK' && d < 22 && sp < 650) {
      collectBall(G, p);
      if (G.shotInfo && G.shotInfo.onTarget && G.shotInfo.shooter.team !== p.team) {
        addMoment(G, 'SAVE', `${matchMinute(G.time)}' Big save!`);
        addTicker(G, 'BIG SAVE! The keeper gets a strong hand to it.');
        G.shotInfo = null;
      }
      return;
    }
    if (p.role === 'GK' && sp >= 240) {
      const segD = segDist(p.x, p.y, ball.px ?? ball.x, ball.py ?? ball.y, ball.x, ball.y);
      if (segD < 34 && sp < 800) {
        collectBall(G, p);
        if (G.shotInfo && G.shotInfo.onTarget && G.shotInfo.shooter.team !== p.team) {
          addMoment(G, 'SAVE', `${matchMinute(G.time)}' Big save!`);
          addTicker(G, 'BIG SAVE! The keeper gets a strong hand to it.');
          G.shotInfo = null;
        }
        return;
      }
    }
    // intended receiver traps a pass
    if (G.pendingPass && G.pendingPass.receiver === p && d < 26 && sp < 460) {
      collectBall(G, p);
      return;
    }
    // loose ball: only a slow ball can be collected
    if (sp > 240) continue;
    if (d < 17) {
      collectBall(G, p);
      return;
    }
  }
}

function collectBall(G, p) {
  const ball = G.ball;
  ball.carrier = p;
  p.hasBall = true;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  if (G.pendingPass && G.pendingPass.receiver === p) {
    G.stats[G.pendingPass.team].passesOk++;
    G.passChain = G.passChainTeam === p.team.key ? (G.passChain || 0) + 1 : 1;
    G.passChainTeam = p.team.key;
    G.pendingPass = null;
    // a completed pass feeds the Aurora Surge meter
    if (G.surge && !G.surge.activeTeam) {
      G.surge[p.team.key] = Math.min(100, (G.surge[p.team.key] || 0) + TUNE.surgeChargePass);
    }
  } else if (p.team.key !== G.passChainTeam) {
    // turnover: the other team has it, the passing move is over
    G.passChain = 0;
    G.passChainTeam = null;
  }
  if (p.team.key === 'home' && !G.demo) setControlled(G, p);
}

// distance from point (px,py) to segment (x1,y1)-(x2,y2)
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}

export function updateMatch(G, dt, input) {
  G.time += dt;
  if (G.phase === 'title') {
    G.phaseT += dt;
    if (G.phaseT > 1.6) {
      G.phase = 'play';
      G.phaseT = 0;
      addTicker(G, 'We are under way in the Derby Night final — snow falling under the aurora at Fernvale Park.');
    }
    return;
  }
  if (G.phase === 'goal') {
    G.phaseT += dt;
    if (G.phaseT > 2.6) {
      resetPositions(G, G.lastGoal === 'home' ? 'away' : 'home');
      G.phase = 'play';
      G.phaseT = 0;
    }
    return;
  }
  if (G.phase === 'shootout') {
    updateShootout(G, dt, input);
    return;
  }
  if (G.phase === 'fulltime') return;
  if (G.phase !== 'play') return;

  // clock
  G.clock -= dt;
  if (G.clock <= 0) {
    G.clock = 0;
    if (G.score.home === G.score.away) {
      // dead level — the derby is decided by a penalty shootout
      startShootout(G);
      return;
    }
    G.phase = 'fulltime';
    G.phaseT = 0;
    const w = G.score.home > G.score.away ? 'Northfern Rovers win the Derby Night Cup!' :
      G.score.away > G.score.home ? 'Kiln City win the Derby Night Cup!' : 'All square — the derby ends level!';
    G.result = w;
    addTicker(G, w);
    return;
  }

  // Aurora Surge: drain the timer, push the speed boost onto every player
  if (G.surge.activeTeam) {
    G.surge.activeT -= dt;
    if (G.surge.activeT <= 0) {
      const t = G.surge.activeTeam;
      G.surge.activeTeam = null;
      G.surge.activeT = 0;
      addTicker(G, `Aurora Surge fades — ${t === 'home' ? 'Northfern' : 'Kiln City'} back to normal pace.`);
    }
  }
  for (const p of G.players) {
    p.surgeBoost = G.surge.activeTeam === p.team.key ? TUNE.surgeSpeedMult : 1;
  }
  // skid marks fade slowly off the snow
  for (const m of G.skid) m.a -= dt * 0.12;
  while (G.skid.length && G.skid[0].a <= 0) G.skid.shift();

  // human surge activation (Q) — only when the meter is full
  if (input.surgePressed && !G.demo) activateSurge(G, 'home');
  // AI surge: the away side fires it when full and attacking; in demo the
  // home side does the same so the playthrough shows it
  if (!G.surge.activeTeam && G.surge.away >= 100 && G.ball.carrier && G.ball.carrier.team.key === 'away') {
    if (Math.random() < dt * 0.7) activateSurge(G, 'away');
  }
  if (G.demo && !G.surge.activeTeam && G.surge.home >= 100 && G.ball.carrier && G.ball.carrier.team.key === 'home') {
    if (Math.random() < dt * 0.7) activateSurge(G, 'home');
  }

  // possession
  if (G.ball.carrier) {
    G.stats[G.ball.carrier.team.key].poss += dt;
  }

  // AI intents
  if (G.aiPass) {
    doPass(G, G.aiPass.passer);
    G.aiPass = null;
  }
  if (G.aiShoot) {
    doShoot(G, G.aiShoot.shooter, G.aiShoot.power, G.aiShoot.finesse);
    G.aiShoot = null;
  }

  // human input: pass / shoot / tackle / switch / mentality / sub
  const c = G.controlled;
  if (input.passPressed && c && c.hasBall) {
    doPass(G, c);
  }
  if (input.shootReleased && c && c.hasBall) {
    doShoot(G, c, G.shotPower, G.finesse);
    G.shotPower = 0;
    G.charging = false;
  }
  if (input.switchPressed) {
    setControlled(G, nearestHomeToBall(G));
  }
  if (input.mentality != null) {
    G.mentality = input.mentality;
  }
  if (input.subPressed && G.subs > 0) {
    doSub(G);
  }

  // charging shot
  if (c && c.hasBall && input.shootHeld) {
    G.charging = true;
    G.shotPower = Math.min(1, G.shotPower + dt * 1.1);
    G.finesse = !!input.finesseHeld;
  } else if (!input.shootHeld) {
    G.shotPower = Math.max(0, G.shotPower - dt * 2);
    if (G.shotPower === 0) G.charging = false;
  }

  // tackling: nearest home defender auto-tackles when close
  for (const p of G.players) {
    if (p.team.key === 'home' && !p.controlled) tryTackle(G, p, dt);
    if (p.team.key === 'away') tryTackle(G, p, dt);
  }
  // controlled player tackle on key
  if (input.tackleHeld && c && !c.hasBall) tryTackle(G, c, dt);

  // goal?
  const goal = ballGoalCheck(G.ball);
  if (goal) {
    const scorer = goal === 'home' ? 'home' : 'away';
    G.score[scorer]++;
    G.lastGoal = scorer;
    const sc = G.ball.lastTouch;
    G.goalScorer = sc ? sc.name : (scorer === 'home' ? 'Rowan' : 'Vex');
    addMoment(G, 'GOAL', `${matchMinute(G.time)}' GOAL ${scorer === 'home' ? 'NF' : 'KC'} ${G.score.home}–${G.score.away} — ${G.goalScorer}`);
    addTicker(G, `GOAL! ${G.goalScorer} scores — ${scorer === 'home' ? 'Northfern' : 'Kiln City'} ${G.score.home}–${G.score.away}. The crowd erupts!`);
    // a goal feeds the scorer's Surge meter
    if (G.surge && !G.surge.activeTeam) {
      G.surge[scorer] = Math.min(100, (G.surge[scorer] || 0) + TUNE.surgeChargeGoal);
    }
    G.phase = 'goal';
    G.phaseT = 0;
    return;
  }
  // post hit?
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const half = GOAL_MOUTH / 2;
  if ((Math.abs(G.ball.x - P.x) < 8 || Math.abs(G.ball.x - (P.x + P.w)) < 8) &&
      Math.abs(Math.abs(G.ball.y - cy) - half) < 7 && Math.hypot(G.ball.vx, G.ball.vy) > 300) {
    G.ball.vx *= -0.55;
    addMoment(G, 'POST', `${matchMinute(G.time)}' Off the woodwork!`);
    addTicker(G, 'OFF THE POST! Inches away — the woodwork rattles.');
  }
  // out of play -> restart
  const out = ballOutCheck(G.ball);
  if (out) {
    const team = out.startsWith('goal-line')
      ? (out === 'goal-line-left' ? 'away' : 'home')
      : (G.ball.lastTouch ? G.ball.lastTouch.team.key : 'home');
    const atk = team === 'home' ? 'Northfern' : 'Kiln City';
    if (out.startsWith('goal-line')) addTicker(G, `Goal kick — ${atk} restart play.`);
    else addTicker(G, `Throw-in — ${atk} keep it moving.`);
    resetPositions(G, team === 'home' ? 'home' : 'away');
    // keep the ball with the restart team near the touchline
    const fw = G.players.find((p) => p.team.key === team && p.role === 'FW');
    G.ball.x = clamp(G.ball.x, P.x + 60, P.x + P.w - 60);
    G.ball.y = clamp(G.ball.y, P.y + 60, P.y + P.h - 60);
    G.ball.carrier = fw;
    fw.hasBall = true;
    fw.x = G.ball.x - 14;
    fw.y = G.ball.y;
    return;
  }

  // offside line: second-last away defender x when we attack
  const defs = G.players.filter((p) => p.team.key === 'away').map((p) => p.x).sort((a, b) => a - b);
  G.offsideX = defs.length > 1 ? defs[1] : null;

  checkPickups(G);

  // ticker flavour
  G.tickerT += dt;
  if (G.tickerT > 9) {
    G.tickerT = 0;
    const lines = [
      `Possession ${possPct(G, 'home')}%–${possPct(G, 'away')}% — Northfern stroking it about in the snow.`,
      `Shots ${G.stats.home.shots}–${G.stats.away.shots}, xG ${G.stats.home.xg.toFixed(2)}–${G.stats.away.xg.toFixed(2)}.`,
      'The away end is bouncing. What a derby atmosphere tonight.',
      'Snow falling under the aurora at Fernvale Park, the ball skids off the white turf.',
    ];
    addTicker(G, lines[Math.floor(Math.random() * lines.length)]);
  }
}

export function possPct(G, team) {
  const h = G.stats.home.poss;
  const a = G.stats.away.poss;
  const tot = h + a;
  if (tot < 1) return team === 'home' ? 50 : 50;
  return team === 'home' ? Math.round((h / tot) * 100) : Math.round((a / tot) * 100);
}

// Momentum: who has the run of play right now (0..100, 50 = even).
// Driven by possession share, xG gap and the scoreline.
export function momentumPct(G) {
  const mom = 50
    + (possPct(G, 'home') - 50) * 0.7
    + (G.stats.home.xg - G.stats.away.xg) * 10
    + (G.score.home - G.score.away) * 6;
  return clamp(Math.round(mom), 5, 95);
}

function doSub(G) {
  // swap the most tired outfield home player for a fresh sub
  const tired = G.players
    .filter((p) => p.team.key === 'home' && p.role !== 'GK')
    .sort((a, b) => a.stamina - b.stamina)[0];
  if (!tired) return;
  tired.stamina = 96;
  G.subs--;
  addTicker(G, `Substitution — ${tired.name} gets fresh legs (subs left ${G.subs}).`);
  addMoment(G, 'SUB', `${matchMinute(G.time)}' Fresh legs — ${tired.name} recharged`);
}

// --- Aurora Surge ---
export function activateSurge(G, team) {
  if (!G.surge || G.surge.activeTeam) return false;
  if ((G.surge[team] || 0) < 100) return false;
  G.surge[team] = 0;
  G.surge.activeTeam = team;
  G.surge.activeT = TUNE.surgeDuration;
  G.surge.activations = (G.surge.activations || 0) + 1;
  const name = team === 'home' ? 'Northfern' : 'Kiln City';
  addTicker(G, `AURORA SURGE! ${name} glow green under the lights — faster feet, harder shots for 10 seconds!`);
  addMoment(G, 'SURGE', `${matchMinute(G.time)}' AURORA SURGE — ${team === 'home' ? 'NF' : 'KC'}`);
  return true;
}

// --- Penalty shootout ---
// Kick order per team (by shirt number): FW first, then midfield, then defence.
const KICK_ORDER = [9, 5, 4, 6, 2, 3, 1];

export function shootoutScore(G) {
  const s = G.shootout;
  if (!s) return { home: 0, away: 0 };
  const count = (arr) => arr.filter((k) => k === 'goal').length;
  return { home: count(s.kicks.home), away: count(s.kicks.away) };
}

export function startShootout(G) {
  G.phase = 'shootout';
  G.phaseT = 0;
  G.shootout = {
    round: 1,
    kicks: { home: [], away: [] },
    turn: 'home',
    stage: 'aim',
    stageT: 0,
    aimX: 0,
    aimY: 0,
    keeperSide: 0, // -1 top, 0 centre, 1 bottom (y direction)
    kicker: null,
    keeper: null,
    pressure: 30,
    winner: null,
    lastResult: null,
    flightT: 0,
    fx: 0, fy: 0, tx: 0, ty: 0,
  };
  addTicker(G, `Dead level ${G.score.home}–${G.score.away} after 90 minutes — we go to a penalty shootout!`);
  addMoment(G, 'PEN', `90' Level ${G.score.home}–${G.score.away} — penalties!`);
  setupKick(G);
}

function setupKick(G) {
  const s = G.shootout;
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const teamKey = s.turn;
  const atk = teamKey === 'home' ? 1 : -1;
  const goalX = teamKey === 'home' ? P.x + P.w : P.x;
  const spotX = goalX - atk * 104;
  // kicker: rotate through the kick order
  const order = KICK_ORDER;
  const idx = Math.min(s.kicks[teamKey].length, order.length - 1);
  const num = order[idx];
  const kicker = G.players.find((p) => p.team.key === teamKey && p.num === num) ||
    G.players.find((p) => p.team.key === teamKey && p.role === 'FW');
  const keeper = G.players.find((p) => p.team.key !== teamKey && p.role === 'GK');
  s.kicker = kicker;
  s.keeper = keeper;
  // positions: kicker behind the ball at the spot, keeper on the line,
  // everyone else waits in two lines around the centre circle
  kicker.x = spotX - atk * 30;
  kicker.y = cy;
  kicker.vx = 0;
  kicker.vy = 0;
  kicker.hasBall = false;
  keeper.x = goalX - atk * 8;
  keeper.y = cy;
  keeper.vx = 0;
  keeper.vy = 0;
  const others = G.players.filter((p) => p !== kicker && p !== keeper);
  others.forEach((p, i) => {
    const row = i % 2;
    p.x = P.x + P.w / 2 - 110 + Math.floor(i / 2) * 36;
    p.y = cy - 120 + row * 240;
    p.y = clamp(p.y, P.y + 30, P.y + P.h - 30);
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
  });
  G.ball.x = spotX;
  G.ball.y = cy;
  G.ball.vx = 0;
  G.ball.vy = 0;
  G.ball.z = 0;
  G.ball.vz = 0;
  G.ball.carrier = null;
  G.ball.lastTouch = kicker;
  setControlled(G, null);
  // crowd pressure grows with the round and with sudden death
  const sc = shootoutScore(G);
  const sudden = s.round > 5;
  let pressure = 30 + s.round * 8 + (sudden ? 25 : 0);
  if (s.round >= 5) pressure += 10;
  s.pressure = clamp(pressure, 20, 95);
  // default aim: top corner
  s.aimX = goalX;
  s.aimY = cy - 52;
  s.keeperSide = 0;
  s.stage = 'aim';
  s.stageT = 0;
  s.lastResult = null;
  addTicker(G, `${kicker.name} steps up for ${teamKey === 'home' ? 'Northfern' : 'Kiln City'} — kick ${s.kicks[teamKey].length + 1}${sudden ? ' (sudden death)' : ` of 5`}. Shootout ${sc.home}–${sc.away}.`);
}

function updateShootout(G, dt, input) {
  const s = G.shootout;
  if (!s) return;
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const teamKey = s.turn;
  const atk = teamKey === 'home' ? 1 : -1;
  const goalX = teamKey === 'home' ? P.x + P.w : P.x;
  G.phaseT += dt;

  if (s.stage === 'aim') {
    s.stageT += dt;
    const isHuman = teamKey === 'home' && !G.demo;
    if (isHuman) {
      // aim with the mouse (clamped inside the goal mouth), arrows nudge it
      const mx = input.mouse ? input.mouse.x : 0;
      const my = input.mouse ? input.mouse.y : 0;
      if (mx >= P.x && mx <= P.x + P.w && my >= P.y && my <= P.y + P.h) {
        s.aimY = clamp(my, cy - GOAL_MOUTH / 2 + 8, cy + GOAL_MOUTH / 2 - 8);
      }
      if (input.moveY !== 0) s.aimY = clamp(s.aimY + input.moveY * 260 * dt, cy - GOAL_MOUTH / 2 + 8, cy + GOAL_MOUTH / 2 - 8);
      s.aimX = goalX;
      // keeper reads the run-up: picks a side, better under low pressure
      if (s.stageT < 0.1) s.keeperSide = Math.random() < 0.5 ? (Math.random() < 0.5 ? -1 : 1) : 0;
      if (input.shootReleased || (input.mouse && input.mouse.clicked)) {
        takeKick(G);
      }
    } else {
      // AI / demo: line up, then pick a corner (with pressure jitter)
      if (s.stageT > 0.9) {
        const corner = Math.random() < 0.7 ? (Math.random() < 0.5 ? -1 : 1) : 0;
        s.aimY = cy + corner * (42 + Math.random() * 18);
        s.keeperSide = Math.random() < 0.45 ? (Math.random() < 0.5 ? -1 : 1) : 0;
        takeKick(G);
      }
    }
    // keeper shuffles on the line while the kicker lines up
    if (s.keeper) s.keeper.y = cy + Math.sin(G.time * 3) * 14;
    return;
  }

  if (s.stage === 'flight') {
    s.flightT += dt / 0.45;
    const t = Math.min(1, s.flightT);
    G.ball.x = s.fx + (s.tx - s.fx) * t;
    G.ball.y = s.fy + (s.ty - s.fy) * t;
    G.ball.z = Math.sin(t * Math.PI) * 26;
    G.ball.vz = 0;
    // keeper dives toward the guessed side
    if (s.keeper) {
      const targetY = cy + s.keeperSide * 58;
      s.keeper.y += clamp(targetY - s.keeper.y, -900 * dt, 900 * dt);
    }
    if (t >= 1) resolveKick(G);
    return;
  }

  if (s.stage === 'done') {
    s.stageT += dt;
    if (s.stageT > 1.5) nextKick(G);
  }
}

function takeKick(G) {
  const s = G.shootout;
  const P = PITCH;
  const cy = P.y + P.h / 2;
  // pressure makes the kicker's aim wander — a wild one can miss the frame
  const jitter = (Math.random() - 0.5) * s.pressure * 0.5;
  const aimY = clamp(s.aimY + jitter, cy - GOAL_MOUTH / 2 - 26, cy + GOAL_MOUTH / 2 + 26);
  s.fx = G.ball.x;
  s.fy = G.ball.y;
  s.tx = s.aimX;
  s.ty = aimY;
  s.aimY = aimY;
  s.flightT = 0;
  s.stage = 'flight';
  s.stageT = 0;
}

function resolveKick(G) {
  const s = G.shootout;
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const half = GOAL_MOUTH / 2;
  const offTarget = Math.abs(s.aimY - cy) > half - 4;
  const aimZone = Math.abs(s.aimY - cy) < 22 ? 0 : (s.aimY < cy ? -1 : 1);
  let result;
  if (offTarget) result = 'miss';
  else if (s.keeperSide === aimZone) result = 'save';
  else result = 'goal';
  s.kicks[s.turn].push(result);
  s.lastResult = result;
  const sc = shootoutScore(G);
  const kicker = s.kicker ? s.kicker.name : 'The taker';
  if (result === 'goal') {
    addTicker(G, `GOAL! ${kicker} sends the keeper the wrong way — shootout ${sc.home}–${sc.away}.`);
    addMoment(G, 'PEN', `${kicker} scores (pen)`);
  } else if (result === 'save') {
    addTicker(G, `SAVED! The keeper guesses right and pushes it away — shootout ${sc.home}–${sc.away}.`);
    addMoment(G, 'PEN', `Saved! ${kicker} denied`);
  } else {
    addTicker(G, `WIDE! ${kicker} drags it past the post under the pressure — shootout ${sc.home}–${sc.away}.`);
    addMoment(G, 'PEN', `Wide! ${kicker} misses`);
  }
  s.stage = 'done';
  s.stageT = 0;
}

function nextKick(G) {
  const s = G.shootout;
  const sc = shootoutScore(G);
  const h = s.kicks.home.length;
  const a = s.kicks.away.length;
  const roundsDone = Math.min(h, a);
  if (roundsDone < 5) {
    // regulation: a lead bigger than the trailer's remaining kicks decides it
    const hLeft = 5 - h;
    const aLeft = 5 - a;
    if (sc.home > sc.away + aLeft) return endShootout(G, 'home');
    if (sc.away > sc.home + hLeft) return endShootout(G, 'away');
  } else if (h === a && sc.home !== sc.away) {
    // sudden death: after a full pair, a one-goal gap decides it
    return endShootout(G, sc.home > sc.away ? 'home' : 'away');
  }
  // alternate the taker
  if (h === a) {
    s.turn = 'home';
    s.round = h + 1;
  } else if (h > a) {
    s.turn = 'away';
    s.round = a + 1;
  } else {
    s.turn = 'home';
    s.round = h + 1;
  }
  setupKick(G);
}

function endShootout(G, winner) {
  const s = G.shootout;
  const sc = shootoutScore(G);
  s.winner = winner;
  G.phase = 'fulltime';
  G.phaseT = 0;
  G.result = winner === 'home'
    ? `Northfern Rovers win the Derby Night Cup on penalties ${sc.home}–${sc.away}!`
    : `Kiln City win the Derby Night Cup on penalties ${sc.away}–${sc.home}!`;
  addTicker(G, G.result);
  addMoment(G, 'PEN', `Shootout ${sc.home}–${sc.away} — ${winner === 'home' ? 'NF' : 'KC'} win!`);
}
