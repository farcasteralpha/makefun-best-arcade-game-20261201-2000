// NOVA BLOOM — the rules. Waves, spawning, collisions, combo scoring,
// grazes, pickups and death. Entities move in entities.js; this file
// decides what those moves mean.
import {
  ARENA_W, ARENA_H, WALL, ENEMIES, PALETTE, PLAYER, POWERUPS,
  COMBO_WINDOW, COMBO_STEP, COMBO_MAX, GRAZE_SCORE, GRAZE_RADIUS,
  DROP_CHANCE, waveBudget, spawnInterval, waveIsBoss,
} from './config.js';
import { makeRng } from './random.js';
import {
  createPlayer, spawnEnemy, edgeSpawn, movePlayer, tryDash,
  fireBullets, updateEnemy, spawnBurst, updateParticles,
} from './entities.js';

const BEST_KEY = 'novabloom.best';

export function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode or no storage: the best score simply does not persist.
  }
}

export function newState(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: rng.range(0, ARENA_W),
      y: rng.range(0, ARENA_H),
      r: rng.range(0.6, 2.2),
      tw: rng.range(0, Math.PI * 2),
      speed: rng.range(0.3, 1.4),
    });
  }
  return {
    phase: 'menu',
    seed,
    rng,
    stars,
    time: 0,
    score: 0,
    best: loadBest(),
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    wave: 0,
    lives: PLAYER.startLives,
    kills: 0,
    grazes: 0,
    shotsFired: 0,
    shotsHit: 0,
    player: createPlayer(),
    enemies: [],
    bullets: [],
    orbs: [],
    particles: [],
    pickups: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    betweenWaves: 0,
    banner: null,
    shake: 0,
    flash: 0,
    boss: null,
    overReason: '',
    muted: false,
    auto: false, // shot scenes drive the simulation without a human
  };
}

export function startGame(state, sfx) {
  const keepBest = state.best;
  const keepMuted = state.muted;
  const fresh = newState(state.seed);
  Object.assign(state, fresh);
  state.best = keepBest;
  state.muted = keepMuted;
  state.phase = 'playing';
  state.wave = 0;
  nextWave(state, sfx);
}

export function nextWave(state, sfx) {
  state.wave += 1;
  state.spawnQueue = buildWaveQueue(state.wave, state.rng);
  state.spawnTimer = 0.4;
  state.betweenWaves = 0;
  if (waveIsBoss(state.wave)) {
    state.banner = { title: `WAVE ${state.wave}`, sub: 'THE BLOOM MONARCH AWAKENS', t: 2.6 };
    if (sfx) sfx.bossWarn();
  } else {
    state.banner = { title: `WAVE ${state.wave}`, sub: waveHint(state.wave), t: 2.0 };
    if (sfx) sfx.wave();
  }
}

function waveHint(wave) {
  if (wave === 1) return 'SPROUTS DRIFT IN — SHOOT THEM ALL';
  if (wave === 2) return 'DARTS LUNGE — DASH THROUGH THEM';
  if (wave === 3) return 'SPINNERS FIRE BACK — KEEP MOVING';
  if (wave === 4) return 'SPLITTERS BREAK APART — WATCH THE PIECES';
  return 'THE GARDEN GROWS HUNGRIER';
}

export function buildWaveQueue(wave, rng) {
  const queue = [];
  if (waveIsBoss(wave)) {
    queue.push('monarch');
    let budget = Math.floor(waveBudget(wave) / 2);
    while (budget > 0) {
      const kind = pickKind(wave, rng);
      queue.push(kind);
      budget -= ENEMIES[kind].cost;
    }
    return queue;
  }
  let budget = waveBudget(wave);
  while (budget > 0) {
    const kind = pickKind(wave, rng);
    queue.push(kind);
    budget -= ENEMIES[kind].cost;
  }
  return queue;
}

function pickKind(wave, rng) {
  const unlocked = Object.keys(ENEMIES).filter(
    (k) => k !== 'monarch' && ENEMIES[k].minWave <= wave,
  );
  const weights = unlocked.map((k) => (k === 'sprout' ? 4 : k === 'dart' ? 3 : 2));
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * total;
  for (let i = 0; i < unlocked.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return unlocked[i];
  }
  return 'sprout';
}

export function addScore(state, base, x, y, label) {
  const gained = base * state.multiplier;
  state.score += gained;
  state.floaters.push({ x, y, text: `+${gained}`, color: '#eaf2ff', life: 0.9, maxLife: 0.9 });
  if (label) {
    state.floaters.push({ x, y: y - 18, text: label, color: '#ffd75e', life: 0.9, maxLife: 0.9 });
  }
}

