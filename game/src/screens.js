// The screens around the run: title, how-to, pause, a hall cleared and the whole atlas
// charted. Each is a card over the living maze, so the game never hides behind a menu.
import { BOARD, FONT_DISPLAY, FONT_UI, VIEW } from './config.js';
import { formatClock } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_VICTORY = 'victory';

function card(ctx, renderer, width, height) {
  const x = BOARD.x + (BOARD.width - width) / 2;
  const y = BOARD.y + (BOARD.height - height) / 2;
  ctx.fillStyle = 'rgba(5,9,15,0.55)';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  void VIEW;
  ctx.fillStyle = 'rgba(12,19,28,0.96)';
  renderer.roundedRect(x, y, width, height, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,178,106,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y, width, height };
}

function centred(ctx, text, x, y, font, colour) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function stars(ctx, cx, y, earned) {
  for (let i = 0; i < 3; i += 1) {
    const sx = cx + (i - 1) * 58;
    ctx.fillStyle = i < earned ? '#ffd968' : '#3c4c5e';
    ctx.beginPath();
    for (let p = 0; p < 10; p += 1) {
      const angle = -Math.PI / 2 + (p * Math.PI) / 5;
      const radius = p % 2 === 0 ? 24 : 10.5;
      const px = sx + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
}

export function createScreens(ctx, renderer) {
  function drawTitle(state, best) {
    const box = card(ctx, renderer, 640, 520);
    const cx = box.x + box.width / 2;
    centred(ctx, 'THE SUNKEN ATLAS', cx, box.y + 74, `700 52px ${FONT_DISPLAY}`, '#f0dcab');
    centred(ctx, 'five flooded halls · one lantern · every corridor charted by your own feet', cx, box.y + 118, `500 16.5px ${FONT_UI}`, '#9fb4c6');
    const lines = [
      ['Find the brass keys', 'they hide in dead ends; the gate to the way out stays locked without them'],
      ['Chart the atlas', 'your map fills in as you walk — blank parchment is a wrong turn waiting'],
      ['Mind the oil & the wisps', 'oil burns down and shrinks your light; a wisp sends you to the last shrine, +10s'],
      ['Beat the par', 'every run is timed and every step counted, against a par time and par moves'],
    ];
    lines.forEach(([head, body], i) => {
      const y = box.y + 172 + i * 56;
      centred(ctx, head, cx, y, `700 20px ${FONT_UI}`, '#ffd968');
      centred(ctx, body, cx, y + 24, `500 15px ${FONT_UI}`, '#c7d5e2');
    });
    centred(ctx, 'WASD / arrows to walk · click a charted corridor to stroll there', cx, box.y + 408, `600 15.5px ${FONT_UI}`, '#8fa3b5');
    ctx.fillStyle = '#d64541';
    renderer.roundedRect(cx - 130, box.y + 432, 260, 52, 12);
    ctx.fill();
    centred(ctx, '▶  ENTER THE FIRST HALL', cx, box.y + 459, `700 18px ${FONT_UI}`, '#ffffff');
    if (best > 0) centred(ctx, `best score ${best.toLocaleString('en-US')}`, cx, box.y + 500, `500 14px ${FONT_UI}`, '#71869a');
    void state;
  }

  function drawPaused() {
    const box = card(ctx, renderer, 440, 250);
    const cx = box.x + box.width / 2;
    centred(ctx, 'PAUSED', cx, box.y + 62, `700 40px ${FONT_DISPLAY}`, '#f0dcab');
    centred(ctx, 'The lantern waits. The water does not.', cx, box.y + 108, `500 16px ${FONT_UI}`, '#9fb4c6');
    centred(ctx, 'P / Esc resume · R restart hall · M sound', cx, box.y + 158, `600 15.5px ${FONT_UI}`, '#c7d5e2');
    centred(ctx, 'Click anywhere to resume', cx, box.y + 202, `500 14.5px ${FONT_UI}`, '#71869a');
  }

  function drawClear(state, isFinal) {
    const clear = state.lastClear;
    const box = card(ctx, renderer, 620, isFinal ? 540 : 500);
    const cx = box.x + box.width / 2;
    centred(ctx, isFinal ? 'THE ATLAS IS COMPLETE' : 'HALL CHARTED', cx, box.y + 58, `700 42px ${FONT_DISPLAY}`, '#f0dcab');
    centred(ctx, clear.levelName, cx, box.y + 98, `600 17px ${FONT_UI}`, state.level.theme.accent);
    stars(ctx, cx, box.y + 148, clear.stars);
    const rows = [
      ['Time', `${formatClock(clear.time)}  (par ${formatClock(clear.parSeconds)})`],
      ['Moves counted', `${clear.moves}  (par ${clear.parMoves})`],
      ['Gems gathered', `${clear.gems} / ${clear.gemsTotal}`],
      ['Atlas charted', `${clear.charted}% of this hall`],
      ['Hall bonus', `+${clear.bonus.toLocaleString('en-US')}`],
      ['Score', clear.score.toLocaleString('en-US')],
    ];
    rows.forEach(([label, value], i) => {
      const y = box.y + 204 + i * 38;
      ctx.font = `500 17px ${FONT_UI}`;
      ctx.fillStyle = '#8fa3b5';
      ctx.textAlign = 'left';
      ctx.fillText(label, box.x + 90, y);
      ctx.font = `700 19px ${FONT_UI}`;
      ctx.fillStyle = '#f4e7c3';
      ctx.textAlign = 'right';
      ctx.fillText(value, box.x + box.width - 90, y);
    });
    const buttonY = box.y + box.height - 76;
    ctx.fillStyle = '#d64541';
    renderer.roundedRect(cx - 150, buttonY, 300, 52, 12);
    ctx.fill();
    centred(ctx, isFinal ? '▶  CHART IT AGAIN' : '▶  DESCEND TO THE NEXT HALL', cx, buttonY + 27, `700 17px ${FONT_UI}`, '#ffffff');
  }

  return {
    drawScreen(screen, state, best) {
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_CLEAR) drawClear(state, false);
      else if (screen === SCREEN_VICTORY) drawClear(state, true);
    },
  };
}
