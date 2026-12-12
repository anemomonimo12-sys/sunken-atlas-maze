// The run itself: one flooded hall at a time, the lantern keeper walking it cell by cell,
// keys and gems to gather, oil that burns down, wisps on patrol, a shrine that catches you,
// and the locked way out. The world emits named events; sound and screens live elsewhere.
import { GEM_SCORE, KEY_SCORE, OIL_DRAIN_PER_SECOND, OIL_FLASK_REFILL, OIL_FULL, WALK_CELLS_PER_SECOND, WISP_PENALTY_SECONDS } from './config.js';
import { levelAt } from './levels.js';
import { carveMaze, cellIndex, distancesFrom, hasWall, neighboursOf, scatterCells, shortestPath, DIRECTIONS } from './maze.js';

export const EVENT_STEP = 'step';
export const EVENT_BUMP = 'bump';
export const EVENT_GEM = 'gem';
export const EVENT_KEY = 'key';
export const EVENT_FLASK = 'flask';
export const EVENT_GATE = 'gate';
export const EVENT_WISP = 'wisp';
export const EVENT_SHRINE = 'shrine';
export const EVENT_CLEAR = 'clear';

const REVEAL_RADIUS = 3.4;
const WISP_CELLS_PER_SECOND = 2.1;

function itemAt(items, x, y) { return items.find((item) => !item.taken && item.x === x && item.y === y); }

