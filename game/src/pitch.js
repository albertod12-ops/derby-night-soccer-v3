// Rainy night pitch: dark green mow stripes, marked areas, goals, rain,
// floodlight glow, crowd dots, benches.
import { PITCH, BENCH_L, BENCH_R, GOAL_MOUTH, GOAL_DEPTH, HOME, AWAY } from './config.js';
import { mulberry32 } from './random.js';
import { drawBenchSprite } from './sprites.js';

const crowdRng = mulberry32(20261208);
const CROWD_TOP = [];
const CROWD_BOT = [];
for (let i = 0; i < 260; i++) {
  CROWD_TOP.push({ x: 60 + crowdRng() * 1160, y: 88 + crowdRng() * 16, c: pickCrowd(crowdRng) });
  CROWD_BOT.push({ x: 60 + crowdRng() * 1160, y: 712 + crowdRng() * 20, c: pickCrowd(crowdRng) });
}
function pickCrowd(rng) {
  const cols = ['#e8e8e8', '#f2c14e', '#7ec8e3', '#e26d5a', '#9be37e', '#c9a0e8', '#f2f2f2'];
  return cols[Math.floor(rng() * cols.length)];
}

const rainRng = mulberry32(777);
// Snowfall: slow white flakes drifting over the whole frame.
export const SNOW = [];
for (let i = 0; i < 170; i++) {
  SNOW.push({
    x: rainRng() * 1280,
    y: rainRng() * 800,
    r: 1 + rainRng() * 1.8,
    spd: 16 + rainRng() * 30,
    sway: rainRng() * Math.PI * 2,
    a: 0.35 + rainRng() * 0.55,
  });
}
// Star field for the night sky (visible in the aprons + title screen).
const starRng = mulberry32(4242);
export const STARS = [];
for (let i = 0; i < 130; i++) {
  STARS.push({
    x: starRng() * 1280,
    y: starRng() * 800,
    r: 0.6 + starRng() * 1.1,
    ph: starRng() * Math.PI * 2,
    a: 0.35 + starRng() * 0.6,
  });
}
// Snow settled on the pitch (static, seeded) — sparse and light:
// the first read must be GREEN pitch, snow is only atmosphere.
const speckRng = mulberry32(99);
export const SNOW_SPECKS = [];
for (let i = 0; i < 60; i++) {
  SNOW_SPECKS.push({
    x: 48 + speckRng() * 1184,
    y: 110 + speckRng() * 596,
    r: 0.6 + speckRng() * 0.8,
    a: 0.08 + speckRng() * 0.12,
  });
}

