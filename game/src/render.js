// Emberwild renderer: everything the player sees, drawn on one canvas — the
// clearing, its trees and rocks, the survivor, the wolves, the campfire glow,
// the day-night sky, and the HUD. All art is drawn in code; no image files.
import {
  CRAFT, DAY_LENGTH, FIRE, FONT, NIGHT_END, NIGHT_START, PALETTE, PLAYER,
  TORCH, VIEW, WIN_DAYS, WORLD,
} from './config.js';
import { dayFraction, isNight, phaseName } from './world.js';

const TAU = Math.PI * 2;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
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

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#2c2c2c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawTree(ctx, r, t) {
  const sway = Math.sin(t * 0.7 + r.phase) * 2;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(r.x - 4, r.y - 6, 8, 22);
  ctx.fillStyle = PALETTE.treeLeaf;
  ctx.beginPath();
  ctx.arc(r.x + sway, r.y - 22, 24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeLeafLight;
  ctx.beginPath();
  ctx.arc(r.x - 7 + sway, r.y - 30, 14, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(r.x - 9 + sway, r.y - 32, 6, 0, TAU);
  ctx.fill();
}

function drawRock(ctx, r) {
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(r.x - 22, r.y + 10);
  ctx.lineTo(r.x - 12, r.y - 16);
  ctx.lineTo(r.x + 8, r.y - 20);
  ctx.lineTo(r.x + 22, r.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(r.x - 16, r.y + 8);
  ctx.lineTo(r.x - 9, r.y - 12);
  ctx.lineTo(r.x + 6, r.y - 15);
  ctx.lineTo(r.x + 16, r.y + 6);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, r, t) {
  ctx.fillStyle = PALETTE.bush;
  ctx.beginPath();
  ctx.arc(r.x - 10, r.y, 13, 0, TAU);
  ctx.arc(r.x + 10, r.y - 2, 14, 0, TAU);
  ctx.arc(r.x, r.y - 10, 13, 0, TAU);
  ctx.fill();
  if (r.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < r.berries; i += 1) {
      const a = r.phase + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(r.x + Math.cos(a) * 11, r.y - 5 + Math.sin(a) * 7, 3.4, 0, TAU);
      ctx.fill();
    }
  }
  void t;
}

function drawGrassTuft(ctx, r, t) {
  const sway = Math.sin(t * 1.1 + r.phase) * 3;
  ctx.strokeStyle = PALETTE.grassTuft;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = -1; i <= 1; i += 1) {
    ctx.moveTo(r.x + i * 6, r.y + 8);
    ctx.quadraticCurveTo(r.x + i * 6 + sway, r.y - 6, r.x + i * 8 + sway * 1.4, r.y - 12);
  }
  ctx.stroke();
}

function drawCampfire(ctx, s, t) {
  ctx.fillStyle = '#5d4630';
  ctx.beginPath();
  ctx.arc(s.x, s.y + 8, 18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#7a5a38';
  ctx.beginPath();
  ctx.arc(s.x, s.y + 8, 12, 0, TAU);
  ctx.fill();
  const flick = Math.sin(t * 9 + s.phase) * 3 + Math.sin(t * 23 + s.phase) * 1.5;
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 8);
  ctx.quadraticCurveTo(s.x - 14, s.y - 18, s.x, s.y - 30 - flick);
  ctx.quadraticCurveTo(s.x + 14, s.y - 18, s.x + 12, s.y + 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(s.x - 7, s.y + 8);
  ctx.quadraticCurveTo(s.x - 8, s.y - 10, s.x, s.y - 20 - flick);
  ctx.quadraticCurveTo(s.x + 8, s.y - 10, s.x + 7, s.y + 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 2, 5, 0, TAU);
  ctx.fill();
}

function drawWall(ctx, s) {
  ctx.fillStyle = PALETTE.wall;
  roundRect(ctx, s.x - 26, s.y - 14, 52, 28, 6);
  ctx.fill();
  ctx.strokeStyle = '#5d3f1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y - 5);
  ctx.lineTo(s.x + 26, s.y - 5);
  ctx.moveTo(s.x - 26, s.y + 5);
  ctx.lineTo(s.x + 26, s.y + 5);
  ctx.stroke();
}

function drawWolf(ctx, w, t) {
  const bob = Math.sin(t * 6 + w.phase) * 2;
  ctx.fillStyle = w.hurtFlash > 0 ? '#ff8a7a' : PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob, 24, 14, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w.x + 20, w.y - 8 + bob, 11, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + 14, w.y - 16 + bob);
  ctx.lineTo(w.x + 18, w.y - 26 + bob);
  ctx.lineTo(w.x + 22, w.y - 15 + bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(w.x + 23, w.y - 10 + bob, 2.4, 0, TAU);
  ctx.fill();
  // Health pips above the wolf.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(w.x - 16, w.y - 34 + bob, 32, 5);
  ctx.fillStyle = PALETTE.health;
  ctx.fillRect(w.x - 16, w.y - 34 + bob, 32 * clamp(w.hp / 36, 0, 1), 5);
}

function drawPlayer(ctx, p, t) {
  const walk = p.moving ? Math.sin(t * 10) * 4 : 0;
  const flash = p.hurtFlash > 0;
  ctx.fillStyle = flash ? '#ff6b5e' : PALETTE.playerCloak;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 6, 17, 20, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffb3a8' : PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 16, 11, 0, TAU);
  ctx.fill();
  ctx.fillStyle = flash ? '#ff8a6a' : PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 18, 12, Math.PI, 0);
  ctx.lineTo(p.x + 12, p.y - 6);
  ctx.lineTo(p.x - 12, p.y - 6);
  ctx.closePath();
  ctx.fill();
  // Axe, raised while swinging.
  const swing = p.swing > 0 ? (0.38 - p.swing) / 0.38 : 0;
  const ang = -0.6 - swing * 1.8;
  const ax = p.x + p.facing * 20;
  const ay = p.y - 2;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang * p.facing);
  ctx.strokeStyle = '#8a6238';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(p.facing * 18, -14);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(p.facing * 18, -14);
  ctx.lineTo(p.facing * 30, -20);
  ctx.lineTo(p.facing * 28, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  void walk;
  // Torch glow in hand.
  if (p.torch) {
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.arc(p.x - p.facing * 16, p.y - 12, 4 + Math.sin(t * 11) * 1.2, 0, TAU);
    ctx.fill();
  }
}

