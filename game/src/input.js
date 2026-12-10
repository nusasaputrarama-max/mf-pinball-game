// NOVA FLIPPER — input: keyboard and mouse, turned into one input state.
// The world reads one object per step: which flippers are held, whether the
// plunger key is held, and the one-step edges (launch, start, pause, new
// game). Edges are consumed by read(), so a press acts exactly once.

/** Attach listeners to `canvas` and the window; returns { read }. */
export function makeInput(canvas) {
  const keys = new Set();
  let mouseLeft = false;
  let mouseRight = false;
  let startEdge = false;
  let pauseEdge = false;
  let newEdge = false;
  let prevPlungerHeld = false;

  const isFlipperLeft = (code) => code === 'KeyZ' || code === 'ArrowLeft';
  const isFlipperRight = (code) => code === 'Slash' || code === 'ArrowRight';
  const isPlunger = (code) => code === 'Space' || code === 'ArrowDown';

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (isPlunger(event.code) || event.code === 'Enter') startEdge = true;
    if (event.code === 'KeyP') pauseEdge = true;
    if (event.code === 'KeyN') newEdge = true;
    // Space scrolls the page; the game owns it.
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouseLeft = false;
    mouseRight = false;
  });

  // Mouse: pressing the left or right half of the table flips that flipper;
  // a click anywhere starts the game from the title screen.
  const tableHalf = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    return x < 620 ? 'left' : 'right';
  };
  canvas.addEventListener('pointerdown', (event) => {
    startEdge = true;
    if (tableHalf(event) === 'left') mouseLeft = true;
    else mouseRight = true;
    canvas.setPointerCapture(event.pointerId);
  });
  const releaseMouse = () => {
    mouseLeft = false;
    mouseRight = false;
  };
  canvas.addEventListener('pointerup', releaseMouse);
  canvas.addEventListener('pointercancel', releaseMouse);

  /**
   * The input state for this step. `launch` is true only on the step the
   * plunger key is released after being held; `start`, `pause` and `newGame`
   * are true only on the step their key went down.
   */
  function read() {
    const plungerHeld = keys.has('Space') || keys.has('ArrowDown');
    const input = {
      leftFlipper: keys.has('KeyZ') || keys.has('ArrowLeft') || mouseLeft,
      rightFlipper: keys.has('Slash') || keys.has('ArrowRight') || mouseRight,
      plungerHeld,
      launch: prevPlungerHeld && !plungerHeld,
      start: startEdge,
      pause: pauseEdge,
      newGame: newEdge,
    };
    prevPlungerHeld = plungerHeld;
    startEdge = false;
    pauseEdge = false;
    newEdge = false;
    return input;
  }

  return { read };
}
