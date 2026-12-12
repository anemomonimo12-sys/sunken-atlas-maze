// Boot and the one loop for The Sunken Atlas. Screens: title, play, paused, hall cleared,
// victory. ?seed=N fixes every maze; ?shot=cover|play|gate|win stages a real played moment
// for a screenshot and sets window.__shotReady once it has painted twice.
import { BEST_KEY, STEP_SECONDS, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { LEVELS } from './levels.js';
import { buttonAtPoint, createPanel } from './panel.js';
import { createRandom } from './random.js';
import { cellAtPoint, createRenderer } from './render.js';
import { createScreens, SCREEN_CLEAR, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './screens.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_BUMP, EVENT_CLEAR, EVENT_FLASK, EVENT_GATE, EVENT_GEM, EVENT_KEY, EVENT_SHRINE, EVENT_STEP, EVENT_WISP } from './world.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas, random);
const panel = createPanel(renderer.context, renderer);
const screens = createScreens(renderer.context, renderer);
const audio = createAudio();

function fitStage() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window: best lasts this visit */ }
}

let best = readBest();
let screen = SCREEN_TITLE;
world.resetRun();

function paint(now) {
  renderer.drawHall(world.state, { gateOpen: world.gateOpen(), compass: world.compassTarget(), now });
  panel.drawPanel(world.state, { objective: world.objective(), muted: audio.muted, now });
  screens.drawScreen(screen, world.state, best);
}

function playEventSounds() {
  for (const event of world.drainEvents()) {
    if (event === EVENT_STEP) audio.footstep();
    else if (event === EVENT_BUMP) audio.bump();
    else if (event === EVENT_GEM) audio.gem();
    else if (event === EVENT_KEY) audio.key();
    else if (event === EVENT_FLASK) audio.flask();
    else if (event === EVENT_GATE) audio.gateOpen();
    else if (event === EVENT_WISP) audio.wispHit();
    else if (event === EVENT_SHRINE) audio.shrine();
    else if (event === EVENT_CLEAR) {
      if (world.state.levelIndex >= LEVELS.length - 1) audio.victory();
      else audio.levelClear();
    }
  }
}

function announce() {
  const state = world.state;
  status.textContent = `${state.level.name}. ${world.objective()}. `
    + `${state.keysHeld} of ${state.level.keys} keys, ${state.levelMoves} moves.`;
}

function confirm() {
  audio.unlock();
  if (screen === SCREEN_TITLE) {
    world.resetRun();
    screen = SCREEN_PLAY;
  } else if (screen === SCREEN_CLEAR) {
    world.startLevel(world.state.levelIndex + 1);
    screen = SCREEN_PLAY;
  } else if (screen === SCREEN_VICTORY) {
    world.resetRun();
    screen = SCREEN_PLAY;
  } else if (screen === SCREEN_PAUSED) {
    screen = SCREEN_PLAY;
  }
  announce();
}

function restartHall() {
  const scoreBefore = world.state.score;
  world.startLevel(world.state.levelIndex);
  world.state.score = Math.max(0, scoreBefore - 250);
  screen = SCREEN_PLAY;
  announce();
}

function handleAction(action) {
  if (action === ACTION_CONFIRM) confirm();
  else if (action === ACTION_PAUSE) {
    if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  } else if (action === ACTION_RESTART && screen !== SCREEN_TITLE) restartHall();
  else if (action === ACTION_MUTE) audio.toggleMute();
  else if (action === ACTION_HELP) screen = SCREEN_TITLE;
}

function handleClick(point) {
  audio.unlock();
  const button = buttonAtPoint(point);
  if (button) {
    if (button.id === 'pause') handleAction(ACTION_PAUSE);
    else if (button.id === 'restart' && screen !== SCREEN_TITLE) restartHall();
    else if (button.id === 'sound') audio.toggleMute();
    return;
  }
  if (screen !== SCREEN_PLAY) { confirm(); return; }
  const cell = cellAtPoint(world.state, point);
  if (cell) world.walkTo(cell);
}

function runShot(name) {
  screen = stageShot(name, world);
  world.drainEvents();
  let painted = 0;
  const paintFrame = () => {
    paint(performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintFrame);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  const frame = (nowMs) => {
    const now = nowMs / 1000;
    const elapsed = Math.min(0.25, (nowMs - last) / 1000);
    last = nowMs;
    for (const action of input.takeActions()) handleAction(action);
    for (const click of input.takeClicks()) handleClick(click);
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP_SECONDS) {
        world.step(STEP_SECONDS, { direction: input.heldDirection() });
        accumulator -= STEP_SECONDS;
        if (world.state.cleared) {
          if (world.state.score > best) { best = world.state.score; saveBest(best); }
          screen = world.state.levelIndex >= LEVELS.length - 1 ? SCREEN_VICTORY : SCREEN_CLEAR;
          announce();
          break;
        }
      }
      playEventSounds();
    }
    paint(now);
    requestAnimationFrame(frame);
  };
  announce();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
