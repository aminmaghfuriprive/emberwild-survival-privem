// Emberwild entry point: the game loop, screen flow, and the ?shot= scenes
// used for the screenshots. The simulation runs on a fixed 60 Hz step; the
// renderer draws the world, the night and the HUD every frame.
import { STEP, VIEW } from './config.js';
import { createWorld, stepWorld, EVENT_OVER, EVENT_WIN } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const input = createInput(canvas);
const audio = createAudio();
let world = createWorld(7);
let screen = SCREEN_TITLE;
let ui = { craftOpen: false };
let lastTime = performance.now();
let acc = 0;
let shotMode = false;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  shotMode = true;
  const staged = stageShot(shot, world);
  screen = staged.screen;
  ui = staged.ui;
  draw(ctx, world, screen, ui, world.time);
  window.__shotReady = true;
}

function restart() {
  world = createWorld(7);
  screen = SCREEN_PLAY;
  ui = { craftOpen: false };
}

function frame(now) {
  if (shotMode) return;
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  // --- screen flow keys ---
  if (input.consume('Enter') || input.consume('MouseSwing')) {
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      audio.craft();
    }
  }
  if (input.consume('KeyR') && (screen === SCREEN_OVER || screen === SCREEN_WIN)) restart();
  if (input.consume('KeyC') && screen === SCREEN_PLAY) ui.craftOpen = !ui.craftOpen;
  if (input.consume('Escape')) ui.craftOpen = false;
  if (screen === SCREEN_TITLE && input.consume('Space')) screen = SCREEN_PLAY;

  if (screen === SCREEN_PLAY && !ui.craftOpen) {
    const prevWood = world.inv.wood + world.inv.stone + world.inv.fibre + world.inv.berries;
    const prevHealth = world.health;
    const prevWolves = world.wolves.length;
    const sim = { mx: input.mx, my: input.my, swing: false, build: null, eat: false };
    if (input.consume('Space') || input.consume('MouseSwing')) sim.swing = true;
    if (input.consume('KeyE')) sim.swing = true;
    if (input.consume('KeyQ')) sim.eat = true;
    if (input.consume('Digit1')) sim.build = 'campfire';
    if (input.consume('Digit2')) sim.build = 'torch';
    if (input.consume('Digit3')) sim.build = 'wall';
    acc += dt;
    let events = 0;
    while (acc >= STEP) {
      events |= stepWorld(world, STEP, sim);
      sim.swing = false;
      sim.build = null;
      sim.eat = false;
      acc -= STEP;
    }
    const nowTotal = world.inv.wood + world.inv.stone + world.inv.fibre + world.inv.berries;
    if (nowTotal > prevWood) audio.pickup();
    if (world.health < prevHealth - 0.5) audio.hurt();
    if (world.wolves.length > prevWolves) audio.wolf();
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      status.textContent = `Game over. Score ${world.score}. Press R to play again.`;
    } else if (events & EVENT_WIN) {
      world.winShown = true;
      screen = SCREEN_WIN;
      audio.win();
      status.textContent = `You survived ${3} days! Score ${world.score}. Press R to play again.`;
    }
  }
  if (screen === SCREEN_PLAY && ui.craftOpen) {
    if (input.consume('Digit1')) stepWorld(world, STEP, { build: 'campfire' });
    if (input.consume('Digit2')) stepWorld(world, STEP, { build: 'torch' });
    if (input.consume('Digit3')) stepWorld(world, STEP, { build: 'wall' });
  }

  draw(ctx, world, screen, ui, world.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
