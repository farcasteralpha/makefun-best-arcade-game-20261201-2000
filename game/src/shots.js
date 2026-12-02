// NOVA BLOOM — deterministic screenshot scenes. Each ?shot= value builds
// its picture by driving the real game (real waves, real bullets, the
// real game-over screen), never by drawing a fake mock-up, then the
// driver waits for window.__shotReady and photographs the canvas.
//
//   ?shot=start&seed=N   title menu over a quiet garden
//   ?shot=play&seed=N    mid-wave action on wave 3, combo running
//   ?shot=boss&seed=N    the Bloom Monarch fight on wave 5
//   ?shot=end&seed=N     the game-over screen with a final score
import { update, startGame, nextWave, damagePlayer } from './world.js';
import { spawnEnemy, edgeSpawn } from './entities.js';

const STEP = 1 / 60;

function scriptedInput(state) {
  // A stand-in player for the camera: aim at the nearest bloom, hold
  // fire, drift toward the centre. It only exists inside shot scenes.
  return {
    moveVector() {
      const p = state.player;
      const dx = 640 - p.x;
      const dy = 360 - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 60) return { x: 0, y: 0 };
      return { x: dx / d, y: dy / d };
    },
    firing() {
      return true;
    },
    dashPressed() {
      return false;
    },
    consumePressed() {
      return new Set();
    },
    get mouseX() {
      let best = null;
      let bd = Infinity;
      for (const e of state.enemies) {
        const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
        if (d < bd) { bd = d; best = e; }
      }
      return best ? best.x : 640;
    },
    get mouseY() {
      let best = null;
      let bd = Infinity;
      for (const e of state.enemies) {
        const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
        if (d < bd) { bd = d; best = e; }
      }
      return best ? best.y : 300;
    },
  };
}

function runSteps(state, input, sfx, frames) {
  for (let i = 0; i < frames; i += 1) {
    update(state, input, STEP, sfx);
    if (state.phase === 'gameover') break;
  }
}

function fillWave(state, wave, sfx) {
  // Jump straight to a wave and let its whole queue pour in at once, so
  // the frame is busy the way a real mid-wave frame is busy.
  while (state.wave < wave) nextWave(state, sfx);
  while (state.spawnQueue.length > 0) {
    const kind = state.spawnQueue.shift();
    const enemy = edgeSpawn(kind, state.wave, state.rng, state.player);
    state.enemies.push(enemy);
    if (enemy.isBoss) state.boss = enemy;
  }
  state.spawnTimer = 1.2;
}

export function applyShot(state, name, input, sfx) {
  const shot = scriptedInput(state);
  if (name === 'start') {
    state.phase = 'menu';
    // A few blooms drifting behind the title, for depth.
    for (let i = 0; i < 5; i += 1) {
      state.enemies.push(spawnEnemy('sprout', 200 + i * 220, 620, 1, state.rng));
    }
    state.time = 1.4;
    return;
  }
  if (name === 'play') {
    startGame(state, sfx);
    fillWave(state, 3, sfx);
    // Four seconds in: the wave is still alive, bullets are flying and
    // the combo is already running — the frame a player would see.
    runSteps(state, shot, sfx, 60 * 4);
    return;
  }
  if (name === 'boss') {
    startGame(state, sfx);
    fillWave(state, 5, sfx);
    runSteps(state, shot, sfx, 60 * 9);
    return;
  }
  if (name === 'end') {
    startGame(state, sfx);
    fillWave(state, 2, sfx);
    runSteps(state, shot, sfx, 60 * 6);
    // Fatal hits through the same path a player death takes, until the
    // real game-over screen shows (a shield picked up mid-run must not
    // swallow one of the three hits and leave the player alive).
    const causes = ['Caught by a Sprout', 'Caught by a Dart', 'Struck by a thorn orb'];
    for (let i = 0; i < 6 && state.phase === 'playing'; i += 1) {
      state.player.invuln = 0;
      state.player.shield = false;
      damagePlayer(state, causes[i % causes.length], sfx);
    }
    state.time = 2.0;
    return;
  }
  // Unknown shot name: leave the game on its menu.
  state.phase = 'menu';
}