export function registerKill(state, enemy, sfx) {
  state.kills += 1;
  state.combo += 1;
  state.comboTimer = COMBO_WINDOW;
  state.multiplier = Math.min(COMBO_MAX, 1 + Math.floor(state.combo / COMBO_STEP));
  addScore(state, enemy.score, enemy.x, enemy.y, state.multiplier > 1 ? `x${state.multiplier}` : null);
  spawnBurst(state.particles, enemy.x, enemy.y, enemy.color, enemy.isBoss ? 60 : 16, enemy.isBoss ? 320 : 220, state.rng);
  if (sfx) sfx.boom(enemy.isBoss);
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 2; i += 1) {
      const child = spawnEnemy('sprout', enemy.x + (i === 0 ? -18 : 18), enemy.y, state.wave, state.rng);
      child.vx = (i === 0 ? -1 : 1) * 120;
      state.enemies.push(child);
    }
  }
  if (enemy.isBoss) {
    state.boss = null;
    state.shake = 14;
    state.flash = 0.5;
    addScore(state, 500, enemy.x, enemy.y - 30, 'MONARCH DOWN');
  }
  maybeDrop(state, enemy);
}

function maybeDrop(state, enemy) {
  if (state.rng.next() > DROP_CHANCE) return;
  const roll = state.rng.next();
  let acc = 0;
  let kind = 'rapid';
  for (const key of Object.keys(POWERUPS)) {
    acc += POWERUPS[key].chance;
    if (roll <= acc) { kind = key; break; }
  }
  if (kind === 'heart' && state.lives >= PLAYER.maxLives) kind = 'rapid';
  state.pickups.push({
    kind,
    x: Math.max(WALL + 20, Math.min(ARENA_W - WALL - 20, enemy.x)),
    y: Math.max(WALL + 20, Math.min(ARENA_H - WALL - 20, enemy.y)),
    radius: 13,
    color: POWERUPS[kind].color,
    label: POWERUPS[kind].label,
    life: 9,
    born: 0,
  });
}

export function applyPickup(state, pickup, sfx) {
  const player = state.player;
  if (pickup.kind === 'shield') player.shield = true;
  if (pickup.kind === 'rapid') player.rapidTimer = POWERUPS.rapid.seconds;
  if (pickup.kind === 'spread') player.spreadTimer = POWERUPS.spread.seconds;
  if (pickup.kind === 'magnet') player.magnetTimer = POWERUPS.magnet.seconds;
  if (pickup.kind === 'heart') state.lives = Math.min(PLAYER.maxLives, state.lives + 1);
  state.floaters.push({ x: pickup.x, y: pickup.y - 16, text: POWERUPS[pickup.kind].label, color: pickup.color, life: 1.1, maxLife: 1.1 });
  if (sfx) sfx.power();
}

export function damagePlayer(state, reason, sfx) {
  const player = state.player;
  if (player.invuln > 0 || state.phase !== 'playing') return;
  if (player.shield) {
    player.shield = false;
    player.invuln = 1.2;
    state.shake = 8;
    spawnBurst(state.particles, player.x, player.y, '#6fd8ff', 22, 260, state.rng);
    if (sfx) sfx.hit();
    return;
  }
  state.lives -= 1;
  state.combo = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  state.shake = 12;
  state.flash = 0.35;
  spawnBurst(state.particles, player.x, player.y, PALETTE.player, 30, 300, state.rng);
  if (sfx) sfx.hit();
  if (state.lives <= 0) {
    gameOver(state, reason, sfx);
  } else {
    player.invuln = PLAYER.invulnAfterHit;
  }
}

export function gameOver(state, reason, sfx) {
  state.phase = 'gameover';
  state.overReason = reason;
  state.player.invuln = 0;
  spawnBurst(state.particles, state.player.x, state.player.y, '#5ff7e8', 70, 380, state.rng);
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.score);
  }
  if (sfx) sfx.gameOver();
}

