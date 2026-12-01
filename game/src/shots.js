// The screenshot scenes behind ?shot=day|night|craft|start. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest thing it needs, chop it, build a
// campfire before dusk, eat when hungry, stand by the fire at night), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { DAY_LENGTH, NIGHT_START, PLAYER, STEP, WOLF } from './config.js';
import { createWorld, isNight, nearestResource, nearestWolf, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;
const KIND_TREE = 'tree';
const KIND_ROCK = 'rock';
const KIND_BUSH = 'bush';
const KIND_GRASS = 'grass';

/** Steer the player one step: move toward (tx,ty), swing when close enough. */
function moveTo(state, tx, ty, swingWhenClose) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const swing = swingWhenClose && d < PLAYER.gatherRange;
  if (d < 8) return { mx: 0, my: 0, swing };
  return { mx: dx / d, my: dy / d, swing };
}

/** One autopilot decision for this tick. */
function autopilot(state) {
  const p = state.player;
  const inv = state.inv;
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const wolf = nearestWolf(state);

  // Night: hold by the fire and swing at anything that comes close.
  if (isNight(state)) {
    if (wolf && wolf.d < PLAYER.swingRange + 30) {
      return moveTo(state, wolf.wolf.x, wolf.wolf.y, true);
    }
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      const d = Math.hypot(p.x - fire.x, p.y - fire.y);
      if (d > 70) return moveTo(state, fire.x, fire.y, false);
      return { mx: 0, my: 0, swing: false };
    }
  }

  // A wolf is close in daylight: fight it if it is in range, else keep working.
  if (wolf && wolf.d < PLAYER.swingRange + 24) {
    return moveTo(state, wolf.wolf.x, wolf.wolf.y, true);
  }

  if (inv.berries > 0 && state.hunger < 65) return { mx: 0, my: 0, swing: false, eat: true };
  if (inv.wood < 5) {
    const found = nearestResource(state, KIND_TREE);
    if (found) return moveTo(state, found.resource.x, found.resource.y, true);
  }
  if (inv.stone < 3) {
    const found = nearestResource(state, KIND_ROCK);
    if (found) return moveTo(state, found.resource.x, found.resource.y, true);
  }
  if (!hasFire) return { mx: 0, my: 0, swing: false, build: 'campfire' };
  if (inv.fibre < 2) {
    const found = nearestResource(state, KIND_GRASS);
    if (found) return moveTo(state, found.resource.x, found.resource.y, true);
  }
  if (inv.berries < 3) {
    const found = nearestResource(state, KIND_BUSH);
    if (found) return moveTo(state, found.resource.x, found.resource.y, true);
  }
  // Stocked for the night: rest by the fire instead of clear-cutting the wood.
  if (inv.wood >= 12 && inv.stone >= 4 && inv.fibre >= 2 && inv.berries >= 3) {
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      const d = Math.hypot(p.x - fire.x, p.y - fire.y);
      if (d > 60) return moveTo(state, fire.x, fire.y, false);
      return { mx: 0, my: 0, swing: false };
    }
  }
  // Stocked: wander to the nearest tree and keep chopping.
  const found = nearestResource(state, KIND_TREE);
  if (found) return moveTo(state, found.resource.x, found.resource.y, true);
  return { mx: 0, my: 0, swing: false };
}

