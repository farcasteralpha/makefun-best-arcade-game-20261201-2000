// NOVA BLOOM — the things that live in the arena: the Wisp (player),
// the bloom enemies, bullets, orbs, pickups and sparks. This file only
// builds and moves them; the rules of who hits whom live in world.js.
import {
  ARENA_W, ARENA_H, WALL, ENEMIES, PLAYER, enemyHp, enemySpeed,
} from './config.js';

export function createPlayer() {
  return {
    x: ARENA_W / 2,
    y: ARENA_H / 2 + 120,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invuln: 0,
    shield: false,
    rapidTimer: 0,
    spreadTimer: 0,
    magnetTimer: 0,
    trail: [],
  };
}

export function spawnEnemy(kind, x, y, wave, rng) {
  const def = ENEMIES[kind];
  const angle = rng.angle();
  return {
    kind,
    x,
    y,
    vx: Math.cos(angle) * 20,
    vy: Math.sin(angle) * 20,
    radius: def.radius,
    hp: enemyHp(kind, wave),
    maxHp: enemyHp(kind, wave),
    speed: enemySpeed(kind, wave),
    score: def.score,
    color: def.color,
    angle,
    spin: rng.range(-1.6, 1.6),
    wobble: rng.range(0, Math.PI * 2),
    wobbleSpeed: rng.range(1.5, 3.5),
    fireTimer: rng.range(1.2, 2.4),
    lungeTimer: rng.range(1.0, 2.0),
    lunging: 0,
    telegraph: 0,
    flash: 0,
    isBoss: kind === 'monarch',
    spawnTimer: 0,
    burstTimer: 2.0,
    born: 0,
  };
}

// Bosses and late waves enter through a random arena edge, never on top
// of the player.
export function edgeSpawn(kind, wave, rng, player) {
  for (let tries = 0; tries < 12; tries += 1) {
    const side = rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = rng.range(WALL + 40, ARENA_W - WALL - 40); y = WALL + 40; }
    else if (side === 1) { x = rng.range(WALL + 40, ARENA_W - WALL - 40); y = ARENA_H - WALL - 40; }
    else if (side === 2) { x = WALL + 40; y = rng.range(WALL + 40, ARENA_H - WALL - 40); }
    else { x = ARENA_W - WALL - 40; y = rng.range(WALL + 40, ARENA_H - WALL - 40); }
    if (Math.hypot(x - player.x, y - player.y) > 240) {
      return spawnEnemy(kind, x, y, wave, rng);
    }
  }
  return spawnEnemy(kind, ARENA_W / 2, WALL + 60, wave, rng);
}

export function movePlayer(player, input, dt) {
  const move = input.moveVector();
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.x += player.dashX * PLAYER.dashSpeed * dt;
    player.y += player.dashY * PLAYER.dashSpeed * dt;
  } else {
    const accel = 2600;
    player.vx += move.x * accel * dt;
    player.vy += move.y * accel * dt;
    // Soft drag so the Wisp stops promptly instead of sliding forever.
    const drag = Math.exp(-6 * dt);
    player.vx *= drag;
    player.vy *= drag;
    const speed = Math.hypot(player.vx, player.vy);
    const max = PLAYER.speed;
    if (speed > max) {
      player.vx = (player.vx / speed) * max;
      player.vy = (player.vy / speed) * max;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
  }
  player.x = Math.max(WALL + player.radius, Math.min(ARENA_W - WALL - player.radius, player.x));
  player.y = Math.max(WALL + player.radius, Math.min(ARENA_H - WALL - player.radius, player.y));
  player.angle = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
  player.trail.unshift({ x: player.x, y: player.y });
  if (player.trail.length > 14) player.trail.pop();
  if (player.dashCooldown > 0) player.dashCooldown -= dt;
  if (player.invuln > 0) player.invuln -= dt;
  if (player.rapidTimer > 0) player.rapidTimer -= dt;
  if (player.spreadTimer > 0) player.spreadTimer -= dt;
  if (player.magnetTimer > 0) player.magnetTimer -= dt;
}

