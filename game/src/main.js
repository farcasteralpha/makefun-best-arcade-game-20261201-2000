// NOVA BLOOM — entry point. Boots the canvas, runs the loop, wires the
// menu keys, and exposes a small debug handle the screenshot driver and
// play-tests use (window.__novabloom). No network, no libraries.
import { ARENA_W, ARENA_H } from './config.js';
import { hashSeed } from './random.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { newState, startGame, update } from './world.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed') || 'nova-bloom';
const seed = hashSeed(seedText);

const canvas = document.getElementById('game');
canvas.width = ARENA_W;
canvas.height = ARENA_H;

const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sfx = new Sfx();
const state = newState(seed);
state.muted = params.get('mute') === '1';

const statusEl = document.getElementById('status');
function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function beginPlay() {
  sfx.ensure();
  startGame(state, sfx);
  announce(`Wave 1. Score 0. ${state.lives} lives.`);
}

input.onKey = (code) => {
  if (code === 'KeyM') {
    state.muted = !state.muted;
    sfx.setMuted(state.muted);
    return;
  }
  if (state.phase === 'menu') {
    if (code === 'Enter' || code === 'Space') beginPlay();
    return;
  }
  if (state.phase === 'gameover') {
    if (code === 'KeyR' || code === 'Enter' || code === 'Space') beginPlay();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    state.phase = state.phase === 'paused' ? 'playing' : 'paused';
    announce(state.phase === 'paused' ? 'Paused' : 'Playing');
    return;
  }
  if (state.phase === 'playing' && code === 'KeyR') beginPlay();
};

canvas.addEventListener('mousedown', () => {
  sfx.ensure();
  if (state.phase === 'menu') beginPlay();
});

let last = performance.now();
let shotDone = false;

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  input.consumePressed();
  if (state.phase !== 'paused') update(state, input, dt, sfx);
  draw(ctx, state);
  if (!shotDone && params.has('shot')) {
    shotDone = true;
    applyShot(state, params.get('shot'), input, sfx);
    draw(ctx, state);
    window.__shotReady = true;
  }
  window.requestAnimationFrame(frame);
}

// The debug handle: the screenshot driver reads state through it and the
// play-test drives the game by pressing real keys.
window.__novabloom = {
  state,
  input,
  sfx,
  beginPlay,
  version: 'nova-bloom-1.0.0',
};

window.requestAnimationFrame(frame);
