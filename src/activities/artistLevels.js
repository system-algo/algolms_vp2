// VP2_M2L3_2 "Additional task. Artist" — level data measured from the original
// learn.alg.academy page (400×400 turtle canvas, pen starts at the centre).
// Coordinates: origin = start point, x to the right, y downwards, heading in
// degrees clockwise from east (so "turn right" adds, "turn left" subtracts).

const H = Math.sqrt(3) * 50; // height of an equilateral triangle with side 100
const R = Math.sqrt(3) * 25; // half-width of the hexagon with side 50

export const ARTIST_LEVELS = [
  {
    title: 'What might this symbol mean?',
    heading: 0,
    // big square 100 + small square 50 hanging off its bottom-right corner
    target: [
      [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]],
      [[100, 100], [100, 150], [150, 150], [150, 100], [100, 100]],
    ],
  },
  {
    title: 'Triangle!',
    heading: 0,
    hintDiagram: 'triangle-120',
    target: [[[0, 0], [-100, 0], [-50, -H], [0, 0]]],
  },
  {
    title: 'You already learned how to draw one triangle, now draw two!',
    heading: 0,
    target: [
      [[0, 0], [100, 0], [50, -H], [0, 0]],
      [[0, 0], [-50, -H], [50, -H]],
    ],
  },
  {
    title: 'Well, the meaning of this sign is clear',
    heading: 0,
    // house: square below the start line, roof on top
    target: [
      [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]],
      [[0, 0], [50, -H], [100, 0]],
    ],
  },
  {
    title: 'A Martian jewel! Draw it. You deserve it!',
    heading: 30,
    // pointy-top hexagon (side 50) with its three long diagonals; start = lower-left vertex
    target: [
      [[0, 0], [R, 25], [2 * R, 0], [2 * R, -50], [R, -75], [0, -50], [0, 0]],
      [[R, -75], [R, 25]],
      [[0, 0], [2 * R, -50]],
      [[2 * R, 0], [0, -50]],
    ],
  },
];

export const ARTIST_FAIL_MESSAGE = 'The life of a robot artist is full of trial and error (but they can handle it!)';

const segmentsOf = (paths) => paths.flatMap((path) => path.slice(1).map((p, i) => [path[i], p]));

function distanceToSegment(p, [a, b]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

// every point of every segment in `a` lies on some segment of `b`
function covered(a, b, tolerance) {
  return a.every(([p, q]) => {
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2));
    for (let i = 0; i <= n; i++) {
      const s = [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n];
      if (!b.some((edge) => distanceToSegment(s, edge) < tolerance)) return false;
    }
    return true;
  });
}

// `drawn` = list of drawn segments [[x,y],[x,y]]. The drawing is correct when it
// covers the whole target and draws nothing outside it.
export function artistDrawingMatches(drawn, levelIndex, tolerance = 2) {
  const target = segmentsOf(ARTIST_LEVELS[levelIndex]?.target || []);
  const lines = drawn.filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01);
  return lines.length > 0 && target.length > 0 && covered(target, lines, tolerance) && covered(lines, target, tolerance);
}

// Flatten the program (blocks attached after "When Start clicked") into atomic commands.
export function artistCommands(blocks) {
  const startIndex = blocks.findIndex((b) => b.type === 'start_hat');
  const program = startIndex >= 0 ? blocks.slice(startIndex + 1) : blocks;
  const commands = [];
  let visits = 0;
  function walk(list, depth = 0) {
    if (depth > 20) throw Error('Too many nested repeats');
    for (const b of list) {
      if (++visits > 5000) throw Error('Too many commands');
      if (b.type === 'repeat') {
        const n = Number(b.params?.times ?? 4);
        if (!Number.isInteger(n) || n < 1 || n > 100) throw Error('Invalid repeat count');
        for (let i = 0; i < n; i++) walk(b.children || [], depth + 1);
      } else if (b.type === 'artist_move') {
        commands.push({ id: b.id, type: 'move', direction: b.params?.direction ?? 'forward', value: Number(b.params?.distance ?? 100) });
      } else if (b.type === 'artist_turn') {
        commands.push({ id: b.id, type: 'turn', direction: b.params?.direction ?? 'right', value: Number(b.params?.angle ?? 90) });
      }
    }
  }
  walk(program);
  return commands;
}

// Apply one command to a pen state {x, y, angle}.
export function applyArtistCommand(pen, cmd) {
  if (cmd.type === 'turn') return { ...pen, angle: pen.angle + (cmd.direction === 'left' ? -1 : 1) * cmd.value };
  const d = (cmd.direction === 'backward' || cmd.direction === 'back' ? -1 : 1) * cmd.value;
  const rad = pen.angle * Math.PI / 180;
  return { ...pen, x: pen.x + d * Math.cos(rad), y: pen.y + d * Math.sin(rad) };
}

// Run a whole program instantly; returns the drawn segments.
export function artistDraw(blocks, levelIndex) {
  let pen = { x: 0, y: 0, angle: ARTIST_LEVELS[levelIndex]?.heading ?? 0 };
  const segments = [];
  for (const cmd of artistCommands(blocks)) {
    const next = applyArtistCommand(pen, cmd);
    if (cmd.type === 'move') segments.push([[pen.x, pen.y], [next.x, next.y]]);
    pen = next;
  }
  return segments;
}
