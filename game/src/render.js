// Scene render: pitch + players + ball + HUD + overlays (title / GOAL! / full-time).
import { PITCH, W, H } from './config.js';
import { drawPitch } from './pitch.js';
import { drawPlayerSprite } from './sprites.js';
import { drawBall } from './ball.js';
import { drawHUD } from './hud.js';
import { matchMinute } from './random.js';

export function render(ctx, G) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#070d1f';
  ctx.fillRect(0, 0, W, H);
  drawPitch(ctx, G);

  // players (sorted by y for depth)
  const sorted = [...G.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayerSprite(ctx, p, G);
  drawBall(ctx, G.ball);
  drawPassArc(ctx, G);

  // goal celebration confetti
  if (G.phase === 'goal') drawConfetti(ctx, G);
  // crowd eruption glow on goal
  if (G.phase === 'goal') {
    ctx.fillStyle = `rgba(255,216,61,${0.10 * Math.abs(Math.sin(G.time * 6))})`;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }

  drawHUD(ctx, G);

  if (G.phase === 'title') drawTitle(ctx, G);
  else if (G.phase === 'kickoff') drawKickoffBanner(ctx, G);
  else if (G.phase === 'goal') drawGoalBanner(ctx, G);
  else if (G.phase === 'shootout') drawShootout(ctx, G);
  else if (G.phase === 'fulltime') drawFullTime(ctx, G);
}

// Pass arc: the dashed yellow curve of the last pass, passer -> receiver.
// Fades over ~1.5 s in live play; frozen scenes set lastPass.t == G.time.
function drawPassArc(ctx, G) {
  const lp = G.lastPass;
  if (!lp) return;
  const age = G.time - lp.t;
  if (age < 0 || age > 1.5) return;
  const alpha = 1 - (age / 1.5) * 0.55;
  const mx = (lp.fx + lp.tx) / 2;
  const my = Math.min(lp.fy, lp.ty) - 72;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffd83d';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(lp.fx, lp.fy);
  ctx.quadraticCurveTo(mx, my, lp.tx, lp.ty);
  ctx.stroke();
  ctx.setLineDash([]);
  // receiver marker
  ctx.fillStyle = '#ffd83d';
  ctx.beginPath();
  ctx.arc(lp.tx, lp.ty, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(lp.tx, lp.ty, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('DERBY CUP • FINAL • SNOW', 640, 250);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('DERBY NIGHT', 640, 330);
  ctx.fillStyle = '#7ec8e3';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('NORTHFERN ROVERS  vs  KILN CITY', 640, 400);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '17px sans-serif';
  ctx.fillText('WASD move  •  X pass  •  HOLD SPACE charge shot  •  F chip  •  G finesse  •  E skill  •  R one-two  •  Q aurora surge  •  1–4 mentality', 640, 460);
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Press ENTER to kick off', 640, 520);
}

function drawKickoffBanner(ctx, G) {
  // Neon KICK OFF box, like the reference's kickoff frame: the match has
  // just started, both teams in their starting shape, ball on the spot.
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,22,0.85)';
  roundRect(ctx, 640 - 210, 250, 420, 84, 10);
  ctx.fill();
  ctx.strokeStyle = '#ff5ad0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5ad0';
  ctx.font = 'bold 54px sans-serif';
  ctx.shadowColor = 'rgba(255,90,208,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText('KICK OFF', 640, 292);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#cfe0ff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Northfern Rovers vs Kiln City — Derby Cup Final', 640, 360);
  ctx.restore();
}

