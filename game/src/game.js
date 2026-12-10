// NOVA FLIPPER — the game itself: screens, scoring, rules and the ball.
// This file ties physics.js and table.js together into a playable game. It
// is DOM-free, so the same code runs in the browser and in a headless Node
// check that plays the game forward to prove it works.

import {
  BALLS_PER_GAME,
  BALL_SAVE_SECONDS,
  FIELD,
  PLUNGER,
  SCORE,
  MAX_MULTIPLIER,
} from './config.js';
import { makeBall, stepBall } from './physics.js';
import { makeTable, stepTable } from './table.js';
import { mulberry32 } from './random.js';
import { sfx } from './audio.js';

export const SCREENS = {
  TITLE: 'title',
  PLUNGE: 'plunge',
  PLAY: 'play',
  GAMEOVER: 'gameover',
};

/** A fresh world, seeded so a staged scene always plays the same way. */
export function makeWorld(seed = 1) {
  return {
    seed,
    rng: mulberry32(seed),
    table: makeTable(),
    ball: makeBall(PLUNGER.x, PLUNGER.restY),
    screen: SCREENS.TITLE,
    time: 0,
    score: 0,
    best: 0,
    ballsLeft: BALLS_PER_GAME,
    multiplier: 1,
    saveUntil: 0,
    // A ball gets one save per ball: after it is saved once, the next
    // drain costs it, or a ball that drains inside every save window
    // would never die.
    savedThisBall: false,
    launchedAt: 0,
    launchPower: 0,
    skillPending: false,
    plungerCharge: 0,
    message: 'PRESS SPACE TO START',
    messageUntil: 0,
    stats: { bumpers: 0, ramps: 0, lanes: 0, targets: 0 },
  };
}

/** Reset the per-ball lights (lanes, inlanes, outlanes, targets) for a new ball. */
function resetBallLights(world) {
  world.table.lanesLit = world.table.lanesLit.map(() => false);
  world.table.inlanesLit = world.table.inlanesLit.map(() => false);
  world.table.outlanesLit = world.table.outlanesLit.map(() => false);
  world.table.targetsUp = world.table.targetsUp.map(() => true);
  world.table.targetResetAt = 0;
}

/** Start a new game from the title or game-over screen. */
export function startGame(world) {
  world.table = makeTable();
  world.ball = makeBall(PLUNGER.x, PLUNGER.restY);
  world.screen = SCREENS.PLUNGE;
  world.score = 0;
  world.ballsLeft = BALLS_PER_GAME;
  world.multiplier = 1;
  world.plungerCharge = 0;
  world.skillPending = false;
  world.savedThisBall = false;
  world.stats = { bumpers: 0, ramps: 0, lanes: 0, targets: 0 };
  showMessage(world, 'BALL 1 — LAUNCH!', 3);
}

/** Park the ball on the plunger for the next ball or the next game. */
function parkBall(world) {
  world.ball = makeBall(PLUNGER.x, PLUNGER.restY);
  world.table.comet.active = false;
  world.screen = SCREENS.PLUNGE;
  world.plungerCharge = 0;
  world.skillPending = false;
}

/** Show a banner message on the side panel until `seconds` pass. */
export function showMessage(world, text, seconds = 2) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

/** The bonus banked when a ball drains: lit letters and downed targets, times the multiplier. */
function drainBonus(world) {
  const lit = world.table.lanesLit.filter(Boolean).length;
  const down = world.table.targetsUp.filter((up) => !up).length;
  return (lit * 250 + down * 150) * world.multiplier;
}

/** Lose the ball: count the bonus, spend a ball, or end the game. */
function loseBall(world) {
  const bonus = drainBonus(world);
  if (bonus > 0) {
    world.score += bonus;
    showMessage(world, `BONUS +${bonus.toLocaleString('en-US')}`, 2.5);
  }
  world.ballsLeft -= 1;
  sfx.drain();
  if (world.ballsLeft > 0) {
    resetBallLights(world);
    world.savedThisBall = false;
    parkBall(world);
    showMessage(world, `BALL ${BALLS_PER_GAME - world.ballsLeft + 1} — LAUNCH!`, 2.5);
  } else {
    world.best = Math.max(world.best, world.score);
    world.screen = SCREENS.GAMEOVER;
    showMessage(world, 'GAME OVER', 60);
    sfx.gameOver();
  }
}

