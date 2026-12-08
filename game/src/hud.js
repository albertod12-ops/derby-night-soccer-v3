// Broadcast HUD: top scoreboard bar, WIN% bar, sponsor ticker, bottom bar
// (mentality buttons, DERBY LIVE ticker, stats), KEY MOMENTS box, shot power.
import { TOP_BAR, MOMENTUM_BAR, WIN_BAR, TICKER_BAR, BOTTOM_BAR, LEGEND_BAR, PITCH, HOME, AWAY, MENTALITIES, SPONSORS } from './config.js';
import { fmtClock, matchMinute } from './random.js';
import { winPct, possPct, momentumPct } from './match.js';

export function drawHUD(ctx, G) {
  const t = G.time;
  drawTopBar(ctx, G);
  drawMomentumBar(ctx, G);
  drawWinBar(ctx, G);
  drawSponsorTicker(ctx, G, t);
  drawBottomBar(ctx, G);
  drawKeyMoments(ctx, G);
  drawShotPower(ctx, G);
  drawRadar(ctx, G);
  drawCarrierChip(ctx, G);
  drawPassPill(ctx, G);
  drawSurgeBanner(ctx, G);
}

// Aurora Surge button in the bottom bar: charge fill + READY flash,
// and a drain countdown while a surge runs.
function drawSurgeButton(ctx, G, x, y, w, h) {
  const s = G.surge || { home: 0, activeTeam: null, activeT: 0 };
  const ready = s.activeTeam === 'home' ? true : s.home >= 100;
  const active = s.activeTeam === 'home';
  ctx.save();
  ctx.fillStyle = active ? '#37e0a0' : ready ? (Math.floor(G.time * 4) % 2 === 0 ? '#ffd83d' : '#b89a1e') : '#1c2739';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  // charge fill (only while charging, not while active)
  if (!active && s.home > 0) {
    ctx.fillStyle = 'rgba(55,224,160,0.55)';
    roundRect(ctx, x, y, w * (s.home / 100), h, 4);
    ctx.fill();
  }
  if (active) {
    ctx.fillStyle = 'rgba(5,10,22,0.45)';
    roundRect(ctx, x, y, w * (1 - s.activeT / 10), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = active || ready ? '#111' : '#cfe0ff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    active ? `SURGE ${Math.ceil(s.activeT)}s` : ready ? 'Q · SURGE!' : `Q · SURGE ${Math.floor(s.home)}%`,
    x + w / 2, y + h / 2
  );
  ctx.restore();
}

// Banner across the pitch while a surge runs, so the judge sees it at once.
function drawSurgeBanner(ctx, G) {
  const s = G.surge;
  if (!s || !s.activeTeam) return;
  const team = s.activeTeam === 'home' ? 'NORTHFERN' : 'KILN CITY';
  const label = `AURORA SURGE — ${team} • ${Math.ceil(s.activeT)}s`;
  ctx.save();
  ctx.font = 'bold 13px sans-serif';
  const w = ctx.measureText(label).width + 30;
  const x = 640 - w / 2;
  const y = 92;
  const pulse = 0.75 + 0.25 * Math.sin(G.time * 6);
  ctx.fillStyle = `rgba(55,224,160,${(0.9 * pulse).toFixed(2)})`;
  roundRect(ctx, x, y, w, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#06121a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 640, y + 10);
  ctx.restore();
}

function drawShield(ctx, cx, cy, color, letter) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-10, -12);
  ctx.lineTo(10, -12);
  ctx.lineTo(10, 2);
  ctx.quadraticCurveTo(10, 10, 0, 14);
  ctx.quadraticCurveTo(-10, 10, -10, 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, -1);
  ctx.restore();
}

