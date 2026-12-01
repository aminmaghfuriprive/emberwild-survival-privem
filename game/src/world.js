// Emberwild world: the whole simulation, no DOM in here, so the same code runs
// in a browser and in a headless Node check. A world is a clearing with trees
// to chop, rocks to crack, berry bushes and grass to gather; a survivor who
// gets hungry, cold and hunted; and wolves that come out at night.
import {
  CRAFT, DAY_LENGTH, FIRE, FOOD, NIGHT_END, NIGHT_START, PLAYER,
  RESOURCE, TORCH, WIN_DAYS, WOLF, WORLD,
} from './config.js';
import { createRandom } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(seed = 7) {
  const rng = createRandom(seed);
  const state = {
    seed,
    time: 0, // seconds since the run started
    day: 1,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    score: 0,
    gathered: 0,
    chopped: 0,
    wolvesSlain: 0,
    built: 0,
    over: false,
    won: false,
    winShown: false,
    message: '',
    messageUntil: 0,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      facing: 1, moving: false, swing: 0, swingAt: null,
      torch: false, hurtFlash: 0,
    },
    inv: { wood: 0, stone: 0, fibre: 0, berries: 0, meat: 0 },
    resources: [],
    wolves: [],
    structures: [],
    floaters: [],
    toasts: [],
  };
  scatter(state, rng);
  return state;
}

/** Fill the clearing with resources, away from the centre spawn. */
function scatter(state, rng) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const place = (kind, count, minR, maxR) => {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries += 1) {
        x = 90 + rng() * (WORLD.width - 180);
        y = 90 + rng() * (WORLD.height - 180);
        if (dist(x, y, cx, cy) > 130) break;
      }
      const base = { kind, x, y, id: state.resources.length, phase: rng() * TAU };
      if (kind === KIND_TREE) state.resources.push({ ...base, hits: RESOURCE.treeHits, radius: 26 });
      else if (kind === KIND_ROCK) state.resources.push({ ...base, hits: RESOURCE.rockHits, radius: 24 });
      else if (kind === KIND_BUSH) state.resources.push({ ...base, hits: 99, berries: RESOURCE.bushBerries, regrow: 0, radius: 24 });
      else state.resources.push({ ...base, hits: 1, radius: 16 });
    }
  };
  place(KIND_TREE, 46, 0, 0);
  place(KIND_ROCK, 26, 0, 0);
  place(KIND_BUSH, 20, 0, 0);
  place(KIND_GRASS, 34, 0, 0);
}

/** Fraction of the current day, 0 at dawn. */
export function dayFraction(state) {
  return (state.time % DAY_LENGTH) / DAY_LENGTH;
}

export function isNight(state) {
  const f = dayFraction(state);
  return f >= NIGHT_START && f < NIGHT_END;
}

export function phaseName(state) {
  const f = dayFraction(state);
  if (f < 0.08) return 'Dawn';
  if (f < NIGHT_START - 0.12) return 'Day';
  if (f < NIGHT_START) return 'Dusk';
  if (f < NIGHT_END) return 'Night';
  return 'Deep Night';
}

function addFloater(state, x, y, text, colour) {
  state.floaters.push({ x, y, text, colour, life: 1.1 });
}

