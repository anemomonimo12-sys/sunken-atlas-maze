// The atlas panel: a parchment map that fills in corridor by corridor as the keeper charts
// the hall, above the run's counters — time, moves, keys, gems, lantern oil and score.
import { FONT_DISPLAY, FONT_UI, OIL_FULL, PANEL } from './config.js';
import { cellIndex, DIRECTIONS, hasWall } from './maze.js';
import { formatClock } from './world.js';

export const PANEL_BUTTONS = [
  { id: 'pause', label: 'Pause', x: PANEL.x + 16, y: PANEL.y + PANEL.height - 58, w: 92, h: 40 },
  { id: 'restart', label: 'Restart', x: PANEL.x + 118, y: PANEL.y + PANEL.height - 58, w: 92, h: 40 },
  { id: 'sound', label: 'Sound', x: PANEL.x + 220, y: PANEL.y + PANEL.height - 58, w: 92, h: 40 },
];

export function buttonAtPoint(point) {
  return PANEL_BUTTONS.find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) || null;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

export function createPanel(ctx, renderer) {
  function drawMinimap(state, now) {
    const mapX = PANEL.x + 16;
    const mapY = PANEL.y + 54;
    const mapW = PANEL.width - 32;
    const mapH = 252;
    const { maze, level } = state;
    const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
    const originX = mapX + (mapW - cell * maze.cols) / 2;
    const originY = mapY + (mapH - cell * maze.rows) / 2;

    ctx.fillStyle = '#e9dcba';
    renderer.roundedRect(mapX - 4, mapY - 4, mapW + 8, mapH + 8, 8);
    ctx.fill();
    ctx.fillStyle = '#c3ab7d';
    renderer.roundedRect(mapX, mapY, mapW, mapH, 5);
    ctx.fill();

    // Charted corridors ink themselves in; the rest is blank parchment and rumour.
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (!state.explored[cellIndex(maze, x, y)]) continue;
        ctx.fillStyle = '#f7efD2';
        ctx.fillRect(originX + x * cell, originY + y * cell, cell + 0.6, cell + 0.6);
      }
    }
    ctx.strokeStyle = '#6b5636';
    ctx.lineWidth = Math.max(1.1, cell * 0.22);
    ctx.lineCap = 'round';
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (!state.explored[cellIndex(maze, x, y)]) continue;
        const sx = originX + x * cell;
        const sy = originY + y * cell;
        for (const direction of DIRECTIONS) {
          if (!hasWall(maze, x, y, direction)) continue;
          if (direction.name === 'south' && y < maze.rows - 1) continue;
          if (direction.name === 'east' && x < maze.cols - 1) continue;
          ctx.beginPath();
          if (direction.name === 'north') { ctx.moveTo(sx, sy); ctx.lineTo(sx + cell, sy); }
          if (direction.name === 'south') { ctx.moveTo(sx, sy + cell); ctx.lineTo(sx + cell, sy + cell); }
          if (direction.name === 'west') { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + cell); }
          if (direction.name === 'east') { ctx.moveTo(sx + cell, sy); ctx.lineTo(sx + cell, sy + cell); }
          ctx.stroke();
        }
      }
    }
    const dot = (cellPos, colour, radius) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(originX + (cellPos.x + 0.5) * cell, originY + (cellPos.y + 0.5) * cell, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const key of state.keys) if (!key.taken && state.explored[cellIndex(maze, key.x, key.y)]) dot(key, '#c9920e', cell * 0.34);
    for (const shrine of state.shrines) if (shrine.lit) dot(shrine, '#8a6a35', cell * 0.3);
    // The way out is always marked on the atlas, charted or not: a gold star worth finding.
    const ex = originX + (state.exit.x + 0.5) * cell;
    const ey = originY + (state.exit.y + 0.5) * cell;
    ctx.fillStyle = '#b8860b';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? cell * 0.85 : cell * 0.38;
      const px = ex + Math.cos(angle) * radius;
      const py = ey + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // The keeper, pulsing.
    const pulse = 1 + Math.sin(now * 4) * 0.18;
    dot({ x: state.player.px, y: state.player.py }, '#d64541', cell * 0.42 * pulse);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(originX + (state.player.px + 0.5) * cell, originY + (state.player.py + 0.5) * cell, cell * 0.42 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    const charted = Math.round((state.exploredCount / (maze.cols * maze.rows)) * 100);
    ctx.fillStyle = '#4a3a20';
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillText(`★ WAY OUT`, mapX + 2, mapY + mapH + 18);
    ctx.textAlign = 'right';
    ctx.fillText(`${charted}% CHARTED`, mapX + mapW - 2, mapY + mapH + 18);
    void level;
    return mapY + mapH + 30;
  }

  function counter(x, y, label, value, colour = '#f4e7c3') {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa3b5';
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = colour;
    ctx.font = `700 31px ${FONT_UI}`;
    ctx.fillText(value, x, y + 30);
  }

  function drawPanel(state, { objective, muted, now }) {
    ctx.fillStyle = 'rgba(13,20,29,0.92)';
    renderer.roundedRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(214,178,106,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d5a3';
    ctx.font = `700 21px ${FONT_DISPLAY}`;
    ctx.fillText('YOUR ATLAS', PANEL.x + 16, PANEL.y + 26);
    ctx.fillStyle = '#8fa3b5';
    ctx.font = `500 13px ${FONT_UI}`;
    ctx.textAlign = 'right';
    ctx.fillText('fills as you walk', PANEL.x + PANEL.width - 16, PANEL.y + 27);

    let y = drawMinimap(state, now) + 14;
    const left = PANEL.x + 18;
    const right = PANEL.x + 176;
    counter(left, y, 'TIME', formatClock(state.levelTime), state.levelTime > state.level.parSeconds ? '#ffb84d' : '#f4e7c3');
    counter(right, y, 'MOVES', String(state.levelMoves));
    y += 62;
    ctx.fillStyle = '#71869a';
    ctx.font = `500 13.5px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillText(`par ${formatClock(state.level.parSeconds)}`, left, y);
    ctx.fillText(`par ${state.parMoves} moves`, right, y);
    y += 26;

    // Keys and gems as drawn icons with counts.
    ctx.fillStyle = '#8fa3b5';
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.fillText('BRASS KEYS', left, y);
    ctx.fillText('GEMS', right, y);
    for (let i = 0; i < state.level.keys; i += 1) {
      renderer.drawKeyIcon(left + 16 + i * 40, y + 26, 0.95, i < state.keysHeld ? '#ffd968' : '#46586a');
    }
    ctx.fillStyle = state.level.theme.accent;
    ctx.beginPath();
    const gx = right + 10;
    const gy = y + 26;
    ctx.moveTo(gx, gy - 11); ctx.lineTo(gx + 8, gy); ctx.lineTo(gx, gy + 12); ctx.lineTo(gx - 8, gy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4e7c3';
    ctx.font = `700 24px ${FONT_UI}`;
    ctx.fillText(`${state.gemsHeld} / ${state.level.gems}`, right + 26, y + 27);
    y += 58;

    // Lantern oil: the run's soft clock.
    ctx.fillStyle = '#8fa3b5';
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.fillText('LANTERN OIL', left, y);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    renderer.roundedRect(left, y + 12, PANEL.width - 36, 16, 8);
    ctx.fill();
    const oilFraction = state.oil / OIL_FULL;
    ctx.fillStyle = oilFraction > 0.3 ? '#ffb84d' : '#e05252';
    if (oilFraction > 0.01) {
      renderer.roundedRect(left, y + 12, Math.max(16, (PANEL.width - 36) * oilFraction), 16, 8);
      ctx.fill();
    }
    y += 48;

    counter(left, y, 'SCORE', state.score.toLocaleString('en-US'), '#ffd968');
    counter(right, y, 'HALL', `${state.levelIndex + 1} / 5`);
    y += 70;

    ctx.fillStyle = '#8fa3b5';
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.fillText('OBJECTIVE', left, y);
    ctx.fillStyle = '#e9f0f6';
    ctx.font = `600 16.5px ${FONT_UI}`;
    wrapText(ctx, objective, PANEL.width - 36).forEach((line, i) => {
      ctx.fillText(line, left, y + 24 + i * 21);
    });

    for (const button of PANEL_BUTTONS) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      renderer.roundedRect(button.x, button.y, button.w, button.h, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(214,178,106,0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#e8d5a3';
      ctx.font = `600 15px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText(button.id === 'sound' && muted ? 'Muted' : button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
    }
  }

  return { drawPanel };
}