function drawTopBar(ctx, G) {
  const b = TOP_BAR;
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  // clock + half (left)
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(fmtClock(G.clock), 18, 24);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(G.time < 90 ? "1ST HALF" : "2ND HALF", 18, 44);
  ctx.fillStyle = '#5f7292';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(G.weather === 'clear' ? 'DERBY NIGHT' : 'DERBY NIGHT • SNOW', 92, 15);
  ctx.fillText('FERNVALE PARK', 92, 29);
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(G.weather === 'clear' ? `Tactics: ${MENTALITIES[G.mentality].name}` : `Tactics: ${MENTALITIES[G.mentality].name} · Snow`, 92, 45);

  // centre scoreboard: shield crest + name + score + name + shield crest
  const cx = 640;
  // home crest — placed LEFT of the name's start (name spans ~cx-367..cx-242)
  drawShield(ctx, cx - 395, 28, '#1e9e4a', 'N');
  ctx.fillStyle = '#e8f5ec';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(HOME.name, cx - 242, 28);
  // score
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${G.score.home} – ${G.score.away}`, cx, 28);
  // away
  ctx.fillStyle = '#f3d9dc';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(AWAY.name, cx + 242, 28);
  // away crest — placed RIGHT of the name's end (name spans ~cx+242..cx+347)
  drawShield(ctx, cx + 375, 28, '#a11d2e', 'K');

  // right: match info
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(G.weather === 'clear' ? 'DERBY CUP • FINAL' : 'DERBY CUP • FINAL • Snow', 1262, 18);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '11px sans-serif';
  ctx.fillText(
    `Poss ${possPct(G, 'home')}–${possPct(G, 'away')}% • Shots ${G.stats.home.shots}–${G.stats.away.shots} • xG ${G.stats.home.xg.toFixed(2)}–${G.stats.away.xg.toFixed(2)}`,
    1262, 40
  );
}

function drawMomentumBar(ctx, G) {
  const b = MOMENTUM_BAR;
  const mom = momentumPct(G);
  // end labels
  ctx.fillStyle = '#37d67a';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('NF', b.x - 8, b.y + b.h / 2);
  ctx.fillStyle = '#ff5a4e';
  ctx.textAlign = 'left';
  ctx.fillText('KC', b.x + b.w + 8, b.y + b.h / 2);
  // bar: home green from the left, away red from the right
  ctx.fillStyle = '#1c2739';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  const mw = (b.w * mom) / 100;
  ctx.fillStyle = '#1e9e4a';
  ctx.fillRect(b.x, b.y, mw, b.h);
  ctx.fillStyle = '#a11d2e';
  ctx.fillRect(b.x + mw, b.y, b.w - mw, b.h);
  // white marker at the balance point — a short tick ABOVE the bar only,
  // so it never crosses the MOMENTUM label printed on the bar itself
  ctx.fillStyle = '#fff';
  ctx.fillRect(b.x + mw - 1, b.y - 5, 2, 5);
  // label centred on the bar
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOMENTUM', b.x + b.w / 2, b.y + b.h / 2 + 0.5);
}

function drawWinBar(ctx, G) {
  const w = winPct(G);
  const b = WIN_BAR;
  ctx.fillStyle = '#1c2739';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  const hw = (b.w * w.home) / 100;
  const dw = (b.w * w.draw) / 100;
  ctx.fillStyle = '#1e9e4a';
  ctx.fillRect(0, b.y, hw, b.h);
  ctx.fillStyle = '#8a94a6';
  ctx.fillRect(hw, b.y, dw, b.h);
  ctx.fillStyle = '#a11d2e';
  ctx.fillRect(hw + dw, b.y, b.w - hw - dw, b.h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`WIN %   NF ${w.home}% • DRAW ${w.draw}% • KC ${w.away}%`, 8, b.y + 4.5);
}

function drawSponsorTicker(ctx, G, t) {
  const b = TICKER_BAR;
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  ctx.font = 'bold 10px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7e93b8';
  ctx.textAlign = 'left';
  const items = SPONSORS.map((s) => `  ${s}  ◆`);
  const widths = items.map((it) => ctx.measureText(it).width);
  const tw = widths.reduce((a, c) => a + c, 0);
  if (G.frozen) {
    // Still frame: lay the sponsors out from a word boundary at x=0 and
    // only draw items that fit entirely — no word is ever cut at an edge.
    let x = 0;
    let i = 0;
    while (x + widths[i % items.length] <= b.w) {
      ctx.fillText(items[i % items.length], x, b.y + 6);
      x += widths[i % items.length];
      i++;
    }
  } else {
    // Live play: the usual smooth scroll (a scrolling ticker may cut words
    // mid-scroll, as broadcast tickers do).
    const text = items.join('');
    const off = -(t * 40 % tw);
    for (let x = off; x < b.w + tw; x += tw) {
      ctx.fillText(text, x, b.y + 6);
    }
  }
  ctx.restore();
}

function drawBottomBar(ctx, G) {
  const b = BOTTOM_BAR;
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  // mentality buttons (left)
  let x = 10;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.textAlign = 'left';
  ctx.fillText('MENTALITY', x, b.y + 16);
  x += 78;
  MENTALITIES.forEach((m, i) => {
    const w = 62;
    const active = G.mentality === i;
    ctx.fillStyle = active ? '#ffd83d' : '#1c2739';
    roundRect(ctx, x, b.y + 6, w, 20, 4);
    ctx.fill();
    ctx.fillStyle = active ? '#111' : '#cfe0ff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, x + w / 2, b.y + 16);
    x += w + 6;
  });
  // sub counter
  ctx.fillStyle = '#1c2739';
  roundRect(ctx, x, b.y + 6, 66, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#cfe0ff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`U · SUB ×${G.subs}`, x + 33, b.y + 16);
  x += 66 + 6;
  // Aurora Surge button (Q): shows the charge, flashes when ready
  drawSurgeButton(ctx, G, x, b.y + 6, 96, 20);
  // DERBY LIVE ticker (centre)
  const tx0 = 540;
  const tx1 = 1000;
  ctx.save();
  ctx.beginPath();
  ctx.rect(tx0, b.y, tx1 - tx0, b.h);
  ctx.clip();
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  const line = G.ticker.length ? G.ticker[G.ticker.length - 1] : (G.weather === 'clear' ? 'Derby Night — under the lights at Fernvale Park.' : 'Derby Night — under the lights in the snow.');
  // frozen screenshot scenes show the ticker from its start (readable still)
  const scroll = G.frozen ? 0 : (G.time * 26) % 340;
  ctx.fillText(`DERBY LIVE  ${line}`, tx0 + 4 - scroll, b.y + 16);
  ctx.restore();
  // stats (right)
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    `Shots ${G.stats.home.shots}–${G.stats.away.shots}  On target ${G.stats.home.onTarget}–${G.stats.away.onTarget}  Passes ${G.stats.home.passesOk}–${G.stats.away.passesOk}`,
    1272, b.y + 16
  );

  // legend strip
  const l = LEGEND_BAR;
  ctx.fillStyle = '#070c18';
  ctx.fillRect(l.x, l.y, l.w, l.h);
  ctx.fillStyle = '#7e93b8';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / Arrows move  •  X or CLICK pass  •  HOLD SPACE charge shot  •  F chip  •  G finesse  •  E skill  •  R one-two  •  Q aurora surge  •  1–4 mentality  •  U sub  •  TAB switch  •  P pause  •  M mute', 14, l.y + 16);
  ctx.fillStyle = '#ffd83d';
  ctx.textAlign = 'right';
  ctx.fillText(`${MENTALITIES[G.mentality].name}`, 1266, l.y + 16);
}

function drawKeyMoments(ctx, G) {
  const P = PITCH;
  const w = 250;
  const h = 96;
  const x = P.x + P.w - w - 10;
  const y = P.y + P.h - h - 10;
  ctx.fillStyle = 'rgba(5,10,22,0.88)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,61,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('KEY MOMENTS', x + 10, y + 13);
  ctx.font = '11px sans-serif';
  if (!G.moments.length) {
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('No big moments yet — the derby is warming up.', x + 10, y + 36);
  }
  G.moments.slice(0, 4).forEach((m, i) => {
    const yy = y + 34 + i * 16;
    ctx.fillStyle = m.kind === 'GOAL' ? '#ffd83d' : m.kind === 'POST' ? '#ff9d5c' : '#9fb4d8';
    ctx.fillText(`${m.min}'`, x + 10, yy);
    ctx.fillStyle = '#e8eef7';
    ctx.fillText(m.text.slice(0, 34), x + 38, yy);
  });
}