export function drawPitch(ctx, G) {
  const P = PITCH;
  const t = G.time;

  // night sky backdrop (whole canvas behind pitch)
  const sky = ctx.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, '#050a18');
  sky.addColorStop(1, '#0d1b33');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 110);
  ctx.fillStyle = '#0a1226';
  ctx.fillRect(0, 706, 1280, 94);

  // stars (twinkle slowly; visible in the aprons and on the title screen)
  for (const s of STARS) {
    ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(t * 1.4 + s.ph));
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // aurora ribbons — green/teal/violet waves across the aprons, slow drift.
  // Three layers per apron, wide enough to read in a still frame;
  // the pitch rect (drawn later) and the HUD bars (drawn after) bound them.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auroraBands = [
    { y: 90, amp: 8, col: 'rgba(55,224,160,0.62)', w: 22 },
    { y: 98, amp: 10, col: 'rgba(126,231,135,0.52)', w: 28 },
    { y: 105, amp: 7, col: 'rgba(167,139,250,0.46)', w: 16 },
    { y: 712, amp: 7, col: 'rgba(55,224,200,0.56)', w: 20 },
    { y: 720, amp: 9, col: 'rgba(167,139,250,0.52)', w: 26 },
    { y: 728, amp: 6, col: 'rgba(55,224,160,0.44)', w: 14 },
  ];
  for (const b of auroraBands) {
    ctx.strokeStyle = b.col;
    ctx.lineWidth = b.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -20; x <= 1300; x += 40) {
      const yy = b.y + Math.sin(x * 0.006 + t * 0.5 + b.y) * b.amp;
      if (x === -20) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // floodlight glow (top corners)
  for (const fx of [90, 1190]) {
    const g = ctx.createRadialGradient(fx, 96, 8, fx, 96, 300);
    g.addColorStop(0, 'rgba(255,244,200,0.38)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 260, 0, 520, 360);
    // floodlight mast
    ctx.fillStyle = '#c8ccd4';
    ctx.fillRect(fx - 2, 78, 4, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(fx - 16, 72, 32, 8);
  }

  // crowd aprons
  for (const d of CROWD_TOP) {
    ctx.fillStyle = d.c;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(d.x, d.y, 3, 3);
  }
  for (const d of CROWD_BOT) {
    ctx.fillStyle = d.c;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(d.x, d.y, 3, 3);
  }
  ctx.globalAlpha = 1;

  // benches (left/right strips)
  drawBench(ctx, BENCH_L, HOME, [12, 14, 17], 'NF BENCH');
  drawBench(ctx, BENCH_R, AWAY, [12, 15, 18], 'KC BENCH');

  // pitch base — bright green under a light snow dusting
  ctx.fillStyle = '#1b6e2c';
  ctx.fillRect(P.x, P.y, P.w, P.h);
  // mow stripes (vertical bands, alternating light/dark for contrast)
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fillRect(P.x + (P.w / stripes) * i, P.y, P.w / stripes, P.h);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      ctx.fillRect(P.x + (P.w / stripes) * i, P.y, P.w / stripes, P.h);
    }
  }
  // settled snow specks on the turf (sparse — the pitch reads green first).
  // Clear weather: no specks at all, the pitch is clean green.
  if (G.weather !== 'clear') {
    for (const s of SNOW_SPECKS) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // soft floodlight pool over the centre circle, so midfield is not a dark hole
  const cg = ctx.createRadialGradient(P.x + P.w / 2, P.y + P.h / 2, 20, P.x + P.w / 2, P.y + P.h / 2, 290);
  cg.addColorStop(0, 'rgba(255,255,255,0.10)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  // snow dusting on the touchlines (snow weather only)
  if (G.weather !== 'clear') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(P.x, P.y - 2, P.w, 3);
    ctx.fillRect(P.x, P.y + P.h - 1, P.w, 3);
  }

  // skid marks: the ball carves bright tracks in the snow when it slides
  // (snow weather only — on a clear night there is no snow to carve)
  if (G.weather !== 'clear' && G.skid && G.skid.length) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const m of G.skid) {
      if (m.a <= 0) continue;
      ctx.strokeStyle = `rgba(255,255,255,${(m.a * 0.45).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // cold sheen diagonal
  const sheen = ctx.createLinearGradient(P.x, P.y, P.x + P.w, P.y + P.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
  ctx.fillStyle = sheen;
  ctx.fillRect(P.x, P.y, P.w, P.h);

  // markings
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  // halfway line
  ctx.beginPath();
  ctx.moveTo(cx, P.y);
  ctx.lineTo(cx, P.y + P.h);
  ctx.stroke();
  // centre circle + spot
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  // boxes + six-yard + arcs, both ends
  for (const side of [1, -1]) {
    const bx = side === 1 ? P.x : P.x + P.w;
    const dir = side === 1 ? 1 : -1;
    // penalty box
    ctx.strokeRect(side === 1 ? P.x : P.x + P.w - 150, cy - 130, 150, 260);
    // six-yard box
    ctx.strokeRect(side === 1 ? P.x : P.x + P.w - 62, cy - 78, 62, 156);
    // penalty spot
    ctx.beginPath();
    ctx.arc(bx + dir * 104, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    // penalty arc
    ctx.beginPath();
    ctx.arc(bx + dir * 104, cy, 56, side === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // corner arcs
    for (const cyy of [P.y, P.y + P.h]) {
      ctx.beginPath();
      ctx.arc(bx, cyy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // offside line (dashed amber) — shown when the ball is in the attacking half
  if (G.offsideX != null) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,200,60,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(G.offsideX, P.y + 6);
    ctx.lineTo(G.offsideX, P.y + P.h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffc83c';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFFSIDE LINE', G.offsideX, P.y + 16);
    ctx.restore();
  }

  // goals (nets on the touchlines)
  drawGoal(ctx, P.x, cy, -1);
  drawGoal(ctx, P.x + P.w, cy, 1);

  // snowfall (slow flakes, gentle sway) — snow weather only
  if (G.weather !== 'clear') {
    ctx.save();
    for (const d of SNOW) {
      const yy = ((d.y + t * d.spd) % 800);
      const xx = d.x + Math.sin(t * 0.9 + d.sway) * 14;
      ctx.globalAlpha = d.a;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(xx, yy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawGoal(ctx, x, cy, side) {
  const half = GOAL_MOUTH / 2;
  const depth = GOAL_DEPTH;
  const gx = side === -1 ? x - depth : x;
  // net
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(gx, cy - half, depth, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, cy - half + (GOAL_MOUTH / 4) * i);
    ctx.lineTo(gx + depth, cy - half + (GOAL_MOUTH / 4) * i);
    ctx.stroke();
  }
  // posts + crossbar
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, cy - half);
  ctx.lineTo(x, cy + half);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, cy - half);
  ctx.lineTo(gx + (side === -1 ? 0 : depth), cy - half);
  ctx.moveTo(x, cy + half);
  ctx.lineTo(gx + (side === -1 ? 0 : depth), cy + half);
  ctx.stroke();
}

function drawBench(ctx, box, team, nums, label) {
  ctx.fillStyle = 'rgba(6,12,28,0.9)';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.save();
  ctx.translate(box.x + box.w / 2, box.y + 30);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#8fa3c8';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 0);
  ctx.restore();
  nums.forEach((n, i) => {
    drawBenchSprite(ctx, box.x + box.w / 2, box.y + 150 + i * 110, team, n);
  });
  // bench tag — vertical pill + rotated text: the 44px strip is too narrow
  // for horizontal "SUBS ×3" (it touched both canvas edges and read clipped)
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(box.x + 13, box.y + box.h - 66, 18, 54);
  ctx.save();
  ctx.translate(box.x + box.w / 2, box.y + box.h - 39);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUBS ×3', 0, 0);
  ctx.restore();
}
