# The Sunken Atlas

A lantern maze for the desktop browser: five flooded halls, brass keys hiding in dead
ends, a locked gate, patrol wisps, burning lantern oil — and an atlas that fills in
corridor by corridor as you walk. Every run is timed and every step is counted, against
a par time and par moves for each hall.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server. No build step, no network requests,
no dependencies — the game is plain HTML and ES modules under `game/`.

- **WASD / arrow keys** walk; **click** a charted corridor and the keeper strolls there
- **P / Esc** pause, **R** restart the hall, **M** mute, **H** back to the title
- Find every brass key to open the gate, then reach the stair of light (the gold star
  on your atlas). Gems and oil flasks reward detours; wisps send you back to the last
  lit shrine and cost you ten seconds.

## Layout

- `game/index.html` — the page; `game/src/` splits the game by job: `maze.js` carves and
  routes, `world.js` runs the simulation, `render.js` paints the hall, `panel.js` draws
  the filling atlas and counters, `screens.js` the overlays, `shots.js` the staged
  screenshot scenes (`?shot=cover|play|gate|win&seed=N`)
- `screenshots/` — four real renders of the game
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` via `vendor/makefun-game.ts` (copied from the kit, unchanged)

MIT licensed; see `LICENSE`.