export function update(state, input, dt, sfx) {
  state.time += dt;
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.multiplier = 1;
    }
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  updateParticles(state.particles, dt);
  if (state.phase !== 'playing') return;

  const player = state.player;
  movePlayer(player, input, dt);
  if (input.dashPressed() && tryDash(player, input) && sfx) sfx.dash();
  if (input.firing()) {
    const fired = fireBullets(player, state.bullets, dt);
    if (fired) {
      state.shotsFired += 1;
      if (sfx) sfx.shoot();
    }
  } else {
    player.fireTimer = Math.min(player.fireTimer, 0.02);
  }

  // Spawning: trickle the wave queue in from the edges.
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = spawnInterval(state.wave);
      const kind = state.spawnQueue.shift();
      const enemy = edgeSpawn(kind, state.wave, state.rng, player);
      state.enemies.push(enemy);
      if (enemy.isBoss) state.boss = enemy;
    }
  } else if (state.enemies.length === 0) {
    // Wave cleared: bank a bonus, breathe, then raise the stakes.
    state.betweenWaves += dt;
    if (state.betweenWaves === dt || state.betweenWaves < 0.05) {
      const bonus = 100 * state.wave;
      state.score += bonus;
      state.banner = { title: 'WAVE CLEAR', sub: `BONUS +${bonus}`, t: 2.0 };
    }
    if (state.betweenWaves > 2.4) nextWave(state, sfx);
  }

  for (const enemy of state.enemies) {
    updateEnemy(enemy, player, dt, state.time);
    if (enemy.kind === 'spinner') {
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0 && Math.hypot(player.x - enemy.x, player.y - enemy.y) < 560) {
        enemy.fireTimer = 2.1;
        const a = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        state.orbs.push({
          x: enemy.x, y: enemy.y,
          vx: Math.cos(a) * 165, vy: Math.sin(a) * 165,
          radius: 7, life: 6, grazed: false,
        });
      }
    }
    if (enemy.kind === 'monarch') {
      enemy.burstTimer -= dt;
      if (enemy.burstTimer <= 0) {
        enemy.burstTimer = 2.3;
        const petals = 12;
        for (let i = 0; i < petals; i += 1) {
          const a = (i / petals) * Math.PI * 2 + enemy.angle;
          state.orbs.push({
            x: enemy.x, y: enemy.y,
            vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
            radius: 7, life: 6, grazed: false,
          });
        }
      }
      enemy.spawnTimer -= dt;
      if (enemy.spawnTimer <= 0) {
        enemy.spawnTimer = 6;
        for (let i = 0; i < 2; i += 1) {
          state.enemies.push(spawnEnemy('sprout', enemy.x + (i === 0 ? -70 : 70), enemy.y, state.wave, state.rng));
        }
      }
    }
  }

  // Player bullets vs enemies.
  for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let dead = b.life <= 0 || b.x < WALL || b.x > ARENA_W - WALL || b.y < WALL || b.y > ARENA_H - WALL;
    if (!dead) {
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
          state.shotsHit += 1;
          e.hp -= b.damage;
          e.flash = 0.09;
          spawnBurst(state.particles, b.x, b.y, e.color, 4, 140, state.rng);
          dead = true;
          if (e.hp <= 0) {
            state.enemies.splice(j, 1);
            registerKill(state, e, sfx);
          }
          break;
        }
      }
    }
    if (dead) state.bullets.splice(i, 1);
  }

  // Enemy orbs: graze pays for risk, a hit costs a life.
  for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
    const o = state.orbs[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    const d = Math.hypot(o.x - player.x, o.y - player.y);
    if (!o.grazed && d < player.radius + GRAZE_RADIUS && d >= player.radius + o.radius) {
      o.grazed = true;
      state.grazes += 1;
      addScore(state, GRAZE_SCORE, player.x, player.y - 24, 'GRAZE');
      if (sfx) sfx.graze();
    }
    let dead = o.life <= 0 || o.x < WALL || o.x > ARENA_W - WALL || o.y < WALL || o.y > ARENA_H - WALL;
    if (!dead && d < player.radius + o.radius) {
      dead = true;
      damagePlayer(state, 'Struck by a thorn orb', sfx);
    }
    if (dead) state.orbs.splice(i, 1);
  }

  // Touching an enemy costs a life too — and the reason is always named.
  for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
    const e = state.enemies[j];
    if (Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius - 2) {
      damagePlayer(state, `Caught by a ${ENEMIES[e.kind].label}`, sfx);
      if (state.phase === 'playing') {
        // Knock the enemy back so one touch is never two deaths.
        const a = Math.atan2(e.y - player.y, e.x - player.x);
        e.x += Math.cos(a) * 46;
        e.y += Math.sin(a) * 46;
      }
      break;
    }
  }

  // Pickups drift toward a magnetised player, otherwise sit and blink.
  for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
    const p = state.pickups[i];
    p.born += dt;
    p.life -= dt;
    if (player.magnetTimer > 0) {
      const d = Math.hypot(player.x - p.x, player.y - p.y);
      if (d < 320 && d > 1) {
        p.x += ((player.x - p.x) / d) * 420 * dt;
        p.y += ((player.y - p.y) / d) * 420 * dt;
      }
    }
    if (p.life <= 0) {
      state.pickups.splice(i, 1);
      continue;
    }
    if (Math.hypot(p.x - player.x, p.y - player.y) < p.radius + player.radius + 6) {
      state.pickups.splice(i, 1);
      applyPickup(state, p, sfx);
    }
  }
}