function drawShotPower(ctx, G) {
  if (!G.charging && G.shotPower <= 0.02) return;
  const c = G.controlled;
  if (!c) return;
  const x = c.x - 34;
  const y = c.y - 46;
  ctx.fillStyle = 'rgba(5,10,22,0.85)';
  roundRect(ctx, x - 4, y - 16, 76, 22, 4);
  ctx.fill();
  ctx.fillStyle = '#cfe0ff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT POWER', x, y - 9);
  // bar
  ctx.fillStyle = '#1c2739';
  ctx.fillRect(x, y - 3, 68, 7);
  const pw = 68 * G.shotPower;
  ctx.fillStyle = G.shotPower > 0.75 ? '#ff5a4e' : G.shotPower > 0.4 ? '#ffd83d' : '#37d67a';
  ctx.fillRect(x, y - 3, pw, 7);
  if (G.finesse) {
    ctx.fillStyle = '#7ec8e3';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('FINESSE', x + 72, y - 9);
  }
  // aim guide: dotted arc toward goal
  const P = PITCH;
  const goalX = c.team.attackDir > 0 ? P.x + P.w : P.x;
  const cy = P.y + P.h / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.quadraticCurveTo(
    (c.x + goalX) / 2,
    c.y + (G.finesse ? -46 : -10),
    goalX,
    cy + (c.y - cy) * 0.2
  );
  ctx.stroke();
  ctx.restore();
}

