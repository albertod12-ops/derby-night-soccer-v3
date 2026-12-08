// DERBY NIGHT — boot, loop, input wiring, demo + screenshot hooks.
import { W, H, PITCH } from './config.js';
import { createGame, updateMatch, setControlled, nearestHomeToBall } from './match.js';
import { updateAI, movePlayer, stepPlayer } from './players.js';
import { updateBall } from './ball.js';
import { createInput } from './controls.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { buildScene } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let G = createGame();
G.speed = parseFloat(params.get('speed') || '1') || 1;
G.demo = params.get('demo') === '1';
G.frozen = false;

const shotName = params.get('shot');
if (shotName) {
  G = buildScene(shotName);
  G.speed = 1;
  G.demo = false;
  G.frozen = true;
}

const input = createInput();
const audio = createAudio();
G.audio = audio;

let last = performance.now();
let paused = false;

function stickBallToCarrier() {
  const b = G.ball;
  if (!b.carrier) return;
  const c = b.carrier;
  b.x = c.x + c.dir * 14;
  b.y = c.y;
  b.vx = 0;
  b.vy = 0;
  b.z = 0;
  b.vz = 0;
}

function frame(now) {
  const rawDt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const dt = rawDt * (G.speed || 1);

  if (input.pausePressed) paused = !paused;
  if (input.mutePressed) {
    audio.muted = !audio.muted;
  }

  if (!paused && !G.frozen) {
    if (G.phase === 'title') {
      updateMatch(G, dt, input);
      if (input.enterPressed) {
        G.phase = 'play';
        G.phaseT = 0;
        audio.whistle(false);
      }
    } else if (G.phase === 'fulltime') {
      updateMatch(G, dt, input);
      if (input.restartPressed) {
        const demo = G.demo;
        const speed = G.speed;
        G = createGame();
        G.demo = demo;
        G.speed = speed;
        G.audio = audio;
        audio.whistle(false);
      }
    } else {
      // human controlled movement
      const c = G.controlled;
      if (c && !G.demo && G.phase === 'play' && (input.moveX !== 0 || input.moveY !== 0)) {
        const sprint = input.keys.has('shift');
        movePlayer(c, c.x + input.moveX * 120, c.y + input.moveY * 120, dt, sprint);
      }
      if (G.phase !== 'shootout') updateAI(G, dt);
      updateBall(G, dt);
      updateMatch(G, dt, input);
      for (const p of G.players) stepPlayer(p, dt);
      stickBallToCarrier();
      if (G.demo) {
        for (const p of G.players) p.controlled = false;
        G.controlled = null;
      }
    }
  }

  render(ctx, G);
  if (paused) {
    ctx.fillStyle = 'rgba(4,8,18,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', 640, 400);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// Test hooks (used by the maker's playthrough scripts, never by the game).
window.__game = {
  get state() {
    return G;
  },
  setSpeed(n) {
    G.speed = n;
  },
  setDemo(on) {
    G.demo = !!on;
    if (on) {
      for (const p of G.players) p.controlled = false;
      G.controlled = null;
    } else {
      setControlled(G, nearestHomeToBall(G));
    }
  },
  loadScene(name) {
    G = buildScene(name);
    G.audio = audio;
  },
  kickoff() {
    G.phase = 'play';
  },
  // Maker test hook: force a level score with seconds left, so the next
  // clock tick sends the match into the penalty shootout.
  forceDraw() {
    G.score = { home: 2, away: 2 };
    G.clock = 0.5;
    if (G.phase !== 'play') G.phase = 'play';
  },
};

requestAnimationFrame(frame);
