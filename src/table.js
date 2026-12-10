// NOVA FLIPPER — the table itself: flippers, bumpers, targets, lanes,
// the spinner and the comet loop. This file owns the table's state and the
// rules for what happens when the ball touches each feature; the ball's own
// motion lives in physics.js and the game's score and flow in game.js.

import {
  BUMPERS,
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
import { ballSpeed, collideCircle, collideRect, collideSegment, pointInTriangle } from './physics.js';

/** A fresh table: every light off, every target up, flippers at rest. */
export function makeTable() {
  return {
    // Flippers: angle in radians, +pressed while the player holds the key.
    // Both flippers share one angle convention: +0.52 at rest (tip down
    // toward the drain), -0.52 raised. The right flipper mirrors in x only.
    leftFlipper: { angle: FLIPPERS.restAngle, pressed: false, cooldown: 0 },
    rightFlipper: { angle: FLIPPERS.restAngle, pressed: false, cooldown: 0 },
    // Pop bumpers: a flash timer each, for the renderer's glow.
    bumperFlash: BUMPERS.map(() => 0),
    // Drop targets: true while the target stands.
    targetsUp: TARGETS.map(() => true),
    targetResetAt: 0,
    // Rollover lanes N O V A: true once lit this ball.
    lanesLit: LANES.map(() => false),
    inlanesLit: INLANES.map(() => false),
    outlanesLit: OUTLANES.map(() => false),
    // Spinner: angle for the renderer's bar, and a spin speed that decays.
    spinnerAngle: 0,
    spinnerSpeed: 0,
    // Comet loop: while captured, the ball rides `path` at `pathT` (0..1).
    comet: { active: false, pathT: 0, speed: 0, direction: 1 },
    cometFlash: 0,
    // Slingshot cooldowns so one touch kicks once.
    slingCooldown: [0, 0],
    // Plunger: 0..1 while the player holds the launch key.
    plungerCharge: 0,
    // Events this step, for the game to score and sound: {type, ...}.
    events: [],
  };
}

/** The tip of a flipper at its current angle. */
export function flipperTip(side, angle) {
  const pivot = side === 'left' ? FLIPPERS.left : FLIPPERS.right;
  const dir = side === 'left' ? 1 : -1;
  return {
    x: pivot.pivotX + dir * Math.cos(angle) * FLIPPERS.length,
    y: pivot.pivotY + Math.sin(angle) * FLIPPERS.length,
  };
}

/** A point `frac` (0..1) along a flipper at a given angle. */
function flipperPoint(side, angle, frac) {
  const pivot = side === 'left' ? FLIPPERS.left : FLIPPERS.right;
  const tip = flipperTip(side, angle);
  return {
    x: pivot.pivotX + (tip.x - pivot.pivotX) * frac,
    y: pivot.pivotY + (tip.y - pivot.pivotY) * frac,
  };
}

/**
 * Move a flipper toward its pressed or rest angle. While snapping up it moves
 * fast; falling back is slower, which is what makes the flip feel snappy.
 * Returns the angular velocity this step, for the ball collision.
 */
function moveFlipper(flipper, pressed, dt) {
  const target = pressed ? FLIPPERS.activeAngle : FLIPPERS.restAngle;
  const speed = pressed ? FLIPPERS.snapSpeed : FLIPPERS.returnSpeed;
  const prev = flipper.angle;
  const diff = target - prev;
  const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
  flipper.angle = prev + step;
  return step / dt;
}

/**
 * Collide the ball with one flipper. The flipper is a moving segment from its
 * pivot to its tip; its surface velocity at the contact point comes from its
 * angular velocity, so a snapping flipper throws the ball.
 */
function collideFlipper(ball, side, flipper, angularVelocity) {
  const pivot = side === 'left' ? FLIPPERS.left : FLIPPERS.right;
  const tip = flipperTip(side, flipper.angle);
  // Surface velocity at the flipper's midpoint, from the tip function itself:
  // the midpoint a moment later, minus the midpoint now, over that moment.
  const eps = 0.001;
  const midNow = flipperPoint(side, flipper.angle, 0.5);
  const midNext = flipperPoint(side, flipper.angle + angularVelocity * eps, 0.5);
  const surfaceVx = (midNext.x - midNow.x) / eps;
  const surfaceVy = (midNext.y - midNow.y) / eps;
  return collideSegment(ball, pivot.pivotX, pivot.pivotY, tip.x, tip.y, 0.25, surfaceVx, surfaceVy);
}

/** Carry a captured ball along the comet path one step; release it at the far mouth. */
function rideComet(table, ball, dt) {
  const comet = table.comet;
  const length = cometPathLength();
  comet.pathT += (comet.direction * comet.speed * dt) / length;
  const done = comet.direction === 1 ? comet.pathT >= 1 : comet.pathT <= 0;
  const p = cometPoint(Math.max(0, Math.min(1, comet.pathT)));
  ball.x = p.x;
  ball.y = p.y;
  if (done) {
    comet.active = false;
    // Release the ball diagonally toward the far flipper, not straight
    // down: a vertical drop from a mouth feeds the outlane (left) or the
    // plunger lane (right) and kills the rally.
    const towardCenter = comet.direction === 1 ? -1 : 1;
    ball.vx = towardCenter * comet.speed * 0.65;
    ball.vy = comet.speed * 0.45;
    table.cometFlash = 0.6;
    table.events.push({ type: 'rampExit' });
  } else {
    ball.vx = p.tx * comet.speed;
    ball.vy = p.ty * comet.speed;
  }
}
function cometPathLength() {
  let total = 0;
  for (let i = 1; i < COMET.path.length; i += 1) {
    total += Math.hypot(COMET.path[i][0] - COMET.path[i - 1][0], COMET.path[i][1] - COMET.path[i - 1][1]);
  }
  return total;
}

/** The point on the comet path at fraction `t` (0..1), with its tangent. */
function cometPoint(t) {
  const pts = COMET.path;
  let total = cometPathLength();
  let want = t * total;
  for (let i = 1; i < pts.length; i += 1) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (want <= seg) {
      const f = seg === 0 ? 0 : want / seg;
      return {
        x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
        y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f,
        tx: (pts[i][0] - pts[i - 1][0]) / (seg || 1),
        ty: (pts[i][1] - pts[i - 1][1]) / (seg || 1),
      };
    }
    want -= seg;
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  return { x: last[0], y: last[1], tx: Math.sign(last[0] - prev[0]), ty: Math.sign(last[1] - prev[1]) };
}

/**
 * Step the table one fixed step against the ball. `input` carries the two
 * flipper buttons; `now` is the game clock in seconds. Returns nothing: hits
 * are reported through `table.events`, which the game drains each step.
 */
export function stepTable(table, ball, input, dt, now) {
  table.events.length = 0;

  // Flippers move first; their angular velocity feeds the ball collision.
  const leftOmega = moveFlipper(table.leftFlipper, input.leftFlipper, dt);
  const rightOmega = moveFlipper(table.rightFlipper, input.rightFlipper, dt);
  collideFlipper(ball, 'left', table.leftFlipper, leftOmega);
  collideFlipper(ball, 'right', table.rightFlipper, rightOmega);

  // While the ball rides the comet loop it follows the path and touches
  // nothing else: flippers still move, but no wall or feature can grab it.
  if (table.comet.active) {
    rideComet(table, ball, dt);
    if (table.cometFlash > 0) table.cometFlash -= dt;
    return;
  }

  // Static walls.
  for (const w of WALLS) collideSegment(ball, w.x1, w.y1, w.x2, w.y2, w.rest);

  // Pop bumpers: a hit kicks the ball, lights the bumper and scores.
  for (let i = 0; i < BUMPERS.length; i += 1) {
    const b = BUMPERS[i];
    if (collideCircle(ball, b.x, b.y, b.r, b.rest)) {
      table.bumperFlash[i] = 0.18;
      table.events.push({ type: 'bumper', index: i });
    }
    if (table.bumperFlash[i] > 0) table.bumperFlash[i] -= dt;
  }

  // Slingshots: one kick per touch, then a short cooldown.
  for (let i = 0; i < SLINGS.length; i += 1) {
    const s = SLINGS[i];
    if (table.slingCooldown[i] > 0) table.slingCooldown[i] -= dt;
    const [a, b, c] = s.points;
    if (
      table.slingCooldown[i] <= 0 &&
      pointInTriangle(ball.x, ball.y, a[0], a[1], b[0], b[1], c[0], c[1])
    ) {
      ball.vx = s.kick.x;
      ball.vy = s.kick.y;
      table.slingCooldown[i] = 0.35;
      table.events.push({ type: 'sling', index: i });
    }
  }

  // Drop targets: a standing target falls when the ball hits it.
  for (let i = 0; i < TARGETS.length; i += 1) {
    if (!table.targetsUp[i]) continue;
    const t = TARGETS[i];
    if (collideRect(ball, t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 0.4)) {
      table.targetsUp[i] = false;
      table.events.push({ type: 'target', index: i });
      if (table.targetsUp.every((up) => !up)) {
        table.targetResetAt = now + 1.2;
        table.events.push({ type: 'targetBank' });
      }
    }
  }
  if (table.targetResetAt > 0 && now >= table.targetResetAt) {
    table.targetsUp = TARGETS.map(() => true);
    table.targetResetAt = 0;
  }

  // Rollover lanes: rolling through lights the letter once per ball.
  for (let i = 0; i < LANES.length; i += 1) {
    const lane = LANES[i];
    const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
    if (!table.lanesLit[i] && d < lane.r + ball.r) {
      table.lanesLit[i] = true;
      table.events.push({ type: 'lane', index: i });
      if (table.lanesLit.every(Boolean)) table.events.push({ type: 'nova' });
    }
  }
  for (let i = 0; i < INLANES.length; i += 1) {
    const lane = INLANES[i];
    const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
    if (!table.inlanesLit[i] && d < lane.r + ball.r) {
      table.inlanesLit[i] = true;
      table.events.push({ type: 'inlane', index: i });
    }
  }
  for (let i = 0; i < OUTLANES.length; i += 1) {
    const lane = OUTLANES[i];
    const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
    if (!table.outlanesLit[i] && d < lane.r + ball.r) {
      table.outlanesLit[i] = true;
      table.events.push({ type: 'outlane', index: i });
    }
  }

  // Spinner: crossing the slot spins the bar and scores.
  if (
    Math.abs(ball.x - SPINNER.x) < SPINNER.w / 2 + ball.r &&
    ball.y > SPINNER.y - SPINNER.h / 2 &&
    ball.y < SPINNER.y + SPINNER.h / 2 &&
    Math.abs(ball.vy) > 120
  ) {
    table.spinnerSpeed = 14;
    table.events.push({ type: 'spinner' });
  }
  table.spinnerAngle += table.spinnerSpeed * dt;
  table.spinnerSpeed *= 1 - 2.2 * dt;
  if (Math.abs(table.spinnerSpeed) < 0.05) table.spinnerSpeed = 0;

  // Comet loop: a fast ball entering a mouth rides the orbit to the other side.
  const comet = table.comet;
  if (!comet.active) {
    const speed = ballSpeed(ball);
    const inLeft = Math.hypot(ball.x - COMET.leftMouth.x, ball.y - COMET.leftMouth.y) < COMET.leftMouth.r + ball.r;
    const inRight = Math.hypot(ball.x - COMET.rightMouth.x, ball.y - COMET.rightMouth.y) < COMET.rightMouth.r + ball.r;
    if (speed > COMET.minSpeed && ball.vy < -80) {
      if (inLeft) {
        comet.active = true;
        comet.pathT = 0;
        comet.speed = speed;
        comet.direction = 1;
        table.events.push({ type: 'ramp' });
      } else if (inRight) {
        comet.active = true;
        comet.pathT = 1;
        comet.speed = speed;
        comet.direction = -1;
        table.events.push({ type: 'ramp' });
      }
    }
  }
  if (table.cometFlash > 0) table.cometFlash -= dt;

  // The plunger lane floor: the ball rests on the spring until launched.
  if (ball.x > PLUNGER.x - 22 && ball.x < FIELD.width - 4 && ball.y > PLUNGER.restY - 4 && ball.vy >= 0) {
    ball.y = PLUNGER.restY;
    ball.vy = 0;
    ball.vx = 0;
  }
}
