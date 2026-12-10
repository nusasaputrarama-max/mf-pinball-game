// NOVA FLIPPER — the screenshot scenes behind ?shot=start|play|orbit|end.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot (flip when the ball falls
// toward a flipper, launch at a fixed power), so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { STEP, FLIPPERS } from './config.js';
import { makeWorld, startGame, stepWorld, SCREENS } from './game.js';

const SAMPLE_SECONDS = { start: 0, play: 60, orbit: 120, end: 600 };

/** Distance from a point to a line segment. */
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/** A flipper at rest, as a segment from pivot to tip. */
function restFlipperSegment(side) {
  const pivot = FLIPPERS[side];
  const dir = side === 'left' ? 1 : -1;
  return {
    x1: pivot.pivotX,
    y1: pivot.pivotY,
    x2: pivot.pivotX + dir * Math.cos(FLIPPERS.restAngle) * FLIPPERS.length,
    y2: pivot.pivotY + Math.sin(FLIPPERS.restAngle) * FLIPPERS.length,
  };
}

/**
 * The autopilot's input for one step. `lazy` flips late and sometimes not
 * at all, so the ball drains the way a hurried player's does. Exported so a
 * headless check can play the same game the browser plays.
 */
export function autopilot(world, lazy) {
  const input = {
    leftFlipper: false,
    rightFlipper: false,
    plungerHeld: false,
    launch: false,
    start: false,
    pause: false,
    newGame: false,
  };
  if (world.screen === SCREENS.TITLE || world.screen === SCREENS.GAMEOVER) {
    input.start = true;
    return input;
  }
  if (world.screen === SCREENS.PLUNGE) {
    // Charge the plunger to 85% and let go: the skill-shot band.
    input.plungerHeld = world.plungerCharge < 0.85;
    input.launch = world.plungerCharge >= 0.85;
    return input;
  }
  // Playing: flip when the ball falls onto a flipper. Flip when the ball
  // is close to the flipper's rest position, not when it is far above it:
  // the flipper snaps up in 0.04s, so a flip fired early leaves it
  // standing still by the time the ball arrives, and the shot dies. A
  // flip fired as the ball touches the flipper throws it with the snap.
  const ball = world.ball;
  const zones = [
    { key: 'leftFlipper', side: 'left', pivotX: 230, pivotY: 735 },
    { key: 'rightFlipper', side: 'right', pivotX: 370, pivotY: 735 },
  ];
  for (const zone of zones) {
    const seg = restFlipperSegment(zone.side);
    const d = distToSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
    const falling = ball.vy > 40;
    const above = ball.y < zone.pivotY + 20;
    const close = d < (lazy ? 12 : 22);
    const skip = lazy && world.rng() < 0.45;
    if (falling && above && close && !skip) input[zone.key] = true;
    // A slow ball resting on a flipper gets flicked back up.
    if (!lazy && Math.abs(ball.vy) < 80 && ball.y > zone.pivotY - 40 && ball.y < zone.pivotY + 10 && Math.abs(ball.x - zone.pivotX) < 100) {
      input[zone.key] = true;
    }
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, orbit or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * The world is always fresh from the seed, so the scene is reproducible.
 */
export function stageShot(name, seed = 1) {
  const world = makeWorld(seed);
  if (name !== 'play' && name !== 'orbit' && name !== 'end') {
    // Title: the table at rest behind the title screen.
    return { world, screen: SCREENS.TITLE, best: 0 };
  }
  const limit = SAMPLE_SECONDS[name] ?? 60;
  const lazy = name === 'end';
  let rampAt = null;
  for (let step = 0; step < limit / STEP; step += 1) {
    stepWorld(world, autopilot(world, lazy), STEP);
    if (name === 'play' && world.screen === SCREENS.PLAY && world.score > 1500 && world.ball.y < 600) break;
    // Catch the ball mid-loop, not at the mouth it entered by.
    if (name === 'orbit' && world.stats.ramps > 0 && rampAt === null) rampAt = step * STEP;
    if (name === 'orbit' && rampAt !== null && step * STEP - rampAt > 0.8) break;
    if (name === 'end' && world.screen === SCREENS.GAMEOVER) break;
  }
  const screen = world.screen === SCREENS.GAMEOVER ? SCREENS.GAMEOVER : SCREENS.PLAY;
  return { world, screen, best: Math.max(world.best, world.score) };
}
