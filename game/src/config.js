// Shared numbers for The Sunken Atlas: the stage, the camera, the lantern and the run's costs.
export const VIEW = { width: 1280, height: 800 };
export const BOARD = { x: 24, y: 92, width: 880, height: 684 }; // the maze window, left of the atlas panel
export const PANEL = { x: 928, y: 24, width: 328, height: 752 }; // minimap, counters and objective
export const CELL = 44;               // pixels per maze cell in the camera window
export const STEP_SECONDS = 1 / 60;   // fixed simulation step
export const WALK_CELLS_PER_SECOND = 5.2;
export const LANTERN_RADIUS = 5.6;    // cells of clear sight around the keeper
export const DIM_RADIUS = 10;        // cells where stone is only a rumour
export const OIL_FULL = 100;
export const OIL_DRAIN_PER_SECOND = 0.55;
export const OIL_FLASK_REFILL = 45;
export const WISP_PENALTY_SECONDS = 10;
export const GEM_SCORE = 150;
export const KEY_SCORE = 300;
export const BEST_KEY = 'sunken-atlas-best-v1';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Segoe UI", system-ui, -apple-system, sans-serif';
