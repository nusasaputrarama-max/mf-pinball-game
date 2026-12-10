// NOVA FLIPPER — table constants, layout and scoring.
// Every number that shapes the table lives here, so the physics, the table
// rules and the renderer all read the same table. Playfield coordinates are
// 600 wide by 800 tall, y pointing down, the origin at the top-left corner
// of the playfield.

export const FIELD = { width: 600, height: 800 };
export const BALL_RADIUS = 9;
export const GRAVITY = 1500;
export const STEP = 1 / 240;
export const BALLS_PER_GAME = 3;
export const BALL_SAVE_SECONDS = 5;

// ---- scoring ----
export const SCORE = {
  bumper: 100,
  sling: 50,
  lane: 100,
  inlane: 100,
  outlane: 100,
  target: 150,
  targetBank: 1000,
  novaComplete: 1000,
  ramp: 500,
  spinner: 50,
  skillShot: 1000,
};
export const MAX_MULTIPLIER = 5;

// ---- walls: static line segments {x1,y1,x2,y2,rest} ----
// Outer shell: top arch, side walls, lower guides, plunger lane.
export const WALLS = [
  // Top arch, left to right (an arc approximated by straight runs).
  { x1: 14, y1: 130, x2: 40, y2: 75, rest: 0.4 },
  { x1: 40, y1: 75, x2: 110, y2: 40, rest: 0.4 },
  { x1: 110, y1: 40, x2: 200, y2: 22, rest: 0.4 },
  { x1: 200, y1: 22, x2: 300, y2: 16, rest: 0.4 },
  { x1: 300, y1: 16, x2: 400, y2: 22, rest: 0.4 },
  { x1: 400, y1: 22, x2: 490, y2: 40, rest: 0.4 },
  // The arch over the plunger lane slopes down to the right, so a launched
  // ball meets its underside and is guided left over the divider top (the
  // divider stops at y 80) and around the arch, instead of bouncing back
  // down the lane.
  { x1: 490, y1: 40, x2: 560, y2: 48, rest: 0.4 },
  { x1: 560, y1: 48, x2: 586, y2: 90, rest: 0.4 },
  // Safety ceiling and upper-left wall: the ball must never leave the table
  // shell over the top, whatever corner it catches.
  { x1: 14, y1: 6, x2: 586, y2: 6, rest: 0.3 },
  { x1: 14, y1: 6, x2: 14, y2: 130, rest: 0.35 },
  // Left outer wall down to the lower guide.
  { x1: 14, y1: 130, x2: 14, y2: 580, rest: 0.35 },
  // Left lower guide, sloping in toward the outlane.
  { x1: 14, y1: 580, x2: 100, y2: 700, rest: 0.35 },
  // Right outer wall down to the plunger lane floor (plunger lane is outside it).
  { x1: 586, y1: 90, x2: 586, y2: 757, rest: 0.35 },
  // Right lower guide: it starts at the plunger divider (x 540), never
  // across the plunger lane, and slopes in toward the outlane.
  { x1: 540, y1: 620, x2: 500, y2: 700, rest: 0.35 },
  // Plunger lane divider: the lane is x 540..586. The divider runs the
  // full height to the floor, so the lane is a closed channel open only at
  // the top (it stops at y 80, where a launched ball crosses into the arch).
  { x1: 540, y1: 80, x2: 540, y2: 757, rest: 0.35 },
  // Plunger lane floor: flat, under the ball, never across its launch path.
  { x1: 540, y1: 757, x2: 586, y2: 757, rest: 0.35 },
  // Inlane guides: the walls that feed a rolling ball onto each flipper.
  // Each runs from its outlane divider's foot straight to its flipper's
  // pivot, so a ball in the inlane lands on the flipper, never in a gap.
  { x1: 160, y1: 730, x2: 230, y2: 740, rest: 0.35 },
  { x1: 440, y1: 730, x2: 370, y2: 740, rest: 0.35 },
  // Outlane dividers: the channels beside the inlanes that a ball cannot
  // escape from except by draining.
  { x1: 160, y1: 665, x2: 160, y2: 730, rest: 0.35 },
  { x1: 440, y1: 665, x2: 440, y2: 730, rest: 0.35 },
];

