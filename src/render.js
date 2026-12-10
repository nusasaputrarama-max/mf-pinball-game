// NOVA FLIPPER — the renderer: every pixel of the table is drawn in code.
// No image assets: the space, the table, the lights and the ball are canvas
// shapes and gradients. `render(ctx, world, now)` draws one frame; `now` is
// the animation clock in seconds, so a screenshot scene can freeze it.

import {
  BUMPERS,
  COLORS,
  COMET,
  FIELD,
  FLIPPERS,
  INLANES,
  LANES,
  OUTLANES,
  PLUNGER,
  SLINGS,
  SPINNER,
  TARGETS,
  WALLS,
} from './config.js';
import { flipperTip } from './table.js';
import { mulberry32, range } from './random.js';
import { SCREENS } from './game.js';

export const CANVAS = { width: 1240, height: 800 };

// The playfield (600x800) sits at this offset and scale inside the canvas;
// the right side holds the score panel.
const TX = 30;
const TY = 20;
const S = 0.94;
const X = (x) => TX + x * S;
const Y = (y) => TY + y * S;

// The starfield, fixed once from a seed so every frame matches.
const STARS = (() => {
  const rng = mulberry32(99);
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({ x: range(rng, 0, CANVAS.width), y: range(rng, 0, CANVAS.height), r: range(rng, 0.6, 2.1), a: range(rng, 0.3, 1) });
  }
  return stars;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The deep-space background: gradient, nebula blobs, stars. */
function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
  g.addColorStop(0, COLORS.spaceTop);
  g.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const blobs = [
    { x: 180, y: 140, r: 260, c: 'rgba(124, 58, 237, 0.20)' },
    { x: 1120, y: 640, r: 300, c: 'rgba(14, 165, 233, 0.16)' },
    { x: 900, y: 120, r: 200, c: 'rgba(244, 114, 182, 0.12)' },
  ];
  for (const b of blobs) {
    const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    rg.addColorStop(0, b.c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  for (const s of STARS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The playfield surface and its neon rails. */
function drawTableShell(ctx) {
  ctx.save();
  ctx.fillStyle = COLORS.table;
  roundRect(ctx, X(6), Y(6), (FIELD.width - 12) * S, (FIELD.height - 12) * S, 22);
  ctx.fill();
  ctx.strokeStyle = COLORS.tableEdge;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.tableEdge;
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.restore();

  // The orbit guide: a faint dashed arc so the comet loop reads as a ramp.
  ctx.save();
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  COMET.path.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(X(px), Y(py));
    else ctx.lineTo(X(px), Y(py));
  });
  ctx.stroke();
  ctx.restore();

  // Walls as neon rails.
  ctx.save();
  ctx.strokeStyle = COLORS.rail;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.shadowColor = COLORS.rail;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (const w of WALLS) {
    ctx.moveTo(X(w.x1), Y(w.y1));
    ctx.lineTo(X(w.x2), Y(w.y2));
  }
  ctx.stroke();
  ctx.restore();

  // "DRAIN" under the flippers, where a lost ball goes.
  ctx.save();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('D R A I N', X(300), Y(786));
  ctx.restore();
}

/** A pop bumper: ring, cap, and a glow while its flash runs. */
function drawBumpers(ctx, world) {
  for (let i = 0; i < BUMPERS.length; i += 1) {
    const b = BUMPERS[i];
    const flash = world.table.bumperFlash[i];
    ctx.save();
    if (flash > 0) {
      ctx.shadowColor = COLORS.bumperLit;
      ctx.shadowBlur = 26;
    }
    const g = ctx.createRadialGradient(X(b.x) - 6, Y(b.y) - 6, 2, X(b.x), Y(b.y), b.r * S);
    g.addColorStop(0, flash > 0 ? COLORS.bumperLit : '#fbcfe8');
    g.addColorStop(1, COLORS.bumper);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(X(b.x), Y(b.y), b.r * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(X(b.x), Y(b.y), b.r * S * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Slingshots: two triangles above the flippers. */
function drawSlings(ctx) {
  for (const s of SLINGS) {
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.points.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(X(px), Y(py));
      else ctx.lineTo(X(px), Y(py));
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** Drop targets: amber while standing, dark once dropped. */
function drawTargets(ctx, world) {
  for (let i = 0; i < TARGETS.length; i += 1) {
    const t = TARGETS[i];
    const up = world.table.targetsUp[i];
    ctx.save();
    ctx.fillStyle = up ? COLORS.target : '#3f3f46';
    ctx.strokeStyle = up ? '#92400e' : '#27272a';
    ctx.lineWidth = 2;
    roundRect(ctx, X(t.x - t.w / 2), Y(t.y - t.h / 2 + (up ? 0 : 12)), t.w * S, t.h * S, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** Rollover lane lights: a ring and its letter, green when lit. */
function drawLanes(ctx, world) {
  const drawSet = (list, litList, label) => {
    list.forEach((lane, i) => {
      const lit = litList[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(X(lane.x), Y(lane.y), lane.r * S, 0, Math.PI * 2);
      ctx.fillStyle = lit ? COLORS.laneLit : COLORS.laneDark;
      if (lit) {
        ctx.shadowColor = COLORS.laneLit;
        ctx.shadowBlur = 16;
      }
      ctx.fill();
      ctx.strokeStyle = lit ? '#14532d' : '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = lit ? '#052e16' : '#cbd5e1';
      ctx.font = '700 15px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label[i], X(lane.x), Y(lane.y) + 1);
      ctx.restore();
    });
  };
  drawSet(LANES, world.table.lanesLit, ['N', 'O', 'V', 'A']);
  drawSet(INLANES, world.table.inlanesLit, ['<', '>']);
  drawSet(OUTLANES, world.table.outlanesLit, ['<', '>']);
}

/** The spinner: a bar that spins when the ball crosses its slot. */
function drawSpinner(ctx, world) {
  const { x, y } = SPINNER;
  ctx.save();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(X(x), Y(y - SPINNER.h / 2));
  ctx.lineTo(X(x), Y(y + SPINNER.h / 2));
  ctx.stroke();
  ctx.translate(X(x), Y(y));
  ctx.rotate(world.table.spinnerAngle);
  ctx.fillStyle = COLORS.gold;
  ctx.shadowColor = COLORS.gold;
  ctx.shadowBlur = 8;
  roundRect(ctx, -3, -SPINNER.h / 2 * S, 6, SPINNER.h * S, 3);
  ctx.fill();
  ctx.restore();
}

/** The comet loop mouths: glowing gates at each end of the orbit. */
function drawCometMouths(ctx, world) {
  for (const mouth of [COMET.leftMouth, COMET.rightMouth]) {
    ctx.save();
    const lit = world.table.cometFlash > 0;
    ctx.beginPath();
    ctx.arc(X(mouth.x), Y(mouth.y), mouth.r * S, 0, Math.PI * 2);
    ctx.fillStyle = lit ? 'rgba(103, 232, 249, 0.5)' : 'rgba(103, 232, 249, 0.12)';
    if (lit) {
      ctx.shadowColor = '#67e8f9';
      ctx.shadowBlur = 20;
    }
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#a5f3fc';
    ctx.font = '700 12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOOP', X(mouth.x), Y(mouth.y));
    ctx.restore();
  }
}

/** The two flippers, drawn as capsules from pivot to tip. */
function drawFlippers(ctx, world) {
  for (const side of ['left', 'right']) {
    const flipper = side === 'left' ? world.table.leftFlipper : world.table.rightFlipper;
    const pivot = side === 'left' ? FLIPPERS.left : FLIPPERS.right;
    const tip = flipperTip(side, flipper.angle);
    ctx.save();
    ctx.strokeStyle = COLORS.flipper;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(X(pivot.pivotX), Y(pivot.pivotY));
    ctx.lineTo(X(tip.x), Y(tip.y));
    ctx.stroke();
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.arc(X(tip.x), Y(tip.y), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The plunger: lane, spring and the charge meter beside it. */
function drawPlunger(ctx, world) {
  const { x, restY } = PLUNGER;
  ctx.save();
  // Spring under the ball.
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 4; i += 1) {
    const y = Y(restY + 8 + i * 5);
    const xx = X(x + (i % 2 === 0 ? -7 : 7));
    if (i === 0) ctx.moveTo(xx, y);
    else ctx.lineTo(xx, y);
  }
  ctx.stroke();
  // Charge meter: fills as the player holds the launch key.
  if (world.plungerCharge > 0) {
    const h = 120 * world.plungerCharge;
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, X(x + 14), Y(640), 12, 120, 4);
    ctx.fill();
    ctx.fillStyle = world.plungerCharge > 0.8 ? COLORS.gold : COLORS.laneLit;
    roundRect(ctx, X(x + 14), Y(640 + 120 - h), 12, h, 4);
    ctx.fill();
  }
  ctx.restore();
}

/** The ball: a shaded sphere with a specular dot and a soft glow. */
function drawBall(ctx, world) {
  const b = world.ball;
  if (world.screen === SCREENS.TITLE) return;
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.8)';
  ctx.shadowBlur = 12;
  const g = ctx.createRadialGradient(X(b.x) - 3, Y(b.y) - 3, 1, X(b.x), Y(b.y), b.r * S);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#e0f2fe');
  g.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(X(b.x), Y(b.y), b.r * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One row of the side panel: a label and a value. */
function panelRow(ctx, y, label, value, valueColor = COLORS.text, valueSize = 30) {
  ctx.save();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, 640, y);
  ctx.fillStyle = valueColor;
  ctx.font = `700 ${valueSize}px "Courier New", monospace`;
  ctx.fillText(value, 640, y + 34);
  ctx.restore();
}

/** The side panel: score, balls, multiplier, lights, missions, controls. */
function drawPanel(ctx, world, now) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 36, 0.72)';
  roundRect(ctx, 620, 20, 590, 760, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 44px Arial';
  ctx.fillText('NOVA FLIPPER', 640, 78);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 15px Arial';
  ctx.fillText('a pinball game in deep space — flippers, bumpers, ramps, drain', 640, 102);
  ctx.restore();

  panelRow(ctx, 150, 'SCORE', world.score.toLocaleString('en-US'), '#ffffff', 46);
  panelRow(ctx, 228, 'BEST', world.best.toLocaleString('en-US'), COLORS.gold, 26);

  // Balls left, as glowing dots.
  ctx.save();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px Arial';
  ctx.fillText('BALLS', 640, 292);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(652 + i * 30, 312, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < world.ballsLeft ? '#f8fafc' : '#334155';
    if (i < world.ballsLeft) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 8;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px Arial';
  ctx.fillText('MULTIPLIER', 800, 292);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 30px "Courier New", monospace';
  ctx.fillText(`x${world.multiplier}`, 800, 318);
  ctx.restore();

  // NOVA letters and drop targets, as lit boxes.
  const letterRow = (y, label, litList, letters) => {
    ctx.save();
    ctx.fillStyle = COLORS.dim;
    ctx.font = '700 13px Arial';
    ctx.fillText(label, 640, y);
    letters.forEach((ch, i) => {
      const bx = 640 + i * 44;
      ctx.fillStyle = litList[i] ? COLORS.laneLit : '#1e293b';
      if (litList[i]) {
        ctx.shadowColor = COLORS.laneLit;
        ctx.shadowBlur = 10;
      }
      roundRect(ctx, bx, y + 10, 36, 36, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = litList[i] ? '#052e16' : '#cbd5e1';
      ctx.font = '700 20px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, bx + 18, y + 29);
    });
    ctx.restore();
  };
  letterRow(352, 'N-O-V-A  —  light all four for +1000 and a multiplier', world.table.lanesLit, ['N', 'O', 'V', 'A']);
  letterRow(428, 'DROP TARGETS  —  all three down for +1000 and a multiplier', world.table.targetsUp.map((up) => !up), ['1', '2', '3']);

  // Missions.
  ctx.save();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px Arial';
  ctx.fillText('SHOTS WORTH CHASING', 640, 522);
  ctx.fillStyle = COLORS.text;
  ctx.font = '400 15px Arial';
  const missions = [
    'Comet loop (either LOOP gate): 500',
    'Skill shot — launch at 80–92% power: 1000',
    'Spinner, bumpers, lanes: 50–150 each, times multiplier',
    `Comet loops this game: ${world.stats.ramps}   Bumpers hit: ${world.stats.bumpers}`,
  ];
  missions.forEach((m, i) => ctx.fillText('•  ' + m, 640, 546 + i * 22));
  ctx.restore();

  // Controls.
  ctx.save();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px Arial';
  ctx.fillText('CONTROLS', 640, 656);
  ctx.fillStyle = COLORS.text;
  ctx.font = '400 15px Arial';
  const controls = [
    'Z / ←  left flipper      /  or  →  right flipper',
    'Hold SPACE to charge the plunger, release to launch',
    'Click the left / right half of the table to flip',
    'N  new game      P  pause',
  ];
  controls.forEach((c, i) => ctx.fillText(c, 640, 680 + i * 22));
  ctx.restore();

  // The banner message, while it lasts.
  if (world.time < world.messageUntil && world.message) {
    ctx.save();
    const pulse = 0.75 + 0.25 * Math.sin(now * 6);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.gold;
    ctx.font = '800 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, 915, 758);
    ctx.restore();
  }
}

/** The title screen: the table behind a dim veil, the name, the call to play. */
function drawTitle(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 4, 20, 0.55)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px Arial';
  ctx.shadowColor = COLORS.accent;
  ctx.shadowBlur = 24;
  ctx.fillText('NOVA FLIPPER', CANVAS.width / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.text;
  ctx.font = '400 22px Arial';
  ctx.fillText('A pinball game in deep space. Keep the ball alive, light N-O-V-A,', CANVAS.width / 2, 350);
  ctx.fillText('ride the comet loop, and chase a score worth bragging about.', CANVAS.width / 2, 382);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 26px Arial';
  ctx.fillText('PRESS SPACE OR CLICK TO START', CANVAS.width / 2, 450);
  ctx.restore();
}

/** The game-over screen: the final score and the way back in. */
function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 4, 20, 0.6)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 56px Arial';
  ctx.fillText('GAME OVER', CANVAS.width / 2, 300);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 40px "Courier New", monospace';
  ctx.fillText(`FINAL SCORE  ${world.score.toLocaleString('en-US')}`, CANVAS.width / 2, 370);
  ctx.fillStyle = COLORS.text;
  ctx.font = '400 20px Arial';
  ctx.fillText(`Best this session: ${world.best.toLocaleString('en-US')}`, CANVAS.width / 2, 410);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 24px Arial';
  ctx.fillText('PRESS SPACE TO PLAY AGAIN', CANVAS.width / 2, 470);
  ctx.restore();
}

/** Draw one frame of the game. */
export function render(ctx, world, now) {
  drawBackground(ctx);
  drawTableShell(ctx);
  drawBumpers(ctx, world);
  drawSlings(ctx);
  drawTargets(ctx, world);
  drawLanes(ctx, world);
  drawSpinner(ctx, world);
  drawCometMouths(ctx, world);
  drawPlunger(ctx, world);
  drawFlippers(ctx, world);
  drawBall(ctx, world);
  drawPanel(ctx, world, now);
  if (world.screen === SCREENS.TITLE) drawTitle(ctx);
  if (world.screen === SCREENS.GAMEOVER) drawGameOver(ctx, world);
}
