// NOVA FLIPPER — circle physics for the ball.
// The ball is a circle with a position, a velocity and a radius. Gravity pulls
// it down; walls, bumpers, targets and flippers push it back. Everything runs
// at a fixed step (see config STEP) so a game played from a seed is exactly
// reproducible, and the renderer never feeds back into the simulation.

import { BALL_RADIUS, GRAVITY, STEP } from './config.js';

/** A fresh ball, parked on the plunger. */
export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL_RADIUS };
}

/** The squared distance between two points. */
function distSq(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

/**
 * The closest point on the segment (x1,y1)-(x2,y2) to (px,py), and how far
 * along the segment it sits (0 at the first end, 1 at the second).
 */
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

/**
 * Push the ball out of a wall segment and bounce it. Returns true when a
 * collision happened. `surfaceVx, surfaceVy` is the velocity of the wall
 * itself at the contact point (zero for a static wall, the flipper's tip
 * speed for a flipper): the bounce is computed against the moving surface,
 * which is what makes a snapping flipper launch the ball.
 */
export function collideSegment(ball, x1, y1, x2, y2, rest, surfaceVx = 0, surfaceVy = 0) {
  const c = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const dSq = dx * dx + dy * dy;
  if (dSq >= ball.r * ball.r || dSq === 0) return false;
  const d = Math.sqrt(dSq);
  const nx = dx / d;
  const ny = dy / d;
  // Push the ball out so it rests exactly on the wall.
  ball.x = c.x + nx * ball.r;
  ball.y = c.y + ny * ball.r;
  // Relative velocity along the normal; bounce only when moving into it.
  const rvx = ball.vx - surfaceVx;
  const rvy = ball.vy - surfaceVy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const impulse = -(1 + rest) * vn;
    ball.vx += impulse * nx;
    ball.vy += impulse * ny;
    // A little tangential drag keeps the ball from sliding forever.
    ball.vx *= 0.995;
    ball.vy *= 0.995;
  }
  return true;
}

/**
 * Push the ball out of a circle (a pop bumper) and bounce it. Returns true
 * on a hit. A bumper's restitution is above 1, so it kicks the ball away
 * harder than it arrived.
 */
export function collideCircle(ball, cx, cy, r, rest) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const minD = ball.r + r;
  const dSq = dx * dx + dy * dy;
  if (dSq >= minD * minD || dSq === 0) return false;
  const d = Math.sqrt(dSq);
  const nx = dx / d;
  const ny = dy / d;
  ball.x = cx + nx * minD;
  ball.y = cy + ny * minD;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impulse = -(1 + rest) * vn;
    ball.vx += impulse * nx;
    ball.vy += impulse * ny;
  }
  return true;
}

/**
 * Push the ball out of an axis-aligned rectangle (a drop target). Returns
 * true on a hit. The rectangle is treated as a solid block; the ball
 * bounces off whichever face it met.
 */
export function collideRect(ball, rx, ry, rw, rh, rest) {
  const nearestX = Math.max(rx, Math.min(ball.x, rx + rw));
  const nearestY = Math.max(ry, Math.min(ball.y, ry + rh));
  const dx = ball.x - nearestX;
  const dy = ball.y - nearestY;
  const dSq = dx * dx + dy * dy;
  if (dSq >= ball.r * ball.r) return false;
  if (dSq === 0) {
    // The ball's centre is inside the rectangle: push it out the top.
    ball.y = ry - ball.r;
    ball.vy = -Math.abs(ball.vy) * rest;
    return true;
  }
  const d = Math.sqrt(dSq);
  const nx = dx / d;
  const ny = dy / d;
  ball.x = nearestX + nx * ball.r;
  ball.y = nearestY + ny * ball.r;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impulse = -(1 + rest) * vn;
    ball.vx += impulse * nx;
    ball.vy += impulse * ny;
  }
  return true;
}

/** True when the ball's centre is inside the triangle (ax,ay)(bx,by)(cx,cy). */
export function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  const a = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
  const b = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
  const c = 1 - a - b;
  return a >= 0 && b >= 0 && c >= 0;
}

/** Advance the ball one fixed step: gravity, then integrate. */
export function stepBall(ball) {
  ball.vy += GRAVITY * STEP;
  // Cap the speed so a long fall cannot tunnel through a thin wall.
  const speedSq = ball.vx * ball.vx + ball.vy * ball.vy;
  const maxSpeed = 2400;
  if (speedSq > maxSpeed * maxSpeed) {
    const s = maxSpeed / Math.sqrt(speedSq);
    ball.vx *= s;
    ball.vy *= s;
  }
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
}

/** The ball's speed, for gates that need it (the comet loop's entry). */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