function runFor(state, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, SAMPLE, autopilot(state));
    if (state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw and the UI
 * state (craft panel open or not). Names: start, day, night, craft.
 *
 * Staging rules (v2): every frame must read at contact-sheet size, so the
 * player is never hidden behind the campfire, a gather is caught mid-swing
 * with its "+2 Wood" floater visible, wolves are close enough to read with
 * their HP bars, and a built Log Wall is visible in the craft shot.
 */
export function stageShot(name, world) {
  const fresh = createWorld(7);
  Object.assign(world, fresh);
  if (name === 'night') {
    // Into the first night: fire lit, wolves closing in, torch in hand.
    // Let the pack close in tighter than v1 (300px, not 430), then chase
    // the nearest wolf and freeze the frame on the first axe hit: the wolf
    // flashes bright, its HP bar reads, and a "-12" floater shows the fight.
    runFor(world, NIGHT_START * DAY_LENGTH);
    if (!world.player.torch && world.inv.wood >= 2 && world.inv.fibre >= 1) {
      stepWorld(world, SAMPLE, { build: 'torch' });
    }
    for (let i = 0; i < 20; i += 1) {
      runFor(world, 1);
      const near = world.wolves.filter((w) => Math.hypot(w.x - world.player.x, w.y - world.player.y) < 300).length;
      if (near >= 2 || world.over) break;
    }
    const fire = world.structures.find((s) => s.kind === 'campfire');
    for (let i = 0; i < 60 * 8 && !world.over && isNight(world); i += 1) {
      const wolf = nearestWolf(world);
      if (!wolf) break;
      stepWorld(world, SAMPLE, moveTo(world, wolf.wolf.x, wolf.wolf.y, true));
      const hit = world.wolves.find((w) => w.hurtFlash > 0.1 || w.hp < WOLF.maxHealth);
      if (hit) break;
      // Don't chase the pack out of the firelight.
      if (fire && Math.hypot(world.player.x - fire.x, world.player.y - fire.y) > 320) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, ui: { craftOpen: false } };
  }
  if (name === 'craft') {
    runFor(world, 48);
    // Raise a Log Wall first, so the shot shows a built structure and not
    // just the recipe list. Then walk west so the wall (built at the
    // player's feet, facing east) ends up in the right margin, clear of
    // the crafting panel, with the campfire beside it.
    for (let i = 0; i < 10 && world.inv.wood < 8 && !world.over; i += 1) runFor(world, 2);
    if (world.inv.wood >= 8) {
      for (let i = 0; i < 5; i += 1) stepWorld(world, SAMPLE, { mx: 1, my: 0, swing: false });
      stepWorld(world, SAMPLE, { build: 'wall' });
      const startX = world.player.x;
      for (let i = 0; i < 60 * 4 && !world.over; i += 1) {
        if (world.player.x <= startX - 340) break;
        stepWorld(world, SAMPLE, { mx: -1, my: 0, swing: false });
      }
    }
    return { screen: SCREEN_PLAY, ui: { craftOpen: true } };
  }
  if (name === 'day') {
    runFor(world, 55);
    // Gather finale: walk to a tree well away from the campfire and freeze
    // the frame on a fresh chop, so the player reads in open space (not
    // behind the fire) with the axe up and a "+2 Wood" floater visible.
    const fire = world.structures.find((s) => s.kind === 'campfire');
    let target = null;
    let bestD = Infinity;
    for (const r of world.resources) {
      if (r.kind !== KIND_TREE) continue;
      const dFire = fire ? Math.hypot(r.x - fire.x, r.y - fire.y) : Infinity;
      if (dFire < 220) continue;
      const d = Math.hypot(r.x - world.player.x, r.y - world.player.y);
      if (d < bestD) { bestD = d; target = r; }
    }
    if (!target) {
      const found = nearestResource(world, KIND_TREE);
      target = found ? found.resource : null;
    }
    if (target) {
      const oldFloaters = new Set(world.floaters);
      for (let i = 0; i < 60 * 12 && !world.over; i += 1) {
        stepWorld(world, SAMPLE, moveTo(world, target.x, target.y, true));
        const fresh = world.floaters.find((f) => !oldFloaters.has(f) && f.text.includes('Wood'));
        if (fresh) {
          // Let the axe finish its rise; the floater is still near-full life.
          for (let j = 0; j < 3; j += 1) stepWorld(world, SAMPLE, { mx: 0, my: 0, swing: false });
          break;
        }
        if (!world.resources.includes(target)) {
          const found = nearestResource(world, KIND_TREE);
          target = found ? found.resource : null;
          if (!target) break;
        }
      }
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, ui: { craftOpen: false } };
  }
  // start: a few seconds of dawn, under the title screen.
  runFor(world, 5);
  return { screen: SCREEN_TITLE, ui: { craftOpen: false } };
}

export { SCREEN_OVER, SCREEN_WIN, autopilot };