// ---- pop bumpers: circles that kick the ball away ----
export const BUMPERS = [
  { x: 180, y: 235, r: 26, rest: 1.5 },
  { x: 300, y: 205, r: 26, rest: 1.5 },
  { x: 420, y: 235, r: 26, rest: 1.5 },
];

// ---- slingshots: triangles above the flippers that kick the ball ----
export const SLINGS = [
  {
    side: 'left',
    points: [
      [110, 600],
      [170, 655],
      [110, 670],
    ],
    kick: { x: 260, y: -420 },
  },
  {
    side: 'right',
    points: [
      [490, 600],
      [430, 655],
      [490, 670],
    ],
    kick: { x: -260, y: -420 },
  },
];

// ---- rollover lanes: N O V A across the top, lit by rolling through ----
export const LANES = [
  { id: 'N', x: 185, y: 112, r: 20 },
  { id: 'O', x: 265, y: 104, r: 20 },
  { id: 'V', x: 335, y: 104, r: 20 },
  { id: 'A', x: 415, y: 112, r: 20 },
];

// ---- drop targets: a bank of three in the middle of the table ----
export const TARGETS = [
  { id: 0, x: 215, y: 452, w: 42, h: 16 },
  { id: 1, x: 300, y: 452, w: 42, h: 16 },
  { id: 2, x: 385, y: 452, w: 42, h: 16 },
];

// ---- spinner: a lane the ball spins through for points ----
export const SPINNER = { x: 300, y: 315, w: 20, h: 62 };

// ---- comet loop: one orbit with two mouths. A ball that enters a mouth
// moving up fast enough is carried around the top arch and out the other
// mouth. The path is a list of points the ball follows while captured.
export const COMET = {
  minSpeed: 480,
  // The mouths sit just inside the side walls, on the line a fast ball
  // actually travels when a flipper shot sends it up a side. The right
  // mouth stays clear of the plunger lane (x 540+), or every launch would
  // be sucked into the loop on its way up.
  leftMouth: { x: 48, y: 400, r: 32 },
  rightMouth: { x: 515, y: 400, r: 32 },
  // Arc hugging the inside of the top arch, left mouth to right mouth.
  // The right run stays inside the plunger divider (x 540), or the ball
  // would visibly cross that wall while riding the loop.
  path: [
    [48, 400],
    [48, 330],
    [48, 230],
    [70, 130],
    [140, 62],
    [300, 38],
    [460, 62],
    [525, 130],
    [525, 230],
    [522, 330],
    [515, 400],
  ],
};

// ---- inlane / outlane rollover sensors ----
export const INLANES = [
  { id: 'left', x: 192, y: 706, r: 16 },
  { id: 'right', x: 408, y: 706, r: 16 },
];
export const OUTLANES = [
  { id: 'left', x: 108, y: 716, r: 16 },
  { id: 'right', x: 492, y: 716, r: 16 },
];

// ---- flippers ----
export const FLIPPERS = {
  length: 64,
  restAngle: 0.52, // radians below horizontal, tip toward the drain
  activeAngle: -0.52, // radians above horizontal, tip raised
  snapSpeed: 32, // rad/s while snapping up
  returnSpeed: 9, // rad/s while falling back
  left: { pivotX: 230, pivotY: 735 },
  right: { pivotX: 370, pivotY: 735 },
};

// ---- plunger ----
export const PLUNGER = {
  x: 563, // centre of the plunger lane
  restY: 748, // where the ball sits on the spring
  maxPower: 1950, // launch speed at full charge
  minPower: 500, // launch speed at a tap
  skillLow: 0.8, // skill-shot power band
  skillHigh: 0.92,
};

// ---- colours (the table's own palette; no assets) ----
export const COLORS = {
  spaceTop: '#0a0624',
  spaceBottom: '#120a33',
  table: '#141b3d',
  tableEdge: '#22d3ee',
  rail: '#67e8f9',
  bumper: '#f472b6',
  bumperLit: '#fbcfe8',
  target: '#fbbf24',
  laneLit: '#4ade80',
  laneDark: '#1e3a2f',
  flipper: '#e2e8f0',
  ball: '#f8fafc',
  text: '#e2e8f0',
  dim: '#94a3b8',
  accent: '#f472b6',
  gold: '#fbbf24',
};
