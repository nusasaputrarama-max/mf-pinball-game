// NOVA FLIPPER — the browser entry point.
// Normal play: a requestAnimationFrame loop steps the world at a fixed rate
// and renders it. Screenshot mode (?shot=start|play|orbit|end&seed=N):
// stage the scene, render one frozen frame, and stop — the same code the
// player runs, played forward by the autopilot, so the frame is a real game.

import { STEP } from './config.js';
import { makeWorld, startGame, stepWorld } from './game.js';
import { CANVAS, render } from './render.js';
import { makeInput } from './input.js';
import { stageShot } from './shots.js';
import { ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

if (params.has('shot')) {
  // Screenshot mode: one frozen frame of a staged scene.
  const shot = params.get('shot') ?? 'start';
  const seed = Number(params.get('seed') ?? 1);
  const staged = stageShot(shot, seed);
  staged.world.best = staged.best;
  render(ctx, staged.world, 1.0);
  document.title = `NOVA FLIPPER — shot ${shot}`;
} else {
  // Play mode: a fresh world every load, stepped at a fixed rate.
  const world = makeWorld((Date.now() % 100000) | 0);
  const input = makeInput(canvas);
  let paused = false;
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const inp = input.read();
    if (inp.pause) paused = !paused;
    if (inp.newGame) startGame(world);
    if (inp.start) ensureAudio();
    if (!paused) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 40) {
        stepWorld(world, inp, STEP);
        acc -= STEP;
        guard += 1;
      }
      if (guard >= 40) acc = 0;
    }
    render(ctx, world, now / 1000);
    if (paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 4, 20, 0.6)';
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CANVAS.width / 2, CANVAS.height / 2);
      ctx.font = '400 20px Arial';
      ctx.fillText('Press P to resume', CANVAS.width / 2, CANVAS.height / 2 + 40);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
