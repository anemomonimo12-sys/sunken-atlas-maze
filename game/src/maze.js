// Maze carving and wayfinding. A maze is a grid of cells; each cell stores which of its four
// walls still stand. The carver is a recursive backtracker, then a "braid" pass knocks down a
// few extra walls so a wrong turn is a loop to escape, not always a dead end to retrace.
export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;
export const DIRECTIONS = [
  { dx: 0, dy: -1, wall: NORTH, opposite: SOUTH, name: 'north' },
  { dx: 1, dy: 0, wall: EAST, opposite: WEST, name: 'east' },
  { dx: 0, dy: 1, wall: SOUTH, opposite: NORTH, name: 'south' },
  { dx: -1, dy: 0, wall: WEST, opposite: EAST, name: 'west' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function hasWall(maze, x, y, direction) {
  return (maze.walls[cellIndex(maze, x, y)] & direction.wall) !== 0;
}
export function neighboursOf(maze, x, y) {
  const open = [];
  for (const direction of DIRECTIONS) {
    const nx = x + direction.dx;
    const ny = y + direction.dy;
    if (inBounds(maze, nx, ny) && !hasWall(maze, x, y, direction)) open.push({ x: nx, y: ny, direction });
  }
  return open;
}

export function carveMaze(cols, rows, braid, random) {
  const maze = { cols, rows, walls: new Uint8Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST) };
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[cellIndex(maze, 0, rows - 1)] = 1;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS.filter((d) => {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      return inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (options.length === 0) { stack.pop(); continue; }
    const direction = random.pick(options);
    const nx = current.x + direction.dx;
    const ny = current.y + direction.dy;
    maze.walls[cellIndex(maze, current.x, current.y)] &= ~direction.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~direction.opposite;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braid: open a share of dead ends into loops.
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const open = neighboursOf(maze, x, y).length;
      if (open !== 1 || random.next() > braid) continue;
      const closed = DIRECTIONS.filter((d) => inBounds(maze, x + d.dx, y + d.dy) && hasWall(maze, x, y, d));
      if (closed.length === 0) continue;
      const direction = random.pick(closed);
      maze.walls[cellIndex(maze, x, y)] &= ~direction.wall;
      maze.walls[cellIndex(maze, x + direction.dx, y + direction.dy)] &= ~direction.opposite;
    }
  }
  return maze;
}

// Breadth-first distances from one cell to everywhere reachable; -1 means unreachable.
export function distancesFrom(maze, start) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const next of neighboursOf(maze, cell.x, cell.y)) {
      const id = cellIndex(maze, next.x, next.y);
      if (dist[id] === -1) { dist[id] = dist[cellIndex(maze, cell.x, cell.y)] + 1; queue.push(next); }
    }
  }
  return dist;
}

// The shortest open route between two cells, as a list of cells after `start`, or null.
export function shortestPath(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-2);
  cameFrom[cellIndex(maze, start.x, start.y)] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const next of neighboursOf(maze, cell.x, cell.y)) {
      const id = cellIndex(maze, next.x, next.y);
      if (cameFrom[id] !== -2) continue;
      cameFrom[id] = cellIndex(maze, cell.x, cell.y);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [];
        let cursor = id;
        while (cursor !== -1 && cursor !== cellIndex(maze, start.x, start.y)) {
          path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
          cursor = cameFrom[cursor];
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

// Pick spread-out cells far from `avoid`, favouring dead ends: where keys and treasure hide.
export function scatterCells(maze, random, count, avoid, minDistance, excluded = null) {
  const dist = distancesFrom(maze, avoid);
  const candidates = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (excluded && excluded.has(`${x},${y}`)) continue;
      const d = dist[cellIndex(maze, x, y)];
      if (d < minDistance) continue;
      const deadEnd = neighboursOf(maze, x, y).length === 1 ? 14 : 0;
      candidates.push({ x, y, weight: d + deadEnd + random.range(0, 10) });
    }
  }
  candidates.sort((a, b) => b.weight - a.weight);
  const chosen = [];
  // Prefer well-spread hiding places, then relax the spacing rather than place nothing:
  // a hall must always field its full count of keys, flasks and wisps.
  for (const spacing of [5, 3, 0]) {
    for (const candidate of candidates) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => c.x === candidate.x && c.y === candidate.y)) continue;
      if (chosen.some((c) => Math.abs(c.x - candidate.x) + Math.abs(c.y - candidate.y) < spacing)) continue;
      chosen.push({ x: candidate.x, y: candidate.y });
    }
    if (chosen.length >= count) break;
  }
  return chosen;
}
