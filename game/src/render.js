// NOVA BLOOM — everything the player sees: the neon garden, the Wisp,
// the blooms, the HUD (score on top, lives in a corner, wave number)
// and the menu / pause / game-over screens. One canvas, no images.
import { ARENA_W, ARENA_H, WALL, PALETTE, PLAYER, ENEMIES } from './config.js';

const FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function petal(ctx, x, y, radius, color, angle, petals, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  for (let i = 0; i < petals; i += 1) {
    ctx.rotate((Math.PI * 2) / petals);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.62, radius * 0.34, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground(ctx, state) {
  const g = ctx.createRadialGradient(640, 300, 80, 640, 360, 760);
  g.addColorStop(0, PALETTE.nebulaB);
  g.addColorStop(0.55, PALETTE.nebulaA);
  g.addColorStop(1, PALETTE.space);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  for (const s of state.stars) {
    const a = 0.35 + 0.45 * Math.abs(Math.sin(state.time * s.speed + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = PALETTE.grid;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  for (let x = WALL + 80; x < ARENA_W - WALL; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, WALL);
    ctx.lineTo(x, ARENA_H - WALL);
    ctx.stroke();
  }
  for (let y = WALL + 80; y < ARENA_H - WALL; y += 80) {
    ctx.beginPath();
    ctx.moveTo(WALL, y);
    ctx.lineTo(ARENA_W - WALL, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Arena wall: a glowing frame the eye can trust.
  ctx.strokeStyle = '#2c3a7d';
  ctx.lineWidth = 3;
  ctx.strokeRect(WALL, WALL, ARENA_W - WALL * 2, ARENA_H - WALL * 2);
  ctx.strokeStyle = 'rgba(95, 247, 232, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(WALL + 4, WALL + 4, ARENA_W - WALL * 2 - 8, ARENA_H - WALL * 2 - 8);
}

function drawPlayer(ctx, player, state) {
  if (state.phase === 'gameover') return;
  const blink = player.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(player.x, player.y);
  // Trail of fading light behind the Wisp.
  player.trail.forEach((t, i) => {
    ctx.globalAlpha = (1 - i / player.trail.length) * 0.25;
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(t.x - player.x, t.y - player.y, player.radius * (1 - i / player.trail.length) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  if (player.shield) {
    ctx.strokeStyle = '#6fd8ff';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(state.time * 6);
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.rotate(player.angle);
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 22;
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.moveTo(player.radius + 8, 0);
  ctx.lineTo(-player.radius * 0.8, player.radius * 0.75);
  ctx.lineTo(-player.radius * 0.35, 0);
  ctx.lineTo(-player.radius * 0.8, -player.radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(2, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dash recharge, a thin ring under the ship.
  if (player.dashCooldown > 0) {
    const frac = 1 - player.dashCooldown / PLAYER.dashCooldown;
    ctx.save();
    ctx.strokeStyle = 'rgba(234, 242, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 18, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx, e, state) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  const color = flash ? '#ffffff' : e.color;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 16;
  if (e.kind === 'sprout') {
    petal(ctx, 0, 0, e.radius, color, e.wobble * 0.4, 5, 14);
    ctx.fillStyle = '#2a0a24';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'dart') {
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.globalAlpha = e.telegraph > 0 ? 0.6 + 0.4 * Math.sin(state.time * 30) : 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(e.radius + 6, 0);
    ctx.lineTo(-e.radius, e.radius * 0.7);
    ctx.lineTo(-e.radius * 0.4, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (e.kind === 'spinner') {
    petal(ctx, 0, 0, e.radius, color, e.angle, 6, 14);
    ctx.fillStyle = '#160b2e';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'splitter') {
    petal(ctx, 0, 0, e.radius, color, e.angle * 0.5, 4, 14);
    petal(ctx, 0, 0, e.radius * 0.62, '#eaffb0', -e.angle * 0.5, 4, 10);
    ctx.fillStyle = '#12240a';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'monarch') {
    petal(ctx, 0, 0, e.radius, color, e.angle, 8, 26);
    petal(ctx, 0, 0, e.radius * 0.66, PALETTE.gold, -e.angle, 8, 20);
    ctx.fillStyle = '#2e0713';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-10, -4, 4, 0, Math.PI * 2);
    ctx.arc(10, -4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (e.hp < e.maxHp && !e.isBoss) {
    const w = e.radius * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 4);
    ctx.fillStyle = e.color;
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 4);
  }
}

function drawHud(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Score, dead centre on top — the first thing a screenshot must show.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 34px ${FONT}`;
  ctx.shadowColor = 'rgba(95,247,232,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(state.score).padStart(6, '0'), ARENA_W / 2, 52);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`BEST ${Math.max(state.best, state.score)}`, ARENA_W / 2, 78);

  // Combo meter under the score.
  if (state.multiplier > 1 && state.comboTimer > 0) {
    const frac = state.comboTimer / 2.5;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(`COMBO x${state.multiplier}`, ARENA_W / 2, 106);
    ctx.fillStyle = 'rgba(255,215,94,0.35)';
    ctx.fillRect(ARENA_W / 2 - 60, 120, 120, 5);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(ARENA_W / 2 - 60, 120, 120 * frac, 5);
  }

  // Wave number, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(`WAVE ${Math.max(1, state.wave)}`, WALL + 18, 50);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 13px ${FONT}`;
  const left = state.enemies.length + state.spawnQueue.length;
  ctx.fillText(state.phase === 'playing' ? `${left} BLOOM${left === 1 ? '' : 'S'} LEFT` : 'NOVA BLOOM', WALL + 18, 74);

  // Lives, top right, as hearts.
  ctx.textAlign = 'right';
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('LIVES', ARENA_W - WALL - 18, 50);
  for (let i = 0; i < PLAYER.maxLives; i += 1) {
    // Filled hearts read left to right, the row staying right-aligned.
    const x = ARENA_W - WALL - 30 - (PLAYER.maxLives - 1 - i) * 30;
    const y = 76;
    ctx.fillStyle = i < state.lives ? PALETTE.heart : 'rgba(255,93,122,0.22)';
    ctx.beginPath();
    ctx.arc(x - 5, y - 3, 6, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 3, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 1);
    ctx.lineTo(x + 10, y - 1);
    ctx.lineTo(x, y + 10);
    ctx.closePath();
    ctx.fill();
  }

  // Active power-up timers, bottom left.
  const timers = [];
  const p = state.player;
  if (p.rapidTimer > 0) timers.push(['RAPID', p.rapidTimer, '#ffd75e']);
  if (p.spreadTimer > 0) timers.push(['SPREAD', p.spreadTimer, '#ff9de2']);
  if (p.magnetTimer > 0) timers.push(['MAGNET', p.magnetTimer, '#9dff57']);
  if (p.shield) timers.push(['SHIELD', 0, '#6fd8ff']);
  ctx.textAlign = 'left';
  timers.forEach(([label, secs, color], i) => {
    const y = ARENA_H - WALL - 16 - i * 22;
    ctx.fillStyle = color;
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(secs > 0 ? `${label} ${Math.ceil(secs)}s` : label, WALL + 18, y);
  });

  // Dash hint, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = p.dashCooldown > 0 ? PALETTE.dim : PALETTE.player;
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText(p.dashCooldown > 0 ? 'DASH …' : 'SHIFT — DASH', ARENA_W - WALL - 18, ARENA_H - WALL - 16);

  // Boss health bar, under the score.
  if (state.boss) {
    const b = state.boss;
    const w = 420;
    const x = ARENA_W / 2 - w / 2;
    const y = 132;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.boss;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText('BLOOM MONARCH', ARENA_W / 2, y - 12);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    rr(ctx, x, y, w, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.boss;
    rr(ctx, x, y, Math.max(4, w * (b.hp / b.maxHp)), 12, 6);
    ctx.fill();
  }
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = `800 16px ${FONT}`;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const b = state.banner;
  const appear = Math.min(1, (2.6 - b.t) * 4);
  ctx.save();
  ctx.globalAlpha = Math.min(1, appear) * Math.min(1, b.t * 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 54px ${FONT}`;
  ctx.shadowColor = 'rgba(95,247,232,0.9)';
  ctx.shadowBlur = 26;
  ctx.fillText(b.title, ARENA_W / 2, ARENA_H / 2 - 60);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(b.sub, ARENA_W / 2, ARENA_H / 2 - 16);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7, 9, 26, 0.82)';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(95, 247, 232, 0.45)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
}

function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  panel(ctx, 290, 92, 700, 536);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.player;
  ctx.font = `800 64px ${FONT}`;
  ctx.shadowColor = 'rgba(95,247,232,0.9)';
  ctx.shadowBlur = 30;
  ctx.fillText('NOVA BLOOM', 640, 178);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 21px ${FONT}`;
  ctx.fillText('A NEON ARENA ARCADE — ONE WISP AGAINST THE GARDEN', 640, 216);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 19px ${FONT}`;
  const lines = [
    'Move with WASD or the arrow keys. Aim with the mouse.',
    'Hold click or SPACE to fire. SHIFT dashes through danger.',
    'Chain kills to raise your COMBO multiplier — up to x8.',
    'Graze a thorn orb without touching it for +25 bonus.',
    'Catch falling petals: shield, rapid fire, triple shot, magnet.',
    'Every 5th wave the BLOOM MONARCH rises. Beat it for +1000.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 262 + i * 30));
  ctx.fillStyle = PALETTE.player;
  ctx.font = `800 26px ${FONT}`;
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY', 640, 478);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(`BEST SCORE  ${Math.max(state.best, 0)}`, 640, 520);
  ctx.fillText('P — PAUSE      M — SOUND      R — RESTART', 640, 552);
  ctx.fillText('WASD move · MOUSE aim · CLICK / SPACE fire · SHIFT dash', 640, 584);
}

function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('Press P to keep playing', 640, 380);
  void state;
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10, 4, 12, 0.62)';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  panel(ctx, 330, 118, 620, 484);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d7a';
  ctx.font = `800 60px ${FONT}`;
  ctx.shadowColor = 'rgba(255,93,122,0.8)';
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', 640, 200);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(state.overReason || 'The garden claims another Wisp', 640, 238);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('FINAL SCORE', 640, 296);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(String(state.score), 640, 362);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 20px ${FONT}`;
  const acc = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  ctx.fillText(`WAVE ${state.wave}   ·   ${state.kills} BLOOMS DOWN   ·   ${state.grazes} GRAZES   ·   ${acc}% HITS`, 640, 416);
  const isBest = state.score > 0 && state.score >= state.best;
  ctx.fillStyle = isBest ? PALETTE.gold : PALETTE.dim;
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${state.best}`, 640, 458);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.player;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('PRESS R TO PLAY AGAIN — INSTANT RESTART', 640, 522);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('ENTER also restarts', 640, 556);
}

export function draw(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, state);

  for (const p of state.pickups) {
    const blink = p.life < 3 && Math.floor(state.time * 8) % 2 === 0;
    if (blink) continue;
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(state.time * 3 + p.x) * 3);
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0a18';
    ctx.font = `800 ${p.kind === 'heart' ? 15 : 12}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'heart' ? '♥' : p.kind === 'shield' ? 'S' : p.kind[0].toUpperCase(), 0, 1);
    ctx.restore();
  }

  for (const e of state.enemies) drawEnemy(ctx, e, state);

  ctx.fillStyle = PALETTE.bullet;
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 10;
  for (const b of state.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.orb;
  ctx.shadowColor = PALETTE.orb;
  ctx.shadowBlur = 14;
  for (const o of state.orbs) {
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(o.x, o.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.orb;
  }
  ctx.shadowBlur = 0;

  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawPlayer(ctx, state.player, state);
  drawFloaters(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);

  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx, state);
  if (state.phase === 'gameover') drawGameOver(ctx, state);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 80, 110, ${state.flash * 0.55})`;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }
  ctx.restore();
}

export { ENEMIES };
