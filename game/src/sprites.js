// Human player sprites — small kit figures with head, shirt, shorts, socks.
// Drawn with canvas paths (no images). Home: green/white vertical stripes.
// Away: dark red solid with black trim. GK: yellow.
import { PLAYER_R } from './config.js';

export function drawPlayerSprite(ctx, p, G) {
  const time = G.time;
  const { x, y } = p;
  const run = Math.min(1, Math.hypot(p.vx || 0, p.vy || 0) / 120);
  const bob = run > 0.05 ? Math.sin(time * 14 + p.num * 1.7) * 1.6 * run : 0;
  const dir = p.dir >= 0 ? 1 : -1;

  // slip trail on the snow (drawn under the player) — longer and thicker
  // so a slide reads at a glance, not just as a faint smear
  if (p.trail && p.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < p.trail.length; i++) {
      const a = p.trail[i].a;
      if (a <= 0) continue;
      ctx.strokeStyle = `rgba(255,255,255,${(a * 0.7).toFixed(2)})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y + 10);
      ctx.lineTo(p.trail[i].x, p.trail[i].y + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Aurora Surge aura: glowing aurora ring + sparkles around the player
  const surging = G.surge && G.surge.activeTeam === p.team.key;
  if (surging) {
    ctx.save();
    const pulse = 0.55 + 0.3 * Math.sin(time * 6 + p.id);
    const g = ctx.createRadialGradient(x, y, 4, x, y, 26);
    g.addColorStop(0, `rgba(55,224,160,${(pulse * 0.55).toFixed(2)})`);
    g.addColorStop(0.6, `rgba(126,200,255,${(pulse * 0.28).toFixed(2)})`);
    g.addColorStop(1, 'rgba(167,139,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(55,224,160,${pulse.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 15, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    for (let i = 0; i < 3; i++) {
      const a = time * 2.4 + p.id + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 17, y - 6 + Math.sin(a) * 8, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  // players read larger on the frame (1.25x) so the game does not look
  // like a formation diagram of tiny dots
  ctx.scale(1.25, 1.25);
  // a slipping player goes down sideways (rotate around the player's feet)
  // 0.9 rad (~52 deg) so the fall reads on a 24px figure at a glance
  if (p.slipT > 0) ctx.rotate(0.9 * dir);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 9, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs (socks + boots), alternate with run cycle
  const swing = run > 0.05 ? Math.sin(time * 14 + p.num * 1.7) * 4 * run : 0;
  ctx.strokeStyle = p.team.socks;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.5, 2);
  ctx.lineTo(-2.5 + swing * dir, 10);
  ctx.moveTo(2.5, 2);
  ctx.lineTo(2.5 - swing * dir, 10);
  ctx.stroke();
  // boots
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(-2.5 + swing * dir, 10, 2.2, 0, Math.PI * 2);
  ctx.arc(2.5 - swing * dir, 10, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // shorts
  ctx.fillStyle = p.team.shorts;
  ctx.fillRect(-5, 0, 10, 4);

  // shirt (torso) with stripes for home
  if (p.team.kit === 'stripes') {
    ctx.fillStyle = p.team.shirt;
    ctx.fillRect(-6, -9, 12, 10);
    ctx.fillStyle = p.team.shirt2;
    ctx.fillRect(-2, -9, 4, 10);
  } else if (p.role === 'GK') {
    ctx.fillStyle = '#e8c832';
    ctx.fillRect(-6, -9, 12, 10);
    ctx.fillStyle = '#1c1c22';
    ctx.fillRect(-6, -9, 12, 2);
  } else {
    ctx.fillStyle = p.team.shirt;
    ctx.fillRect(-6, -9, 12, 10);
    ctx.fillStyle = p.team.shirt2;
    ctx.fillRect(-6, 0, 12, 1.6);
  }
  // arms
  ctx.strokeStyle = p.team.shirt;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-6, -7);
  ctx.lineTo(-8.5, -1 + swing * 0.5);
  ctx.moveTo(6, -7);
  ctx.lineTo(8.5, -1 - swing * 0.5);
  ctx.stroke();

  // head + hair
  ctx.fillStyle = p.team.skin;
  ctx.beginPath();
  ctx.arc(0, -13, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.hair || '#241a12';
  ctx.beginPath();
  ctx.arc(0, -14.5, 4.4, Math.PI, 0);
  ctx.fill();

  // shirt number
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, -4);

  ctx.restore();

  // Slip FX: snow puff burst at the feet + a "SLIP!" tag above the head,
  // so a slip reads instantly instead of hiding in a 24px tilt.
  if (p.slipT > 0) {
    const k = Math.max(0, Math.min(1, p.slipT / 0.7));
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const a = (p.id * 2.39 + i * 0.85) % (Math.PI * 2);
      const r = 5 + ((p.id * 7 + i * 13) % 11);
      ctx.globalAlpha = 0.6 * k;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + 10 + Math.sin(a) * r * 0.5, 2 + ((i * 7) % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tagW = ctx.measureText('SLIP!').width + 12;
    ctx.fillStyle = '#ffd83d';
    pill(ctx, x - tagW / 2, y - 60, tagW, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillText('SLIP!', x, y - 52);
    ctx.restore();
  }

  // Name labels are hidden during GOAL!/FULL TIME: the scorer's tag used
  // to stack on top of the "Rowan scores!" banner text.
  const showLabels = G.phase !== 'goal' && G.phase !== 'fulltime';
  // controlled ring + name label (drawn outside the bob transform)
  if (p.controlled) {
    ctx.save();
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, PLAYER_R + 3, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (showLabels) {
      ctx.fillStyle = '#ffd83d';
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 24);
      ctx.lineTo(x + 5, y - 24);
      ctx.lineTo(x, y - 18);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(p.name, x + 1, y - 25);
      ctx.fillStyle = '#fff';
      ctx.fillText(p.name, x, y - 26);
    }
    // stamina bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 14, y + 17, 28, 3.4);
    ctx.fillStyle = p.stamina > 30 ? '#37d67a' : '#ff5a4e';
    ctx.fillRect(x - 14, y + 17, 28 * Math.max(0, p.stamina / 100), 3.4);
    ctx.restore();
  }

  // ball carrier (not controlled): name tag above the head, like the
  // reference's "T. Aho" label on the carrier
  if (p.hasBall && !p.controlled && showLabels) {
    ctx.save();
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const tw = ctx.measureText(p.name).width + 10;
    ctx.fillStyle = 'rgba(5,10,22,0.85)';
    pill(ctx, x - tw / 2, y - 40, tw, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(p.name, x, y - 27);
    ctx.restore();
  }
}

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Tiny bench sub sprite (for the bench strips).
export function drawBenchSprite(ctx, x, y, team, num) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 7, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-4, 1, 8, 3.4);
  ctx.fillStyle = team.kit === 'stripes' ? team.shirt : team.shirt;
  ctx.fillRect(-5, -7, 10, 8);
  if (team.kit === 'stripes') {
    ctx.fillStyle = team.shirt2;
    ctx.fillRect(-1.6, -7, 3.2, 8);
  }
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(0, -10, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(0, -11.4, 3.6, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 6px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 0, -3);
  ctx.restore();
}