export function createWorld(random) {
  const state = {
    levelIndex: 0, level: null, maze: null,
    start: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, shrine: { x: 0, y: 0 },
    player: { x: 0, y: 0, px: 0, py: 0, facing: { dx: 1, dy: 0 }, walkPhase: 0 },
    path: [], explored: null, trail: null, exploredCount: 0,
    keys: [], gems: [], flasks: [], shrines: [], wisps: [],
    keysHeld: 0, gemsHeld: 0, oil: OIL_FULL,
    moves: 0, levelMoves: 0, time: 0, levelTime: 0, score: 0, parMoves: 0,
    message: '', messageUntil: 0, particles: [], shake: 0, invulnerableUntil: 0,
    cleared: false, lastClear: null, events: [], seed: 0,
  };

  function say(text, seconds = 3.2) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function burst(x, y, colour, count = 16, speed = 1.6) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const velocity = random.range(0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 0.6,
        life: random.range(0.4, 0.9), age: 0, colour, size: random.range(0.04, 0.1),
      });
    }
  }

  function revealAround(x, y) {
    const maze = state.maze;
    for (let cy = Math.max(0, y - 4); cy <= Math.min(maze.rows - 1, y + 4); cy += 1) {
      for (let cx = Math.max(0, x - 4); cx <= Math.min(maze.cols - 1, x + 4); cx += 1) {
        if (Math.hypot(cx - x, cy - y) > REVEAL_RADIUS) continue;
        const id = cellIndex(maze, cx, cy);
        if (!state.explored[id]) { state.explored[id] = 1; state.exploredCount += 1; }
      }
    }
  }

  function farthestCell(maze, from) {
    const dist = distancesFrom(maze, from);
    let best = from;
    let bestDist = -1;
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const d = dist[cellIndex(maze, x, y)];
        if (d > bestDist) { bestDist = d; best = { x, y }; }
      }
    }
    return best;
  }

  function parMoveCount() {
    // A fair par: start to each key in nearest order, then to the way out.
    let cursor = state.start;
    let total = 0;
    const remaining = state.keys.map((k) => ({ x: k.x, y: k.y }));
    while (remaining.length > 0) {
      let nearest = 0;
      let nearestDist = Infinity;
      remaining.forEach((key, i) => {
        const path = shortestPath(state.maze, cursor, key);
        const d = path ? path.length : Infinity;
        if (d < nearestDist) { nearestDist = d; nearest = i; }
      });
      total += nearestDist;
      cursor = remaining.splice(nearest, 1)[0];
    }
    const home = shortestPath(state.maze, cursor, state.exit);
    return total + (home ? home.length : 0);
  }

  function startLevel(index) {
    const level = levelAt(index);
    state.levelIndex = index;
    state.level = level;
    state.maze = carveMaze(level.cols, level.rows, level.braid, random);
    state.start = { x: 0, y: level.rows - 1 };
    state.exit = farthestCell(state.maze, state.start);
    state.shrine = { ...state.start };
    const taken = new Set([`${state.start.x},${state.start.y}`, `${state.exit.x},${state.exit.y}`]);
    const claim = (cells) => cells.filter((c) => {
      const key = `${c.x},${c.y}`;
      if (taken.has(key)) return false;
      taken.add(key);
      return true;
    });
    state.keys = claim(scatterCells(state.maze, random, level.keys + 6, state.start, 7, taken))
      .slice(0, level.keys).map((c) => ({ ...c, taken: false }));
    state.gems = claim(scatterCells(state.maze, random, level.gems + 8, state.start, 4, taken))
      .slice(0, level.gems).map((c) => ({ ...c, taken: false }));
    state.flasks = claim(scatterCells(state.maze, random, level.flasks + 8, state.start, 5, taken))
      .slice(0, level.flasks).map((c) => ({ ...c, taken: false }));
    const solution = shortestPath(state.maze, state.start, state.exit) || [];
    state.shrines = [0.38, 0.72]
      .map((f) => solution[Math.floor(solution.length * f)])
      .filter(Boolean)
      .filter((c) => !(c.x === state.exit.x && c.y === state.exit.y))
      .map((c) => ({ x: c.x, y: c.y, lit: false }));
    const wispCells = claim(scatterCells(state.maze, random, level.wisps + 8, state.start, 10, taken)).slice(0, level.wisps);
    state.wisps = wispCells.map((c) => ({
      x: c.x, y: c.y, px: c.x, py: c.y, from: { ...c }, to: { ...c }, progress: 1, phase: random.range(0, 6),
    }));
    state.player = { x: state.start.x, y: state.start.y, px: state.start.x, py: state.start.y, facing: { dx: 1, dy: 0 }, walkPhase: 0 };
    state.path = [];
    state.explored = new Uint8Array(level.cols * level.rows);
    state.trail = new Uint16Array(level.cols * level.rows);
    state.exploredCount = 0;
    state.keysHeld = 0;
    state.gemsHeld = 0;
    state.oil = OIL_FULL;
    state.levelMoves = 0;
    state.levelTime = 0;
    state.cleared = false;
    state.particles = [];
    state.parMoves = parMoveCount();
    revealAround(state.start.x, state.start.y);
    state.trail[cellIndex(state.maze, state.start.x, state.start.y)] = 1;
    say(level.intro, 4.5);
  }

  function resetRun() {
    state.moves = 0;
    state.time = 0;
    state.score = 0;
    startLevel(0);
  }

  function gateOpen() { return state.keysHeld >= state.level.keys; }

  function tryEnter(x, y) {
    if (x === state.exit.x && y === state.exit.y && !gateOpen()) {
      state.events.push(EVENT_BUMP);
      state.shake = Math.max(state.shake, 0.18);
      say(`The gate is locked. ${state.level.keys - state.keysHeld} brass key${state.level.keys - state.keysHeld === 1 ? '' : 's'} still out there.`);
      return false;
    }
    return true;
  }

  function arriveAt(x, y) {
    const player = state.player;
    player.x = x;
    player.y = y;
    state.moves += 1;
    state.levelMoves += 1;
    state.trail[cellIndex(state.maze, x, y)] += 1;
    revealAround(x, y);
    state.events.push(EVENT_STEP);

    const key = itemAt(state.keys, x, y);
    if (key) {
      key.taken = true;
      state.keysHeld += 1;
      state.score += KEY_SCORE;
      burst(x, y, '#ffd968', 22, 2);
      state.events.push(EVENT_KEY);
      say(gateOpen() ? 'The last key turns somewhere far off — the gate is open. Follow the compass to the way out!'
                     : `Brass key ${state.keysHeld} of ${state.level.keys}. The atlas remembers this corner now.`);
      if (gateOpen()) state.events.push(EVENT_GATE);
    }
    const gem = itemAt(state.gems, x, y);
    if (gem) {
      gem.taken = true;
      state.gemsHeld += 1;
      state.score += GEM_SCORE;
      burst(x, y, state.level.theme.accent, 14, 1.5);
      state.events.push(EVENT_GEM);
    }
    const flask = itemAt(state.flasks, x, y);
    if (flask) {
      flask.taken = true;
      state.oil = Math.min(OIL_FULL, state.oil + OIL_FLASK_REFILL);
      burst(x, y, '#ffb84d', 14, 1.4);
      state.events.push(EVENT_FLASK);
      say('Lantern oil topped up. The dark steps back.');
    }
    const shrine = state.shrines.find((s) => s.x === x && s.y === y);
    if (shrine && !shrine.lit) {
      shrine.lit = true;
      state.shrine = { x, y };
      burst(x, y, '#ffe9b0', 20, 1.8);
      state.events.push(EVENT_SHRINE);
      say('Shrine lit. If a wisp finds you, you will wake here.');
    }
    if (x === state.exit.x && y === state.exit.y && gateOpen() && !state.cleared) {
      state.cleared = true;
      const timeBonus = Math.max(0, Math.round((state.level.parSeconds - state.levelTime) * 10));
      const moveBonus = Math.max(0, (state.parMoves - state.levelMoves) * 15);
      const charted = Math.round((state.exploredCount / (state.maze.cols * state.maze.rows)) * 100);
      const stars = 1 + (state.levelTime <= state.level.parSeconds ? 1 : 0) + (state.levelMoves <= Math.round(state.parMoves * 1.35) ? 1 : 0);
      state.score += 500 + timeBonus + moveBonus;
      state.lastClear = {
        levelName: state.level.name, time: state.levelTime, moves: state.levelMoves,
        parSeconds: state.level.parSeconds, parMoves: state.parMoves,
        gems: state.gemsHeld, gemsTotal: state.level.gems, charted, stars,
        bonus: 500 + timeBonus + moveBonus, score: state.score,
      };
      burst(x, y, '#fff3c4', 60, 3);
      state.events.push(EVENT_CLEAR);
    }
  }

  function wispTouch() {
    state.levelTime += WISP_PENALTY_SECONDS;
    state.time += WISP_PENALTY_SECONDS;
    state.oil = Math.max(8, state.oil - 15);
    state.invulnerableUntil = state.time + 2.5;
    state.shake = 0.45;
    state.path = [];
    state.player.x = state.shrine.x;
    state.player.y = state.shrine.y;
    state.player.px = state.shrine.x;
    state.player.py = state.shrine.y;
    revealAround(state.shrine.x, state.shrine.y);
    burst(state.shrine.x, state.shrine.y, '#bfe9ff', 26, 2.2);
    state.events.push(EVENT_WISP);
    say(`A wisp brushes your lantern — you wake at the shrine, ${WISP_PENALTY_SECONDS} seconds poorer.`);
  }

  function stepWisps(dt) {
    for (const wisp of state.wisps) {
      wisp.phase += dt * 3;
      if (wisp.progress >= 1) {
        const options = neighboursOf(state.maze, wisp.x, wisp.y)
          .filter((n) => !(n.x === state.exit.x && n.y === state.exit.y));
        if (options.length === 0) continue;
        // Drift toward the keeper when close, wander otherwise: a patrol you can read and dodge.
        const near = Math.hypot(wisp.x - state.player.x, wisp.y - state.player.y) < 5;
        let choice;
        if (near && random.next() < 0.62) {
          const route = shortestPath(state.maze, wisp, state.player);
          choice = route && route.length > 0 ? route[0] : random.pick(options);
        } else {
          choice = random.pick(options);
        }
        wisp.from = { x: wisp.x, y: wisp.y };
        wisp.to = { x: choice.x, y: choice.y };
        wisp.progress = 0;
      }
      wisp.progress = Math.min(1, wisp.progress + dt * WISP_CELLS_PER_SECOND);
      wisp.px = wisp.from.x + (wisp.to.x - wisp.from.x) * wisp.progress;
      wisp.py = wisp.from.y + (wisp.to.y - wisp.from.y) * wisp.progress;
      if (wisp.progress >= 1) { wisp.x = wisp.to.x; wisp.y = wisp.to.y; }
      const touching = Math.hypot(wisp.px - state.player.px, wisp.py - state.player.py) < 0.42;
      if (touching && state.time > state.invulnerableUntil && !state.cleared) wispTouch();
    }
  }

  // intent: { direction: {dx,dy}|null } — held keys steer; a queued click-path walks itself.
  function step(dt, intent = {}) {
    if (state.cleared) { updateParticles(dt); return; }
    state.time += dt;
    state.levelTime += dt;
    state.oil = Math.max(0, state.oil - OIL_DRAIN_PER_SECOND * dt);
    state.shake = Math.max(0, state.shake - dt * 1.6);
    updateParticles(dt);

    const player = state.player;
    const targetX = Math.round(player.px);
    const targetY = Math.round(player.py);
    const settled = Math.abs(player.px - player.x) < 0.001 && Math.abs(player.py - player.y) < 0.001;
    if (settled) {
      let next = null;
      if (intent.direction) {
        state.path = [];
        const direction = DIRECTIONS.find((d) => d.dx === intent.direction.dx && d.dy === intent.direction.dy);
        player.facing = { dx: direction.dx, dy: direction.dy };
        if (hasWall(state.maze, player.x, player.y, direction)) {
          if (!state.bumpCooldown || state.time > state.bumpCooldown) {
            state.events.push(EVENT_BUMP);
            state.bumpCooldown = state.time + 0.35;
          }
        } else {
          next = { x: player.x + direction.dx, y: player.y + direction.dy };
        }
      } else if (state.path.length > 0) {
        next = state.path[0];
      }
      if (next && tryEnter(next.x, next.y)) {
        if (state.path.length > 0 && state.path[0] === next) state.path.shift();
        player.facing = { dx: next.x - player.x, dy: next.y - player.y };
        player.destX = next.x;
        player.destY = next.y;
      } else if (next) {
        state.path = [];
      }
    }
    if (player.destX !== undefined && (player.px !== player.destX || player.py !== player.destY)) {
      const dx = player.destX - player.px;
      const dy = player.destY - player.py;
      const distance = Math.hypot(dx, dy);
      const travel = WALK_CELLS_PER_SECOND * dt;
      player.walkPhase += dt * 11;
      if (travel >= distance) {
        player.px = player.destX;
        player.py = player.destY;
        const arrivedX = player.destX;
        const arrivedY = player.destY;
        player.destX = undefined;
        player.destY = undefined;
        arriveAt(arrivedX, arrivedY);
      } else {
        player.px += (dx / distance) * travel;
        player.py += (dy / distance) * travel;
      }
    }
    void targetX; void targetY;
    stepWisps(dt);
  }

  function updateParticles(dt) {
    for (const particle of state.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy -= dt * 1.1;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
  }

  // Mouse: click any charted corridor and the keeper walks the shortest known route there.
  function walkTo(cell) {
    if (!cell || state.cleared) return false;
    if (!state.explored[cellIndex(state.maze, cell.x, cell.y)]) {
      say('That corner is still blank on your atlas. Walk nearer to chart it.');
      return false;
    }
    const from = { x: Math.round(state.player.px), y: Math.round(state.player.py) };
    const route = shortestPath(state.maze, from, cell);
    if (!route || route.length === 0) return false;
    state.path = route;
    return true;
  }

  function objective() {
    if (!gateOpen()) return `Find ${state.level.keys - state.keysHeld} more brass key${state.level.keys - state.keysHeld === 1 ? '' : 's'} — dead ends hide them`;
    return 'The gate is open — reach the stair of light';
  }

  function compassTarget() {
    if (gateOpen()) return { ...state.exit, label: 'WAY OUT' };
    let best = null;
    let bestDist = Infinity;
    for (const key of state.keys) {
      if (key.taken) continue;
      const route = shortestPath(state.maze, state.player, key);
      const d = route ? route.length : Infinity;
      if (d < bestDist) { bestDist = d; best = key; }
    }
    return best ? { x: best.x, y: best.y, label: 'KEY' } : { ...state.exit, label: 'WAY OUT' };
  }

  return {
    state, startLevel, resetRun, step, walkTo, gateOpen, objective, compassTarget,
    drainEvents() { return state.events.splice(0, state.events.length); },
  };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
