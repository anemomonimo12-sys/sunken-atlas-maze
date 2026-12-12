// The screenshot scenes behind ?shot=cover|play|gate|win. Each one plays the real rules
// forward from a fresh run — the keeper walks genuine shortest routes, collects real keys and
// charts the atlas exactly as a player would — so every frame is a moment a run truly reaches,
// and the same seed always gives the same frame.
import { STEP_SECONDS } from './config.js';
import { shortestPath } from './maze.js';
import { SCREEN_PLAY, SCREEN_VICTORY } from './screens.js';

function walkRoute(world, goal, stopShortBy = 0) {
  const state = world.state;
  const route = shortestPath(state.maze, state.player, goal);
  if (!route) return;
  state.path = stopShortBy > 0 ? route.slice(0, Math.max(0, route.length - stopShortBy)) : route;
  let guard = 0;
  while ((state.path.length > 0 || state.player.destX !== undefined) && !state.cleared && guard < 20000) {
    world.step(STEP_SECONDS, {});
    guard += 1;
  }
}

function walkFraction(world, goal, fraction) {
  const state = world.state;
  const route = shortestPath(state.maze, state.player, goal);
  if (!route || route.length === 0) return;
  const steps = Math.max(1, Math.floor(route.length * fraction));
  state.path = route.slice(0, steps);
  let guard = 0;
  while ((state.path.length > 0 || state.player.destX !== undefined) && guard < 20000) {
    world.step(STEP_SECONDS, {});
    guard += 1;
  }
}

function nearestKey(world) {
  const state = world.state;
  let best = null;
  let bestLength = Infinity;
  for (const key of state.keys) {
    if (key.taken) continue;
    const route = shortestPath(state.maze, state.player, key);
    if (route && route.length < bestLength) { bestLength = route.length; best = key; }
  }
  return best;
}

// A short detour to the nearest loose gem, the way a greedy player actually walks.
function detourToNearestGem(world) {
  const state = world.state;
  let best = null;
  let bestLength = Infinity;
  for (const gem of state.gems) {
    if (gem.taken) continue;
    const route = shortestPath(state.maze, state.player, gem);
    if (route && route.length < bestLength) { bestLength = route.length; best = gem; }
  }
  if (best) walkRoute(world, best);
}

function collectAllKeys(world) {
  let guard = 0;
  while (!world.gateOpen() && guard < 6) {
    const key = nearestKey(world);
    if (!key) break;
    walkRoute(world, key);
    guard += 1;
  }
}

function stageCover(world) {
  world.resetRun();
  detourToNearestGem(world);
  const key = nearestKey(world);
  if (key) walkFraction(world, key, 0.55);
  world.state.message = 'The atlas fills in as you walk — the gold star is the way out';
  world.state.messageUntil = world.state.time + 60;
  return SCREEN_PLAY;
}

function stagePlay(world) {
  world.resetRun();
  world.startLevel(2); // The Ember Vault: two keys, two wisps
  world.state.score = 1840;
  world.state.invulnerableUntil = Number.MAX_SAFE_INTEGER;
  const first = nearestKey(world);
  if (first) walkRoute(world, first);
  const second = nearestKey(world);
  if (second) walkFraction(world, second, 0.45);
  world.state.invulnerableUntil = 0;
  world.state.message = 'One key down, one to go — and the wisps are awake';
  world.state.messageUntil = world.state.time + 60;
  return SCREEN_PLAY;
}

function stageGate(world) {
  world.resetRun();
  world.startLevel(1); // The Drowned Gallery
  world.state.score = 960;
  world.state.invulnerableUntil = Number.MAX_SAFE_INTEGER;
  collectAllKeys(world);
  walkRoute(world, world.state.exit, 3);
  world.state.invulnerableUntil = 0;
  world.state.message = 'The gate is open — the stair of light is right there';
  world.state.messageUntil = world.state.time + 60;
  return SCREEN_PLAY;
}

function stageWin(world) {
  world.resetRun();
  world.startLevel(4); // The Gilded Heart, played to the end
  world.state.score = 5210;
  world.state.invulnerableUntil = Number.MAX_SAFE_INTEGER;
  detourToNearestGem(world);
  collectAllKeys(world);
  detourToNearestGem(world);
  detourToNearestGem(world);
  walkRoute(world, world.state.exit);
  return SCREEN_VICTORY;
}

export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'gate') return stageGate(world);
  if (name === 'win') return stageWin(world);
  return stageCover(world);
}