/** Score a table event, applying the multiplier where the rules say so. */
function scoreEvent(world, event) {
  const m = world.multiplier;
  switch (event.type) {
    case 'bumper':
      world.score += SCORE.bumper * m;
      world.stats.bumpers += 1;
      sfx.bumper();
      break;
    case 'sling':
      world.score += SCORE.sling * m;
      sfx.sling();
      break;
    case 'lane':
      world.score += SCORE.lane * m;
      world.stats.lanes += 1;
      sfx.lane();
      break;
    case 'inlane':
    case 'outlane':
      world.score += SCORE.inlane * m;
      sfx.lane();
      break;
    case 'target':
      world.score += SCORE.target * m;
      world.stats.targets += 1;
      sfx.target();
      break;
    case 'targetBank':
      world.score += SCORE.targetBank;
      world.multiplier = Math.min(MAX_MULTIPLIER, world.multiplier + 1);
      showMessage(world, `ALL TARGETS DOWN +${SCORE.targetBank} — MULTIPLIER x${world.multiplier}`, 2.5);
      sfx.targetBank();
      break;
    case 'nova':
      world.score += SCORE.novaComplete;
      world.multiplier = Math.min(MAX_MULTIPLIER, world.multiplier + 1);
      showMessage(world, `N-O-V-A COMPLETE +${SCORE.novaComplete} — MULTIPLIER x${world.multiplier}`, 2.5);
      sfx.nova();
      break;
    case 'ramp':
      world.score += SCORE.ramp;
      world.stats.ramps += 1;
      showMessage(world, `COMET LOOP +${SCORE.ramp}`, 2);
      sfx.ramp();
      break;
    case 'rampExit':
      break;
    case 'spinner':
      world.score += SCORE.spinner * m;
      sfx.spinner();
      break;
    default:
      break;
  }
}

/**
 * Step the world one fixed step. `input` is {leftFlipper, rightFlipper,
 * plungerHeld, launch, start}: the buttons held this step, and `launch` /
 * `start` true only on the step the button went down. Sounds fire here; in a
 * headless run they are no-ops.
 */
export function stepWorld(world, input, dt) {
  world.time += dt;
  const table = world.table;

  if (world.screen === SCREENS.TITLE) {
    if (input.start) startGame(world);
    return;
  }
  if (world.screen === SCREENS.GAMEOVER) {
    if (input.start) startGame(world);
    return;
  }

  if (world.screen === SCREENS.PLUNGE) {
    // The ball waits on the spring. Holding the key charges the plunger;
    // releasing it launches the ball.
    if (input.plungerHeld) {
      world.plungerCharge = Math.min(1, world.plungerCharge + dt * 1.3);
    }
    if (input.launch && world.plungerCharge > 0) {
      const power = PLUNGER.minPower + world.plungerCharge * (PLUNGER.maxPower - PLUNGER.minPower);
      world.ball.vy = -power;
      world.ball.vx = 0;
      world.launchPower = world.plungerCharge;
      world.launchedAt = world.time;
      world.saveUntil = world.time + BALL_SAVE_SECONDS;
      world.skillPending =
        world.launchPower >= PLUNGER.skillLow && world.launchPower <= PLUNGER.skillHigh;
      world.plungerCharge = 0;
      world.screen = SCREENS.PLAY;
      sfx.launch();
    }
    // Flippers still animate on the plunger screen, for the feel of it.
    stepTable(table, world.ball, input, dt, world.time);
    return;
  }

  // Playing: the ball moves, the table reacts, events score.
  if (!table.comet.active) stepBall(world.ball);
  stepTable(table, world.ball, input, dt, world.time);
  for (const event of table.events) scoreEvent(world, event);

  // A weak launch that falls back into the plunger lane parks the ball
  // again, so the player can launch once more instead of being stuck.
  if (
    world.ball.x > PLUNGER.x - 22 &&
    world.ball.y >= PLUNGER.restY - 2 &&
    Math.abs(world.ball.vy) < 5
  ) {
    world.screen = SCREENS.PLUNGE;
    world.plungerCharge = 0;
    world.skillPending = false;
  }

  // Skill shot: a launch in the power band that reaches the top of the arch
  // within a second and a half.
  if (world.skillPending) {
    if (world.ball.y < 140 && world.time - world.launchedAt < 1.5) {
      world.score += SCORE.skillShot;
      world.skillPending = false;
      showMessage(world, `SKILL SHOT +${SCORE.skillShot}`, 2.5);
      sfx.nova();
    } else if (world.time - world.launchedAt >= 1.5) {
      world.skillPending = false;
    }
  }

  // The drain: below the table, the ball is gone.
  if (world.ball.y > FIELD.height + 24) {
    if (world.time < world.saveUntil && !world.savedThisBall) {
      // Ball save: the ball comes back to the plunger, free, once.
      world.savedThisBall = true;
      parkBall(world);
      showMessage(world, 'BALL SAVE!', 2.5);
      sfx.ballSave();
    } else {
      loseBall(world);
    }
  }
}

/** True when the ball is resting on the plunger, waiting to be launched. */
export function ballParked(world) {
  return world.screen === SCREENS.PLUNGE;
}
