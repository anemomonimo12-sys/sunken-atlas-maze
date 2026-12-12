// A tiny seeded random source (mulberry32) so every maze, wisp patrol and screenshot scene
// can be replayed exactly from its seed.
export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(low, high) { return low + next() * (high - low); },
    int(low, high) { return low + Math.floor(next() * (high - low + 1)); },
    pick(items) { return items[Math.floor(next() * items.length)]; },
    shuffle(items) {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    // Stable per-cell hash in [0,1): decoration that never flickers between frames.
    cellHash(x, y, salt = 0) {
      let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
  };
}