function addToast(state, text) {
  state.toasts.push({ text, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function say(state, text) {
  state.message = text;
  state.messageUntil = state.time + 3.5;
}

function nearestResource(state, kind) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (kind && r.kind !== kind) continue;
    if (r.kind === KIND_BUSH && r.berries <= 0) continue;
    const d = dist(p.x, p.y, r.x, r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best === null ? null : { resource: best, d: bestD };
}

function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best === null ? null : { wolf: best, d: bestD };
}

/** Wolves arrive after dusk: one pack a night, bigger each day survived. */
function spawnWolves(state) {
  const count = WOLF.basePack + (state.day - 1) * WOLF.perDay;
  const rng = createRandom(state.seed * 1000 + state.day * 77 + 5);
  for (let i = 0; i < count; i += 1) {
    const edge = Math.floor(rng() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = rng() * WORLD.width; y = 60; }
    else if (edge === 1) { x = rng() * WORLD.width; y = WORLD.height - 60; }
    else if (edge === 2) { x = 60; y = rng() * WORLD.height; }
    else { x = WORLD.width - 60; y = rng() * WORLD.height; }
    state.wolves.push({ x, y, hp: WOLF.maxHealth, biteAt: 0, hurtFlash: 0, phase: rng() * TAU });
  }
  addToast(state, `Night ${state.day}: wolves are hunting! Stay by the fire!`);
}

function canAfford(state, recipe) {
  return Object.entries(recipe).every(([key, need]) => (state.inv[key] ?? 0) >= need);
}

function pay(state, recipe) {
  for (const [key, need] of Object.entries(recipe)) state.inv[key] -= need;
}

export function craftCost(kind) {
  return CRAFT[kind];
}

/** Try to build `kind` at the player's feet. Returns true when built. */
export function tryBuild(state, kind) {
  const recipe = CRAFT[kind];
  if (!recipe) return false;
  const cost = { wood: recipe.wood ?? 0, stone: recipe.stone ?? 0, fibre: recipe.fibre ?? 0 };
  if (!canAfford(state, cost)) {
    const missing = Object.entries(cost).filter(([, n]) => n > 0)
      .map(([k, n]) => `${n} ${k}`).join(' + ');
    say(state, `Need ${missing} for a ${recipe.label}`);
    return false;
  }
  pay(state, cost);
  const p = state.player;
  if (kind === 'torch') {
    p.torch = true;
    addToast(state, 'Torch lit — wolves keep their distance');
  } else if (kind === 'campfire') {
    state.structures.push({ kind: 'campfire', x: p.x + 46 * p.facing, y: p.y + 30, lit: true, phase: state.time });
    addToast(state, 'Campfire built — warmth and safety');
  } else if (kind === 'wall') {
    state.structures.push({ kind: 'wall', x: p.x + 60 * p.facing, y: p.y, lit: false, phase: state.time });
    addToast(state, 'Log wall raised — wolves cannot pass');
  }
  state.built += 1;
  state.score += 15;
  return true;
}

export function eatFood(state) {
  if (state.inv.berries > 0) {
    state.inv.berries -= 1;
    state.hunger = clamp(state.hunger + FOOD.berryHunger, 0, PLAYER.maxHunger);
    state.health = clamp(state.health + FOOD.berryHealth, 0, PLAYER.maxHealth);
    addFloater(state, state.player.x, state.player.y - 34, '+Berries', '#ff7d7d');
    return true;
  }
  if (state.inv.meat > 0) {
    state.inv.meat -= 1;
    state.hunger = clamp(state.hunger + FOOD.meatHunger, 0, PLAYER.maxHunger);
    state.health = clamp(state.health + FOOD.meatHealth, 0, PLAYER.maxHealth);
    addFloater(state, state.player.x, state.player.y - 34, '+Meat', '#ff7d7d');
    return true;
  }
  say(state, 'Nothing to eat — gather berries from the bushes');
  return false;
}

/**
 * One fixed simulation step. `input` is { mx, my, swing, build, eat } where
 * mx/my is a -1..1 move vector, swing an axe chop/attack, build a craft kind
 * ('campfire' | 'torch' | 'wall') and eat a request to eat. Returns an event
 * bitmask (EVENT_OVER / EVENT_WIN).
 */
export function stepWorld(state, dt, input = {}) {
  if (state.over) return EVENT_OVER;
  const prevFraction = dayFraction(state);
  state.time += dt;
  const p = state.player;
  const wasNight = prevFraction >= NIGHT_START && prevFraction < NIGHT_END;
  const nightNow = isNight(state);
  if (!wasNight && nightNow) spawnWolves(state);
  if (Math.floor(state.time / DAY_LENGTH) + 1 > state.day) {
    state.day = Math.floor(state.time / DAY_LENGTH) + 1;
    state.score += 100;
    addToast(state, `Day ${state.day} — you survived the night! (+100)`);
    if (state.day > WIN_DAYS && !state.won) {
      state.won = true;
      addToast(state, `You survived ${WIN_DAYS} days — Emberwild is yours!`);
    }
  }

  // --- movement ---
  const mx = input.mx ?? 0;
  const my = input.my ?? 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.05;
  if (p.moving) {
    const nx = mx / (len || 1);
    const ny = my / (len || 1);
    p.x = clamp(p.x + nx * PLAYER.speed * dt, 24, WORLD.width - 24);
    p.y = clamp(p.y + ny * PLAYER.speed * dt, 24, WORLD.height - 24);
    if (Math.abs(nx) > 0.2) p.facing = nx > 0 ? 1 : -1;
  }
  // Walls block the player: a soft push-out.
  for (const s of state.structures) {
    if (s.kind !== 'wall') continue;
    const d = dist(p.x, p.y, s.x, s.y);
    if (d < 46 && d > 0.01) {
      p.x = s.x + ((p.x - s.x) / d) * 46;
      p.y = s.y + ((p.y - s.y) / d) * 46;
    }
  }

  // --- hunger, warmth, health ---
  state.hunger = clamp(state.hunger - PLAYER.hungerDrain * dt, 0, PLAYER.maxHunger);
  let nearFire = false;
  for (const s of state.structures) {
    if (s.kind === 'campfire' && dist(p.x, p.y, s.x, s.y) < FIRE.healRadius) nearFire = true;
  }
  if (state.hunger <= 0) {
    state.health -= PLAYER.starveDamage * dt;
  } else if (nearFire) {
    state.health = clamp(state.health + PLAYER.firesideHeal * dt, 0, PLAYER.maxHealth);
  } else if (state.hunger > 50) {
    state.health = clamp(state.health + PLAYER.fedHeal * dt, 0, PLAYER.maxHealth);
  }
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // --- actions ---
  if (p.swing > 0) p.swing -= dt;
  if (input.eat) eatFood(state);
  if (input.build) tryBuild(state, input.build);
  if (input.swing && p.swing <= 0) {
    p.swing = PLAYER.swingCooldown;
    p.swingAt = { x: p.x + 52 * p.facing, y: p.y };
    swingAt(state);
  }

  // --- wolves ---
  for (const w of state.wolves) {
    if (w.hurtFlash > 0) w.hurtFlash -= dt;
    let tx = p.x;
    let ty = p.y;
    // Fear of fire: skirt around lit campfires and torches.
    for (const s of state.structures) {
      if (s.kind === 'campfire') {
        const d = dist(w.x, w.y, s.x, s.y);
        if (d < WOLF.fireFear) {
          tx = w.x + (w.x - s.x);
          ty = w.y + (w.y - s.y);
        }
      }
    }
    if (p.torch) {
      const d = dist(w.x, w.y, p.x, p.y);
      if (d < WOLF.torchFear) {
        tx = w.x + (w.x - p.x);
        ty = w.y + (w.y - p.y);
      }
    }
    // Walls block wolves.
    let blocked = false;
    for (const s of state.structures) {
      if (s.kind === 'wall' && dist(w.x, w.y, s.x, s.y) < 52) blocked = true;
    }
    const dx = tx - w.x;
    const dy = ty - w.y;
    const d = Math.hypot(dx, dy);
    if (d > 1 && !blocked) {
      w.x += (dx / d) * WOLF.speed * dt;
      w.y += (dy / d) * WOLF.speed * dt;
    }
    w.x = clamp(w.x, 20, WORLD.width - 20);
    w.y = clamp(w.y, 20, WORLD.height - 20);
    const pd = dist(w.x, w.y, p.x, p.y);
    if (pd < PLAYER.radius + WOLF.radius + 2 && state.time - w.biteAt > WOLF.biteCooldown) {
      w.biteAt = state.time;
      state.health -= WOLF.biteDamage;
      p.hurtFlash = 0.4;
      addFloater(state, p.x, p.y - 34, `-${WOLF.biteDamage} HP`, '#ff5346');
      if (state.health <= 0) {
        state.health = 0;
        state.over = true;
        return EVENT_OVER;
      }
    }
  }

  // --- berry regrowth ---
  for (const r of state.resources) {
    if (r.kind === KIND_BUSH && r.berries < RESOURCE.bushBerries) {
      r.regrow += dt;
      if (r.regrow >= RESOURCE.bushRegrow) {
        r.berries = RESOURCE.bushBerries;
        r.regrow = 0;
      }
    }
  }

  // --- floaters and toasts age out ---
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= 22 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);
  return state.won && !state.winShown ? EVENT_WIN : 0;
}

/** An axe swing: chop the nearest resource in range, or hit a wolf. */
function swingAt(state) {
  const p = state.player;
  const wolfHit = nearestWolf(state);
  if (wolfHit && wolfHit.d < PLAYER.swingRange + WOLF.radius) {
    const w = wolfHit.wolf;
    w.hp -= PLAYER.axeDamage;
    w.hurtFlash = 0.25;
    addFloater(state, w.x, w.y - 30, `-${PLAYER.axeDamage}`, '#ffd23e');
    if (w.hp <= 0) {
      state.wolves = state.wolves.filter((other) => other !== w);
      state.inv.meat += 1;
      state.wolvesSlain += 1;
      state.score += 25;
      addToast(state, 'Wolf driven off! +1 Meat (+25)');
      addFloater(state, w.x, w.y - 30, '+1 Meat', '#ff9d5c');
    }
    return;
  }
  const found = nearestResource(state, null);
  if (!found || found.d > PLAYER.gatherRange) return;
  const r = found.resource;
  if (r.kind === KIND_TREE) {
    r.hits -= 1;
    state.inv.wood += RESOURCE.treeWood;
    state.gathered += RESOURCE.treeWood;
    state.chopped += 1;
    state.score += 2;
    addFloater(state, r.x, r.y - 40, `+${RESOURCE.treeWood} Wood`, '#c9e39a');
    if (r.hits <= 0) state.resources = state.resources.filter((other) => other !== r);
  } else if (r.kind === KIND_ROCK) {
    r.hits -= 1;
    state.inv.stone += RESOURCE.rockStone;
    state.gathered += RESOURCE.rockStone;
    state.score += 2;
    addFloater(state, r.x, r.y - 40, `+${RESOURCE.rockStone} Stone`, '#cfd4da');
    if (r.hits <= 0) state.resources = state.resources.filter((other) => other !== r);
  } else if (r.kind === KIND_BUSH) {
    if (r.berries > 0) {
      state.inv.berries += r.berries;
      state.gathered += r.berries;
      state.score += 3;
      addFloater(state, r.x, r.y - 40, `+${r.berries} Berries`, '#ff8fa3');
      r.berries = 0;
      r.regrow = 0;
    }
  } else if (r.kind === KIND_GRASS) {
    state.inv.fibre += RESOURCE.grassFibre;
    state.gathered += RESOURCE.grassFibre;
    state.score += 1;
    addFloater(state, r.x, r.y - 30, `+${RESOURCE.grassFibre} Fibre`, '#d8e89a');
    state.resources = state.resources.filter((other) => other !== r);
  }
}

export { nearestResource, nearestWolf };