export function tryDash(player, input) {
  if (player.dashCooldown > 0 || player.dashTimer > 0) return false;
  const move = input.moveVector();
  let dx = move.x;
  let dy = move.y;
  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.angle);
    dy = Math.sin(player.angle);
  }
  player.dashX = dx;
  player.dashY = dy;
  player.dashTimer = PLAYER.dashTime;
  player.dashCooldown = PLAYER.dashCooldown;
  player.invuln = Math.max(player.invuln, PLAYER.dashTime + 0.08);
  return true;
}

export function fireBullets(player, bullets, dt) {
  player.fireTimer -= dt;
  const interval = player.rapidTimer > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
  if (player.fireTimer > 0) return false;
  player.fireTimer = interval;
  const shots = player.spreadTimer > 0 ? [-0.16, 0, 0.16] : [0];
  for (const off of shots) {
    const a = player.angle + off;
    bullets.push({
      x: player.x + Math.cos(a) * (player.radius + 8),
      y: player.y + Math.sin(a) * (player.radius + 8),
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      radius: 4,
      damage: PLAYER.bulletDamage,
      life: 0.9,
    });
  }
  return true;
}

export function updateEnemy(enemy, player, dt, time) {
  enemy.born += dt;
  enemy.wobble += enemy.wobbleSpeed * dt;
  if (enemy.flash > 0) enemy.flash -= dt;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = dx / dist;
  const ny = dy / dist;

  if (enemy.kind === 'sprout' || enemy.kind === 'splitter') {
    const wob = Math.sin(enemy.wobble) * 0.5;
    enemy.vx += ((nx + -ny * wob) * enemy.speed - enemy.vx) * Math.min(1, 3 * dt);
    enemy.vy += ((ny + nx * wob) * enemy.speed - enemy.vy) * Math.min(1, 3 * dt);
  } else if (enemy.kind === 'dart') {
    if (enemy.lunging > 0) {
      enemy.lunging -= dt;
      enemy.vx = nx * enemy.speed * 3.4;
      enemy.vy = ny * enemy.speed * 3.4;
    } else {
      enemy.lungeTimer -= dt;
      enemy.vx += (nx * enemy.speed * 0.4 - enemy.vx) * Math.min(1, 2 * dt);
      enemy.vy += (ny * enemy.speed * 0.4 - enemy.vy) * Math.min(1, 2 * dt);
      if (enemy.lungeTimer <= 0 && dist < 420) {
        enemy.telegraph = 0.35;
        enemy.lungeTimer = 1.6;
      }
      if (enemy.telegraph > 0) {
        enemy.telegraph -= dt;
        if (enemy.telegraph <= 0) enemy.lunging = 0.42;
      }
    }
  } else if (enemy.kind === 'spinner') {
    // Keep a ring around the player and drift sideways.
    const want = 260;
    const radial = (dist - want) / want;
    enemy.vx += ((nx * radial * enemy.speed + -ny * enemy.speed * 0.6) - enemy.vx) * Math.min(1, 2 * dt);
    enemy.vy += ((ny * radial * enemy.speed + nx * enemy.speed * 0.6) - enemy.vy) * Math.min(1, 2 * dt);
    enemy.angle += enemy.spin * dt;
  } else if (enemy.kind === 'monarch') {
    enemy.angle += 0.5 * dt;
    const orbit = Math.sin(time * 0.6) * 0.7;
    enemy.vx += ((nx * enemy.speed * 0.4 + -ny * orbit * enemy.speed) - enemy.vx) * Math.min(1, 1.5 * dt);
    enemy.vy += ((ny * enemy.speed * 0.4 + nx * orbit * enemy.speed) - enemy.vy) * Math.min(1, 1.5 * dt);
  }
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.x = Math.max(WALL + enemy.radius, Math.min(ARENA_W - WALL - enemy.radius, enemy.x));
  enemy.y = Math.max(WALL + enemy.radius, Math.min(ARENA_H - WALL - enemy.radius, enemy.y));
}

export function spawnBurst(particles, x, y, color, count, speed, rng) {
  for (let i = 0; i < count; i += 1) {
    const a = rng.angle();
    const s = rng.range(speed * 0.3, speed);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      radius: rng.range(1.5, 4.5),
      color,
      life: rng.range(0.35, 0.8),
      maxLife: 0.8,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2.5 * dt);
    p.vy *= Math.exp(-2.5 * dt);
    if (p.life <= 0) particles.splice(i, 1);
  }
}