function drawGoalBanner(ctx, G) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pop = 1 + Math.sin(Math.min(1, G.phaseT * 3) * Math.PI) * 0.06;
  ctx.translate(640, 330);
  ctx.scale(pop, pop);
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 92px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${G.goalScorer || ''} scores!   ${G.score.home} — ${G.score.away}`,
    640, 420
  );
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '17px sans-serif';
  ctx.fillText('Northfern Rovers vs Kiln City', 640, 456);
  ctx.restore();
}

function drawShootout(ctx, G) {
  const s = G.shootout;
  if (!s) return;
  const P = PITCH;
  const cy = P.y + P.h / 2;
  const sc = { home: s.kicks.home.filter((k) => k === 'goal').length, away: s.kicks.away.filter((k) => k === 'goal').length };
  const sudden = s.round > 5;

  // top banner: PENALTY SHOOTOUT + round
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5,10,22,0.92)';
  roundRect(ctx, 640 - 210, 116, 420, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd83d';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PENALTY SHOOTOUT', 640, 133);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(sudden ? 'SUDDEN DEATH' : `ROUND ${s.round} OF 5`, 640, 152);
  ctx.restore();

  // score panel: shootout score + kick dots per team
  const px = 640;
  const py = 176;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,22,0.92)';
  roundRect(ctx, px - 250, py, 500, 96, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8f5ec';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('NORTHFERN', px - 150, py + 22);
  ctx.fillStyle = '#f3d9dc';
  ctx.fillText('KILN CITY', px + 150, py + 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${sc.home} – ${sc.away}`, px, py + 24);
  // dots: 5 per team, green goal / red miss-or-save / grey pending
  const dotY = py + 62;
  for (let i = 0; i < 5; i++) {
    const hx = px - 150 - 40 + i * 20;
    const ax = px + 150 - 40 + i * 20;
    dot(ctx, hx, dotY, s.kicks.home[i], s.turn === 'home' && s.kicks.home.length === i && s.stage !== 'done');
    dot(ctx, ax, dotY, s.kicks.away[i], s.turn === 'away' && s.kicks.away.length === i && s.stage !== 'done');
  }
  // crowd pressure bar
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('CROWD PRESSURE', px - 150, py + 84);
  ctx.fillStyle = '#1c2739';
  ctx.fillRect(px - 60, py + 79, 220, 9);
  ctx.fillStyle = s.pressure > 70 ? '#ff5a4e' : s.pressure > 50 ? '#ffd83d' : '#37d67a';
  ctx.fillRect(px - 60, py + 79, 220 * (s.pressure / 100), 9);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${s.pressure}%`, px + 168, py + 84);
  ctx.restore();

  // kicker line at the bottom of the pitch
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const kicker = s.kicker ? s.kicker.name : 'The taker';
  const teamName = s.turn === 'home' ? 'Northfern' : 'Kiln City';
  ctx.fillStyle = 'rgba(5,10,22,0.9)';
  roundRect(ctx, 640 - 300, P.y + P.h - 30, 600, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  const kickNo = s.kicks[s.turn].length + 1;
  ctx.fillText(
    `${kicker} to take for ${teamName} — kick ${kickNo}${sudden ? ' (sudden death)' : ' of 5'}`,
    640, P.y + P.h - 18
  );
  ctx.restore();

  // aim reticle while lining up
  if (s.stage === 'aim') {
    ctx.save();
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.aimX, s.aimY, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.aimX - 18, s.aimY);
    ctx.lineTo(s.aimX + 18, s.aimY);
    ctx.moveTo(s.aimX, s.aimY - 18);
    ctx.lineTo(s.aimX, s.aimY + 18);
    ctx.stroke();
    // dotted guide from the ball to the aim point
    ctx.strokeStyle = 'rgba(255,216,61,0.6)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(G.ball.x, G.ball.y);
    ctx.lineTo(s.aimX, s.aimY);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      s.turn === 'home' && !G.demo ? 'Move mouse to aim • SPACE or CLICK to shoot' : 'Lining up the kick…',
      640, P.y + P.h - 44
    );
    ctx.restore();
  }

  // result text after the kick
  if (s.stage === 'done' && s.lastResult) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = s.lastResult === 'goal' ? 'GOAL!' : s.lastResult === 'save' ? 'SAVED!' : 'WIDE!';
    ctx.fillStyle = s.lastResult === 'goal' ? '#ffd83d' : '#ff5a4e';
    ctx.font = 'bold 64px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 16;
    ctx.fillText(label, 640, 330);
    ctx.restore();
  }
}

function dot(ctx, x, y, result, current) {
  ctx.save();
  if (current) {
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = result === 'goal' ? '#37d67a' : result ? '#ff5a4e' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFullTime(ctx, G) {
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText('FULL TIME', 640, 270);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`Northfern ${G.score.home} — ${G.score.away} Kiln City`, 640, 350);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '20px sans-serif';
  ctx.fillText(G.result || '', 640, 410);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px sans-serif';
  const s = G.stats;
  ctx.fillText(
    `Shots ${s.home.shots}–${s.away.shots}   On target ${s.home.onTarget}–${s.away.onTarget}   Passes ${s.home.passesOk}–${s.away.passesOk}   xG ${s.home.xg.toFixed(2)}–${s.away.xg.toFixed(2)}`,
    640, 452
  );
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R to play again', 640, 510);
}

const CONFETTI = [];
for (let i = 0; i < 160; i++) {
  CONFETTI.push({
    x: 640 + ((i * 97) % 900) - 450,
    y: 120 + ((i * 61) % 260),
    c: ['#ffd83d', '#ff5a4e', '#37d67a', '#7ec8e3', '#f2f2f2'][i % 5],
    s: 3 + (i % 4),
    v: 40 + (i % 5) * 22,
    ph: i * 0.7,
  });
}

function drawConfetti(ctx, G) {
  for (const c of CONFETTI) {
    // Clear weather: no white pieces — they read as snow dots on a clean pitch.
    if (G.weather === 'clear' && c.c === '#f2f2f2') continue;
    const yy = c.y + G.phaseT * c.v + Math.sin(G.time * 3 + c.ph) * 8;
    if (yy > 740) continue;
    ctx.fillStyle = c.c;
    ctx.fillRect(c.x + Math.sin(G.time * 2 + c.ph) * 14, yy, c.s, c.s * 0.6);
  }
}
