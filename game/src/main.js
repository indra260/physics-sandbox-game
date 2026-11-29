// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one, scaled by
// the slow-mo toggle), and the renderer paints what is there. The game moves
// between a title screen and play; the HUD, toolbar and bottom bar are drawn
// on the same canvas so a screenshot always shows the whole game.
//
// ?seed=N fixes the layout seed. ?shot=1|2|3|4 (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261129;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();
const random = createRandom(seed);

function sizeCanvas() {
  return { w: window.innerWidth, h: window.innerHeight };
}

const { w, h } = sizeCanvas();
const world = createWorld(w, h, random);
const renderer = createRenderer(canvas);
renderer.resize(w, h);

const ui = {
  tool: 'move',
  material: 'wood',
  ghost: null,
  ghostAngle: 0,
  hoverTool: null,
  soundOn: true,
  screen: 'title',
  layout: { toolsTop: 60, materialY: 0 },
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

world.best = readBest();

function runShot(name) {
  const scene = stageShot(name, world);
  ui.screen = 'play';
  let painted = 0;
  function paint() {
    ui.layout = renderer.draw(world, ui, scene.screen, world.best) || ui.layout;
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, ui, sound);
  let accumulator = 0;
  let last = performance.now();
  let announcedClear = false;

  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const wNow = window.innerWidth, hNow = window.innerHeight;
    if (wNow !== world.width || hNow !== world.height) {
      world.resize(wNow, hNow);
      renderer.resize(wNow, hNow);
    }
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * world.engine.timeScale;
    last = now;
    if (ui.screen === 'play') {
      while (accumulator >= STEP) {
        const events = world.step(STEP);
        for (const ev of events) {
          if (ev.type === 'hit') sound.thud(ev.power);
          else if (ev.type === 'boom' || ev.type === 'detonate') sound.boom();
        }
        accumulator -= STEP;
      }
      if (world.cleared && !announcedClear) {
        announcedClear = true;
        sound.fanfare();
        announce(`Challenge clear! Score ${world.score}.`);
        saveBest(world.best);
      }
      if (!world.cleared) announcedClear = false;
    }
    ui.layout = renderer.draw(world, ui, ui.screen, world.best) || ui.layout;
  }

  window.addEventListener('resize', () => {
    world.resize(window.innerWidth, window.innerHeight);
    renderer.resize(window.innerWidth, window.innerHeight);
  });

  announce('Tumbleworks. Pick a part on the left, click to place it, drag to move it.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