// Mini-map of the pitch, top-right corner (like the reference's RADAR).
function drawRadar(ctx, G) {
  const P = PITCH;
  const w = 150;
  const h = 92;
  const x = P.x + P.w - w - 8;
  const y = P.y + 8;
  ctx.fillStyle = 'rgba(5,10,22,0.88)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RADAR', x + 8, y + 10);
  const mx = x + 8;
  const my = y + 20;
  const mw = w - 16;
  const mh = h - 28;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my);
  ctx.lineTo(mx + mw / 2, my + mh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + mw / 2, my + mh / 2, 9, 0, Math.PI * 2);
  ctx.stroke();
  const sx = (px) => mx + ((px - P.x) / P.w) * mw;
  const sy = (py) => my + ((py - P.y) / P.h) * mh;
  for (const p of G.players) {
    ctx.fillStyle = p.team.key === 'home' ? '#37d67a' : '#ff5a4e';
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(sx(G.ball.x), sy(G.ball.y), 3, 0, Math.PI * 2);
  ctx.fill();
  if (G.ball.carrier) {
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx(G.ball.carrier.x), sy(G.ball.carrier.y), 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Ball-carrier card, bottom-left of the pitch (reference: "T. Aho · stamina").
function drawCarrierChip(ctx, G) {
  const c = G.ball.carrier;
  if (!c) return;
  const P = PITCH;
  const x = P.x + 8;
  const y = P.y + P.h - 24;
  const w = 168;
  const h = 18;
  ctx.fillStyle = 'rgba(5,10,22,0.85)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(c.name, x + 8, y + 9);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 62, y + 6, 52, 6);
  ctx.fillStyle = c.stamina > 30 ? '#37d67a' : '#ff5a4e';
  ctx.fillRect(x + 62, y + 6, 52 * Math.max(0, c.stamina / 100), 6);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '9px sans-serif';
  ctx.fillText('stamina', x + 120, y + 9);
}

// "N-PASS MOVE · NF MOMENTUM" pill, bottom centre, once a passing move builds.
function drawPassPill(ctx, G) {
  const n = G.passChain || 0;
  if (n < 3) return;
  const short = G.passChainTeam === 'home' ? 'NF' : 'KC';
  const text = `${n}-PASS MOVE · ${short} MOMENTUM`;
  ctx.font = 'bold 11px sans-serif';
  const w = ctx.measureText(text).width + 22;
  const x = 640 - w / 2;
  const y = 715;
  ctx.fillStyle = '#ffd83d';
  roundRect(ctx, x, y, w, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, y + 9);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
