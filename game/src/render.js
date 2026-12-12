// Painting the flooded hall: stone floors with standing water, walls with lit tops, the
// keeper's lantern pushing back fog, wisps, treasure, the locked gate and the stair of light.
// The camera follows the keeper; the atlas panel (panel.js) remembers everywhere else.
import { BOARD, CELL, DIM_RADIUS, FONT_DISPLAY, FONT_UI, LANTERN_RADIUS, VIEW } from './config.js';
import { cellIndex, DIRECTIONS, hasWall } from './maze.js';

export function cameraFor(state) {
  const viewCols = BOARD.width / CELL;
  const viewRows = BOARD.height / CELL;
  const maze = state.maze;
  const clampAxis = (centre, view, total) => {
    if (total <= view) return (total - view) / 2;
    return Math.min(Math.max(centre - view / 2, 0), total - view);
  };
  return {
    x: clampAxis(state.player.px + 0.5, viewCols, maze.cols),
    y: clampAxis(state.player.py + 0.5, viewRows, maze.rows),
    viewCols, viewRows,
  };
}

export function cellAtPoint(state, point) {
  if (point.x < BOARD.x || point.y < BOARD.y || point.x > BOARD.x + BOARD.width || point.y > BOARD.y + BOARD.height) return null;
  const camera = cameraFor(state);
  const x = Math.floor(camera.x + (point.x - BOARD.x) / CELL);
  const y = Math.floor(camera.y + (point.y - BOARD.y) / CELL);
  if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
  return { x, y };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');

  function drawBackdrop(state, now) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, '#101a26');
    gradient.addColorStop(1, '#070b12');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Header: title and the hall's name.
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8d5a3';
    ctx.font = `700 30px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillText('THE SUNKEN ATLAS', BOARD.x + 2, 36);
    ctx.fillStyle = state.level.theme.accent;
    ctx.font = `600 19px ${FONT_UI}`;
    ctx.fillText(state.level.name.toUpperCase(), BOARD.x + 4, 66);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#93a5b5';
    ctx.font = `500 15px ${FONT_UI}`;
    ctx.fillText('WASD / arrows walk · click a charted corridor to stroll there · P pause · R restart', BOARD.x + BOARD.width, 40);
    void now;
  }

  function drawFloorAndWater(state, camera, now) {
    const { maze, level } = state;
    const theme = level.theme;
    const x0 = Math.max(0, Math.floor(camera.x) - 1);
    const y0 = Math.max(0, Math.floor(camera.y) - 1);
    const x1 = Math.min(maze.cols - 1, Math.ceil(camera.x + camera.viewCols) + 1);
    const y1 = Math.min(maze.rows - 1, Math.ceil(camera.y + camera.viewRows) + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const sx = BOARD.x + (x - camera.x) * CELL;
        const sy = BOARD.y + (y - camera.y) * CELL;
        ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
        ctx.fillRect(sx, sy, CELL + 1, CELL + 1);
        const hash = random.cellHash(x, y, 7);
        if (hash > 0.80) { // standing water, shimmering
          const shimmer = 0.10 + 0.05 * Math.sin(now * 1.7 + hash * 20);
          ctx.fillStyle = theme.water;
          ctx.globalAlpha = shimmer + 0.10;
          ctx.beginPath();
          ctx.ellipse(sx + CELL * (0.3 + hash * 0.4), sy + CELL * 0.64, CELL * 0.27, CELL * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        if (hash < 0.16) { // a crack in the flagstone
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx + CELL * 0.2, sy + CELL * (0.3 + hash));
          ctx.lineTo(sx + CELL * 0.5, sy + CELL * 0.55);
          ctx.lineTo(sx + CELL * 0.78, sy + CELL * 0.42);
          ctx.stroke();
        }
        // The keeper's own footprints: charted ground glows faintly where you have walked.
        const steps = state.trail[cellIndex(maze, x, y)];
        if (steps > 0) {
          ctx.fillStyle = theme.glow;
          ctx.globalAlpha = Math.min(0.13, 0.05 + steps * 0.02);
          ctx.beginPath();
          ctx.arc(sx + CELL / 2, sy + CELL / 2, CELL * 0.11, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  function drawWalls(state, camera, now) {
    const { maze, level } = state;
    const theme = level.theme;
    const x0 = Math.max(0, Math.floor(camera.x) - 1);
    const y0 = Math.max(0, Math.floor(camera.y) - 1);
    const x1 = Math.min(maze.cols - 1, Math.ceil(camera.x + camera.viewCols) + 1);
    const y1 = Math.min(maze.rows - 1, Math.ceil(camera.y + camera.viewRows) + 1);
    const thickness = 10;
    ctx.lineCap = 'round';
    const segment = (ax, ay, bx, by) => {
      ctx.strokeStyle = theme.wallEdge;
      ctx.lineWidth = thickness + 3;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = theme.wall;
      ctx.lineWidth = thickness;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = theme.wallTop;
      ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(ax, ay - 2); ctx.lineTo(bx, by - 2); ctx.stroke();
    };
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const sx = BOARD.x + (x - camera.x) * CELL;
        const sy = BOARD.y + (y - camera.y) * CELL;
        for (const direction of DIRECTIONS) {
          if (!hasWall(maze, x, y, direction)) continue;
          // Draw each shared wall once: north and west sides own it, plus the far rim.
          if (direction.name === 'south' && y < maze.rows - 1) continue;
          if (direction.name === 'east' && x < maze.cols - 1) continue;
          if (direction.name === 'north') segment(sx, sy, sx + CELL, sy);
          if (direction.name === 'south') segment(sx, sy + CELL, sx + CELL, sy + CELL);
          if (direction.name === 'west') segment(sx, sy, sx, sy + CELL);
          if (direction.name === 'east') segment(sx + CELL, sy, sx + CELL, sy + CELL);
        }
        // Wall torches: sparse, warm, and they make corridors read at a glance.
        if (random.cellHash(x, y, 21) > 0.90 && hasWall(maze, x, y, DIRECTIONS[0])) {
          const tx = sx + CELL / 2;
          const ty = sy + 9;
          const flicker = 0.75 + 0.25 * Math.sin(now * 9 + x * 3.1 + y);
          const halo = ctx.createRadialGradient(tx, ty, 1, tx, ty, 44 * flicker);
          halo.addColorStop(0, 'rgba(255,190,90,0.55)');
          halo.addColorStop(1, 'rgba(255,190,90,0)');
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(tx, ty, 44 * flicker, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffcf7d';
          ctx.beginPath(); ctx.ellipse(tx, ty, 3.4, 6 * flicker, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function drawKeyIcon(cx, cy, scale, colour) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3.4 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - 7 * scale, cy, 6.5 * scale, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 1 * scale, cy);
    ctx.lineTo(cx + 13 * scale, cy);
    ctx.moveTo(cx + 8 * scale, cy);
    ctx.lineTo(cx + 8 * scale, cy + 6 * scale);
    ctx.moveTo(cx + 13 * scale, cy);
    ctx.lineTo(cx + 13 * scale, cy + 7 * scale);
    ctx.stroke();
  }

  function drawItems(state, camera, now) {
    const theme = state.level.theme;
    const place = (item) => ({
      x: BOARD.x + (item.x + 0.5 - camera.x) * CELL,
      y: BOARD.y + (item.y + 0.5 - camera.y) * CELL + Math.sin(now * 2.4 + item.x * 1.7 + item.y) * 2.4,
    });
    for (const gem of state.gems) {
      if (gem.taken) continue;
      const p = place(gem);
      const halo = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 20);
      halo.addColorStop(0, theme.accent);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 10); ctx.lineTo(p.x + 7, p.y); ctx.lineTo(p.x, p.y + 11); ctx.lineTo(p.x - 7, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 10); ctx.lineTo(p.x + 7, p.y); ctx.lineTo(p.x, p.y + 2); ctx.lineTo(p.x - 7, p.y);
      ctx.closePath(); ctx.fill();
    }
    for (const flask of state.flasks) {
      if (flask.taken) continue;
      const p = place(flask);
      ctx.fillStyle = '#8a5a2b';
      roundedRect(ctx, p.x - 6, p.y - 4, 12, 15, 4); ctx.fill();
      ctx.fillStyle = '#ffb84d';
      roundedRect(ctx, p.x - 6, p.y + 2, 12, 9, 4); ctx.fill();
      ctx.fillStyle = '#d9c49a';
      ctx.fillRect(p.x - 3, p.y - 10, 6, 7);
    }
    for (const key of state.keys) {
      if (key.taken) continue;
      const p = place(key);
      const halo = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 30);
      halo.addColorStop(0, 'rgba(255,217,104,0.65)');
      halo.addColorStop(1, 'rgba(255,217,104,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
      drawKeyIcon(p.x, p.y, 1.05, '#ffd968');
    }
    for (const shrine of state.shrines) {
      const sx = BOARD.x + (shrine.x + 0.5 - camera.x) * CELL;
      const sy = BOARD.y + (shrine.y + 0.5 - camera.y) * CELL;
      ctx.fillStyle = shrine.lit ? '#ffe9b0' : '#5b6a76';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 15); ctx.lineTo(sx + 10, sy + 10); ctx.lineTo(sx - 10, sy + 10);
      ctx.closePath(); ctx.fill();
      if (shrine.lit) {
        const halo = ctx.createRadialGradient(sx, sy, 1, sx, sy, 38);
        halo.addColorStop(0, 'rgba(255,233,176,0.5)');
        halo.addColorStop(1, 'rgba(255,233,176,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(sx, sy, 38, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawExit(state, camera, now, gateOpen) {
    const ex = BOARD.x + (state.exit.x + 0.5 - camera.x) * CELL;
    const ey = BOARD.y + (state.exit.y + 0.5 - camera.y) * CELL;
    const pulse = 0.5 + 0.5 * Math.sin(now * 2.6);
    const halo = ctx.createRadialGradient(ex, ey, 2, ex, ey, 58 + pulse * 10);
    halo.addColorStop(0, gateOpen ? 'rgba(255,243,196,0.85)' : 'rgba(255,190,90,0.45)');
    halo.addColorStop(1, 'rgba(255,243,196,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(ex, ey, 68, 0, Math.PI * 2); ctx.fill();
    // The stair of light: bright steps rising out of the dark.
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = gateOpen ? `rgba(255,${238 - i * 14},${180 - i * 26},0.95)` : 'rgba(150,140,115,0.9)';
      const w = 34 - i * 6;
      ctx.fillRect(ex - w / 2, ey + 12 - i * 8, w, 6);
    }
    ctx.strokeStyle = gateOpen ? '#fff3c4' : '#c9a45c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ex - 17, ey + 16); ctx.lineTo(ex - 17, ey - 14);
    ctx.arc(ex, ey - 14, 17, Math.PI, 0);
    ctx.lineTo(ex + 17, ey + 16);
    ctx.stroke();
    if (!gateOpen) {
      // Portcullis bars and a padlock: the way out, marked and worth finding, but shut.
      ctx.strokeStyle = '#2b2f36';
      ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath(); ctx.moveTo(ex + i * 7, ey - 26); ctx.lineTo(ex + i * 7, ey + 15); ctx.stroke();
      }
      ctx.fillStyle = '#ffd968';
      roundedRect(ctx, ex - 8, ey - 4, 16, 14, 3); ctx.fill();
      ctx.strokeStyle = '#ffd968';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ex, ey - 4, 6, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#5c4510';
      ctx.beginPath(); ctx.arc(ex, ey + 3, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = `700 13px ${FONT_UI}`;
    const label = gateOpen ? 'WAY OUT' : 'LOCKED GATE';
    const labelWidth = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(8,13,20,0.82)';
    roundedRect(ctx, ex - labelWidth / 2, ey - 52, labelWidth, 20, 6);
    ctx.fill();
    ctx.fillStyle = gateOpen ? '#fff3c4' : '#ffd98a';
    ctx.textAlign = 'center';
    ctx.fillText(label, ex, ey - 41);
  }

  function drawWisps(state, camera, now) {
    for (const wisp of state.wisps) {
      const wx = BOARD.x + (wisp.px + 0.5 - camera.x) * CELL;
      const wy = BOARD.y + (wisp.py + 0.5 - camera.y) * CELL + Math.sin(wisp.phase) * 3;
      const halo = ctx.createRadialGradient(wx, wy, 1, wx, wy, 40);
      halo.addColorStop(0, 'rgba(170,225,255,0.75)');
      halo.addColorStop(1, 'rgba(170,225,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(wx, wy, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(225,246,255,0.92)';
      ctx.beginPath();
      ctx.arc(wx, wy - 3, 11, Math.PI, 0);
      ctx.lineTo(wx + 11, wy + 12);
      for (let i = 0; i < 4; i += 1) {
        ctx.lineTo(wx + 8 - i * 5.5, wy + 7 + Math.sin(now * 7 + i * 1.8 + wisp.phase) * 3);
      }
      ctx.lineTo(wx - 11, wy + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#17324a';
      ctx.beginPath(); ctx.arc(wx - 4, wy - 4, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(wx + 4, wy - 4, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawKeeper(state, camera, now) {
    const player = state.player;
    const kx = BOARD.x + (player.px + 0.5 - camera.x) * CELL;
    const ky = BOARD.y + (player.py + 0.5 - camera.y) * CELL;
    const bob = Math.abs(Math.sin(player.walkPhase)) * 2.2;
    const blink = state.time < state.invulnerableUntil && Math.floor(now * 10) % 2 === 0;
    ctx.globalAlpha = blink ? 0.45 : 1;
    // Shadow, cloak, hood, face, scarf, and the lantern itself.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(kx, ky + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#31556e';
    ctx.beginPath();
    ctx.moveTo(kx, ky - 14 - bob);
    ctx.quadraticCurveTo(kx + 14, ky - 2 - bob, kx + 11, ky + 15);
    ctx.lineTo(kx - 11, ky + 15);
    ctx.quadraticCurveTo(kx - 14, ky - 2 - bob, kx, ky - 14 - bob);
    ctx.fill();
    ctx.fillStyle = '#d64541';
    ctx.fillRect(kx - 8, ky - 6 - bob, 16, 5);
    ctx.fillStyle = '#f2c99a';
    ctx.beginPath(); ctx.arc(kx + player.facing.dx * 2, ky - 10 - bob, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#24404f';
    ctx.beginPath(); ctx.arc(kx, ky - 13 - bob, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath(); ctx.arc(kx - 2.6 + player.facing.dx * 2, ky - 10 - bob, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(kx + 2.6 + player.facing.dx * 2, ky - 10 - bob, 1.3, 0, Math.PI * 2); ctx.fill();
    const lanternX = kx + (player.facing.dx >= 0 ? 15 : -15);
    const lanternY = ky + 4 - bob + Math.sin(now * 3.2) * 1.6;
    ctx.strokeStyle = '#8a6a35';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(kx + (player.facing.dx >= 0 ? 8 : -8), ky - 2 - bob); ctx.lineTo(lanternX, lanternY - 8); ctx.stroke();
    ctx.fillStyle = '#3a2c14';
    roundedRect(ctx, lanternX - 6, lanternY - 8, 12, 16, 3); ctx.fill();
    ctx.fillStyle = state.oil > 0 ? '#ffd968' : '#7a6a45';
    roundedRect(ctx, lanternX - 4, lanternY - 5, 8, 10, 2); ctx.fill();
    ctx.globalAlpha = 1;
    return { x: kx, y: ky };
  }

  function drawFog(state, keeperScreen, now) {
    const oilScale = state.oil > 0 ? 0.72 + 0.28 * Math.min(1, state.oil / 45) : 0.5;
    const flicker = 1 + Math.sin(now * 7.3) * 0.012 + Math.sin(now * 13.7) * 0.008;
    const clear = LANTERN_RADIUS * CELL * oilScale * flicker;
    const dim = DIM_RADIUS * CELL * oilScale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    ctx.clip();
    const fog = ctx.createRadialGradient(keeperScreen.x, keeperScreen.y, clear * 0.55, keeperScreen.x, keeperScreen.y, dim);
    fog.addColorStop(0, 'rgba(4,8,14,0)');
    fog.addColorStop(0.62, 'rgba(4,8,14,0.16)');
    fog.addColorStop(1, 'rgba(3,6,11,0.58)');
    ctx.fillStyle = fog;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    // The lantern's warm heart.
    const warm = ctx.createRadialGradient(keeperScreen.x, keeperScreen.y, 4, keeperScreen.x, keeperScreen.y, clear * 0.9);
    warm.addColorStop(0, 'rgba(255,205,110,0.20)');
    warm.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    ctx.restore();
  }

  function drawCompassArrow(state, camera, target) {
    const tx = BOARD.x + (target.x + 0.5 - camera.x) * CELL;
    const ty = BOARD.y + (target.y + 0.5 - camera.y) * CELL;
    if (tx > BOARD.x + 30 && tx < BOARD.x + BOARD.width - 30 && ty > BOARD.y + 30 && ty < BOARD.y + BOARD.height - 30) return;
    const cx = BOARD.x + BOARD.width / 2;
    const cy = BOARD.y + BOARD.height / 2;
    const angle = Math.atan2(ty - cy, tx - cx);
    const edgeX = Math.min(Math.max(cx + Math.cos(angle) * (BOARD.width / 2 - 52), BOARD.x + 44), BOARD.x + BOARD.width - 44);
    const edgeY = Math.min(Math.max(cy + Math.sin(angle) * (BOARD.height / 2 - 52), BOARD.y + 44), BOARD.y + BOARD.height - 44);
    ctx.save();
    ctx.translate(edgeX, edgeY);
    ctx.fillStyle = 'rgba(10,16,24,0.78)';
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd968';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.rotate(angle);
    ctx.fillStyle = '#ffd968';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `700 12px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(target.label, edgeX, edgeY + 40);
  }

  function drawParticles(state, camera) {
    for (const particle of state.particles) {
      const px = BOARD.x + (particle.x + 0.5 - camera.x) * CELL;
      const py = BOARD.y + (particle.y + 0.5 - camera.y) * CELL;
      ctx.globalAlpha = 1 - particle.age / particle.life;
      ctx.fillStyle = particle.colour;
      ctx.beginPath(); ctx.arc(px, py, particle.size * CELL, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBoardFrame(state) {
    ctx.strokeStyle = 'rgba(214,178,106,0.55)';
    ctx.lineWidth = 2;
    roundedRect(ctx, BOARD.x - 2, BOARD.y - 2, BOARD.width + 4, BOARD.height + 4, 10);
    ctx.stroke();
    void state;
  }

  function drawMessage(state) {
    if (!state.message || state.time > state.messageUntil) return;
    ctx.font = `600 17px ${FONT_UI}`;
    const width = Math.min(BOARD.width - 80, ctx.measureText(state.message).width + 44);
    const x = BOARD.x + (BOARD.width - width) / 2;
    const y = BOARD.y + BOARD.height - 52;
    ctx.fillStyle = 'rgba(8,13,20,0.86)';
    roundedRect(ctx, x, y, width, 38, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(214,178,106,0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f4e7c3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, BOARD.x + BOARD.width / 2, y + 20, width - 24);
  }

  return {
    context: ctx,
    roundedRect: (x, y, w, h, r) => roundedRect(ctx, x, y, w, h, r),
    drawKeyIcon,
    // One full frame of the hall; the panel and any screen overlay are drawn after this.
    drawHall(state, { gateOpen, compass, now }) {
      drawBackdrop(state, now);
      const camera = cameraFor(state);
      ctx.save();
      ctx.beginPath();
      roundedRect(ctx, BOARD.x, BOARD.y, BOARD.width, BOARD.height, 8);
      ctx.clip();
      if (state.shake > 0) {
        ctx.translate((random.next() - 0.5) * state.shake * 14, (random.next() - 0.5) * state.shake * 14);
      }
      ctx.fillStyle = state.level.theme.fog;
      ctx.fillRect(BOARD.x - 8, BOARD.y - 8, BOARD.width + 16, BOARD.height + 16);
      drawFloorAndWater(state, camera, now);
      drawItems(state, camera, now);
      drawWalls(state, camera, now);
      drawExit(state, camera, now, gateOpen);
      drawWisps(state, camera, now);
      const keeper = drawKeeper(state, camera, now);
      drawParticles(state, camera);
      ctx.restore();
      drawFog(state, keeper, now);
      drawCompassArrow(state, camera, compass);
      drawBoardFrame(state);
      drawMessage(state);
    },
  };
}