/** Camera: follows the player, clamped to the world. */
export function cameraFor(state) {
  return {
    x: clamp(state.player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(state.player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function drawWorld(ctx, state, t) {
  const cam = cameraFor(state);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // Ground: two-tone grass with seeded patches.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(cam.x - 4, cam.y - 4, VIEW.width + 8, VIEW.height + 8);
  const rngSeed = state.seed;
  for (let i = 0; i < 90; i += 1) {
    const px = ((i * 373 + rngSeed * 97) % WORLD.width);
    const py = ((i * 911 + rngSeed * 57) % WORLD.height);
    if (px < cam.x - 40 || px > cam.x + VIEW.width + 40 || py < cam.y - 40 || py > cam.y + VIEW.height + 40) continue;
    ctx.fillStyle = i % 3 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.beginPath();
    ctx.ellipse(px, py, 34 + (i % 5) * 6, 20 + (i % 4) * 5, 0, 0, TAU);
    ctx.fill();
  }
  // A dirt clearing at the spawn, so the survivor reads at a glance.
  ctx.fillStyle = PALETTE.dirt;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, 150, 100, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  for (const r of state.resources) {
    if (r.x < cam.x - 60 || r.x > cam.x + VIEW.width + 60 || r.y < cam.y - 60 || r.y > cam.y + VIEW.height + 60) continue;
    if (r.kind === 'tree') drawTree(ctx, r, t);
    else if (r.kind === 'rock') drawRock(ctx, r);
    else if (r.kind === 'bush') drawBush(ctx, r, t);
    else drawGrassTuft(ctx, r, t);
  }
  for (const s of state.structures) {
    if (s.kind === 'campfire') drawCampfire(ctx, s, t);
    else drawWall(ctx, s);
  }
  for (const w of state.wolves) drawWolf(ctx, w, t);
  drawPlayer(ctx, state.player, t);

  // Floating pickup text.
  ctx.textAlign = 'center';
  ctx.font = `bold 15px ${FONT}`;
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  return cam;
}

function drawNight(ctx, state) {
  const f = dayFraction(state);
  let darkness = 0;
  if (f >= NIGHT_START - 0.12 && f < NIGHT_START) darkness = (f - (NIGHT_START - 0.12)) / 0.12 * 0.45;
  else if (f >= NIGHT_START && f < NIGHT_END) darkness = 0.62;
  else if (f >= NIGHT_END) darkness = Math.max(0, 0.62 - ((f - NIGHT_END) / 0.04) * 0.62);
  if (darkness <= 0.01) {
    if (f < 0.08) {
      ctx.fillStyle = PALETTE.dawn;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    } else if (f >= NIGHT_START - 0.12 && f < NIGHT_START) {
      ctx.fillStyle = PALETTE.dusk;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    return;
  }
  // Darkness with holes cut around every light, so fire and torch read.
  const off = document.createElement('canvas');
  off.width = VIEW.width;
  off.height = VIEW.height;
  const octx = off.getContext('2d');
  octx.fillStyle = `rgba(8, 12, 40, ${darkness})`;
  octx.fillRect(0, 0, VIEW.width, VIEW.height);
  octx.globalCompositeOperation = 'destination-out';
  const cam = cameraFor(state);
  const hole = (x, y, r) => {
    const g = octx.createRadialGradient(x - cam.x, y - cam.y, r * 0.2, x - cam.x, y - cam.y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(x - cam.x, y - cam.y, r, 0, TAU);
    octx.fill();
  };
  for (const s of state.structures) if (s.kind === 'campfire') hole(s.x, s.y, FIRE.lightRadius);
  hole(state.player.x, state.player.y, state.player.torch ? TORCH.lightRadius : 90);
  ctx.drawImage(off, 0, 0);
}

function drawHud(ctx, state, ui) {
  const p = state.player;
  // Top-left: day + phase + clock arc.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, 12, 250, 86, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 12, 12, 250, 86, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${state.day} — ${phaseName(state)}`, 24, 38);
  // Sun/moon arc.
  const f = dayFraction(state);
  const ang = Math.PI * (1 - f);
  const sx = 24 + 200 * (1 - f);
  const sy = 86 - Math.sin(ang) * 26;
  ctx.fillStyle = isNight(state) ? '#e8e4c8' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,236,216,0.5)';
  ctx.beginPath();
  ctx.moveTo(24, 86);
  ctx.quadraticCurveTo(124, 52, 224, 86);
  ctx.stroke();
  // Health and hunger bars.
  bar(ctx, 24, 108, 238, 20, state.health / PLAYER.maxHealth, PALETTE.health, `❤ ${Math.ceil(state.health)}`);
  bar(ctx, 24, 134, 238, 20, state.hunger / PLAYER.maxHunger, PALETTE.hunger, `🍖 ${Math.ceil(state.hunger)}`);

  // Top-right: score and objective.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width - 272, 12, 260, 86, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  roundRect(ctx, VIEW.width - 272, 12, 260, 86, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`Score ${state.score}`, VIEW.width - 260, 38);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Wolves slain ${state.wolvesSlain} · Built ${state.built}`, VIEW.width - 260, 62);
  ctx.fillStyle = state.won ? '#9fe870' : PALETTE.text;
  ctx.fillText(state.won ? `Survived ${WIN_DAYS} days — you win!` : `Survive ${WIN_DAYS} nights to win`, VIEW.width - 260, 86);

  // Objective line under the top bars.
  const objective = state.built === 0
    ? 'Gather wood + stone, then press 1 to build a campfire before nightfall'
    : isNight(state)
      ? 'Night! Stay near the fire — wolves fear its light'
      : 'Gather, craft, and be ready: wolves hunt after dusk';
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const ow = ctx.measureText(objective).width + 24;
  roundRect(ctx, (VIEW.width - ow) / 2, 164, ow, 28, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(objective, VIEW.width / 2, 183);

  // Toasts.
  ctx.font = `bold 16px ${FONT}`;
  let ty = 208;
  for (const t of state.toasts) {
    ctx.globalAlpha = clamp(t.life, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const tw = ctx.measureText(t.text).width + 24;
    roundRect(ctx, (VIEW.width - tw) / 2, ty, tw, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(t.text, VIEW.width / 2, ty + 19);
    ty += 34;
  }
  ctx.globalAlpha = 1;

  // Bottom: inventory + crafting.
  const items = [
    ['🪵 Wood', state.inv.wood],
    ['🪨 Stone', state.inv.stone],
    ['🌿 Fibre', state.inv.fibre],
    ['🫐 Berries', state.inv.berries],
    ['🍖 Meat', state.inv.meat],
  ];
  const invW = 150;
  const invX = (VIEW.width - items.length * invW - 4 * 8) / 2;
  const invY = VIEW.height - 126;
  ctx.textAlign = 'left';
  items.forEach(([label, count], i) => {
    const x = invX + i * (invW + 8);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, invY, invW, 44, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(ctx, x, invY, invW, 44, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(label, x + 10, invY + 19);
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(String(count), x + 10, invY + 38);
  });
  // Craft buttons.
  const crafts = [
    ['1', CRAFT.campfire, `Campfire ${CRAFT.campfire.wood}🪵 ${CRAFT.campfire.stone}🪨`],
    ['2', CRAFT.torch, `Torch ${CRAFT.torch.wood}🪵 ${CRAFT.torch.fibre}🌿`],
    ['3', CRAFT.wall, `Log Wall ${CRAFT.wall.wood}🪵`],
  ];
  const cw = 210;
  const cx0 = (VIEW.width - crafts.length * cw - 2 * 8) / 2;
  const cy = VIEW.height - 70;
  crafts.forEach(([key, recipe, label], i) => {
    const x = cx0 + i * (cw + 8);
    const afford = ['wood', 'stone', 'fibre'].every((k) => (state.inv[k] ?? 0) >= (recipe[k] ?? 0));
    ctx.fillStyle = afford ? 'rgba(46, 90, 40, 0.85)' : 'rgba(60, 60, 60, 0.8)';
    roundRect(ctx, x, cy, cw, 44, 8);
    ctx.fill();
    ctx.strokeStyle = afford ? '#9fe870' : PALETTE.panelBorder;
    roundRect(ctx, x, cy, cw, 44, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`[${key}] ${label}`, x + 10, cy + 27);
  });
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('WASD move · Space / Click chop & fight · E gather · Q eat · 1/2/3 craft · R restart', VIEW.width / 2, VIEW.height - 10);

  // Off-screen wolf warnings: red arrows at the screen edge.
  const cam = cameraFor(state);
  ctx.fillStyle = '#ff5346';
  for (const w of state.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    if (sx > -20 && sx < VIEW.width + 20 && sy > -20 && sy < VIEW.height + 20) continue;
    const ex = clamp(sx, 30, VIEW.width - 30);
    const ey = clamp(sy, 110, VIEW.height - 130);
    const a = Math.atan2(sy - ey, sx - ex);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WOLF', ex, ey + 24);
  }

  // Craft panel (opened with C or the craft button row in shots).
  if (ui.craftOpen) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, VIEW.width / 2 - 260, 130, 520, 330, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 2;
    roundRect(ctx, VIEW.width / 2 - 260, 130, 520, 330, 14);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Crafting — Emberwild', VIEW.width / 2, 175);
    ctx.font = `16px ${FONT}`;
    ctx.textAlign = 'left';
    const rows = [
      ['Campfire — 5 Wood + 3 Stone', 'Warmth, light and healing. Wolves fear it.'],
      ['Torch — 2 Wood + 1 Fibre', 'Light that follows you. Wolves keep away.'],
      ['Log Wall — 8 Wood', 'A barrier wolves cannot pass.'],
      ['Eat — Q', 'Berries +26 hunger · Meat +42 hunger.'],
    ];
    rows.forEach(([head, sub], i) => {
      const y = 215 + i * 58;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText(head, VIEW.width / 2 - 230, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.fillText(sub, VIEW.width / 2 - 230, y + 22);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press C or Esc to close · 1 / 2 / 3 to craft', VIEW.width / 2, 440);
  }

  // Message line.
  if (state.message && state.time < state.messageUntil) {
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.message, VIEW.width / 2, 240);
  }
}

function drawTitle(ctx, state, t) {
  drawWorld(ctx, state, t);
  ctx.fillStyle = 'rgba(10, 16, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('EMBERWILD', VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `28px ${FONT}`;
  ctx.fillText('Survive the night. Build the fire. Live to see dawn.', VIEW.width / 2, 258);
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Chop wood · Crack stone · Gather berries · Craft a campfire · Outlast the wolves', VIEW.width / 2, 300);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 250, 350, 500, 150, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  roundRect(ctx, VIEW.width / 2 - 250, 350, 500, 150, 12);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('WASD / Arrows — move', VIEW.width / 2, 385);
  ctx.fillText('Space or Click — chop, gather, fight', VIEW.width / 2, 415);
  ctx.fillText('1 Campfire · 2 Torch · 3 Log Wall · Q Eat · C Crafting', VIEW.width / 2, 445);
  ctx.fillText('Survive 3 nights to win — hunger and wolves are both lethal', VIEW.width / 2, 475);
  const pulse = 0.65 + Math.sin(t * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 570);
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, state, t, won) {
  drawWorld(ctx, state, t);
  ctx.fillStyle = won ? 'rgba(16, 40, 16, 0.72)' : 'rgba(30, 8, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#9fe870' : '#ff6b5e';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(won ? 'YOU SURVIVED!' : 'THE WILD CLAIMS YOU', VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `24px ${FONT}`;
  const nights = state.day - 1;
  ctx.fillText(
    won
      ? `Three dawns seen · ${state.wolvesSlain} wolves driven off · ${state.gathered} resources gathered`
      : `You lasted ${nights} night${nights === 1 ? '' : 's'} · Score ${state.score}`,
    VIEW.width / 2, 300,
  );
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`Final score: ${state.score}`, VIEW.width / 2, 350);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press R to play again', VIEW.width / 2, 420);
}

/** Draw one frame: `screen` is title/play/over/win, `ui` carries panel state. */
export function draw(ctx, state, screen, ui, t) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, t);
    return;
  }
  if (screen === SCREEN_OVER) {
    drawEnd(ctx, state, t, false);
    return;
  }
  if (screen === SCREEN_WIN) {
    drawEnd(ctx, state, t, true);
    return;
  }
  drawWorld(ctx, state, t);
  drawNight(ctx, state);
  drawHud(ctx, state, ui);
}
