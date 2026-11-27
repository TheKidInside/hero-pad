// Gem Mine questions: counting, matching, and write-the-answer sums. Pure, no DOM.
//
// Each builder returns an item the app can play. Pictures are described as a list of
// simple shapes (`scene`) in the 1000 x 1000 stage box; mathview.js draws them. Anything
// Tally can count during a hint is listed in `countables`, at the same spots the gems
// or dots are drawn.
//
// Wording stays short and says "plus" and "subtract" (Kevin's rule).

const RED = '#e2475e', BLUE = '#3d86ec';
const pick = (rand, lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

function shuffled(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// n spots in rows of up to perRow, centred on cx, cy.
export function spread(cx, cy, n, gap, perRow = 5, rowGap = 90) {
  const out = [], rows = Math.ceil(n / perRow);
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / perRow), inRow = Math.min(perRow, n - r * perRow), c = i % perRow;
    out.push([cx + (c - (inRow - 1) / 2) * gap, cy + (r - (rows - 1) / 2) * rowGap]);
  }
  return out;
}

// Centres of the first n cells of a ten-frame (2 rows of 5) at x, y.
export function frameSpots(x, y, cell, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push([x + (i % 5) * cell + cell / 2, y + Math.floor(i / 5) * cell + cell / 2]);
  return out;
}

// A sum written out: tokens on one line, then the answer box after the "=".
function sentence(tokens, y, size = 140) {
  const step = size * 0.92;
  return tokens.map((v, i) => ({ t: 'text', x: 130 + i * step, y, v: String(v), size }));
}

// ---------- touch-count ----------

export function makeCount(n, rand) {
  const slots = shuffled([[230, 330], [500, 300], [770, 330], [260, 610], [520, 640], [770, 600]], rand).slice(0, n);
  const gems = slots.map(([x, y]) => [x + pick(rand, -40, 40), y + pick(rand, -40, 40)]);
  return {
    kind: 'count', id: `count-${n}`, n, gems, hero: [500, 830, 120],
    title: 'Touch each gem.', say: 'Touch each gem to count it.',
  };
}

// ---------- ten-frame to numeral ----------

export function makeMatch([lo, hi], rand) {
  const values = shuffled(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i), rand).slice(0, 3);
  const rows = [230, 480, 730];
  const frames = values.map((n, i) => ({ x: 110, y: rows[i] - 56, cell: 56, n }));
  const nums = shuffled(values, rand).map((v, i) => ({ x: 820, y: rows[i], v }));
  return {
    kind: 'match', id: 'match', frames, nums, hero: [500, 900, 90],
    title: 'Match the dots to the number.', say: 'Draw a track from the dots to the number.',
  };
}

// ---------- write the answer ----------

function cart(x, y, w) {
  return [{ t: 'track', y: y + 180 }, { t: 'cart', x, y, w, h: 150 }];
}

function howMany(n, wide) {
  if (n <= 5) {
    const spots = spread(310, 350, n, 95);
    return {
      q: 'How many gems?', say: 'How many gems?', rightSay: n === 1 ? '1 gem!' : `${n} gems!`,
      scene: [...cart(110, 380, 400), ...spots.map(([x, y]) => ({ t: 'gem', x, y, s: 1.05 }))],
      countables: spots, box: { x: 640, y: 290, w: 230, h: 280 }, hero: [300, 800, 120],
    };
  }
  const spots = frameSpots(220, 190, 112, n), w = wide ? 340 : 230;
  return {
    q: 'How many dots?', say: 'How many dots?', rightSay: `${n} dots!`,
    scene: [{ t: 'frame', x: 220, y: 190, cell: 112, dots: spots.map(() => RED) }],
    countables: spots, box: { x: 500 - w / 2, y: 500, w, h: 280 }, hero: [860, 820, 110],
  };
}

function bond(whole, part) {
  const miss = whole - part;
  const wholeSpots = spread(500, 290, whole, whole > 5 ? 95 : 115, 6, 80);
  const partSpots = spread(290, 690, part, 80, 3, 80);
  return {
    q: `${whole} is ${part} and ?`, say: `${whole} is ${part} and what?`, rightSay: `${whole} is ${part} and ${miss}!`,
    scene: [
      { t: 'line', x1: 500, y1: 330, x2: 290, y2: 600 }, { t: 'line', x1: 500, y1: 330, x2: 710, y2: 600 },
      { t: 'ellipse', cx: 500, cy: 290, rx: 340, ry: whole > 6 ? 150 : 120 },
      ...wholeSpots.map(([x, y]) => ({ t: 'gem', x, y, s: whole > 6 ? 0.85 : 1 })),
      { t: 'circle', cx: 290, cy: 690, r: 135 },
      ...partSpots.map(([x, y]) => ({ t: 'gem', x, y, s: 0.8 })),
    ],
    // Tally counts the gems in the whole that are not in the known part.
    countables: wholeSpots.slice(part), box: { x: 575, y: 555, w: 270, h: 270, round: true }, hero: [910, 560, 90],
  };
}

function plus(a, b, frame, wide) {
  const words = { q: `${a} plus ${b} is ?`, say: `${a} plus ${b} is what?`, rightSay: `${a} plus ${b} is ${a + b}!` };
  const eq = sentence([a, '+', b, '='], frame ? 650 : 700);
  if (frame) {
    const spots = frameSpots(220, 180, 112, a + b), w = wide ? 340 : 230;
    return {
      ...words, scene: [{ t: 'frame', x: 220, y: 180, cell: 112, dots: spots.map((_, i) => (i < a ? RED : BLUE)) }, ...eq],
      countables: spots, box: { x: 600, y: 480, w, h: 260 }, hero: [150, 880, 100],
    };
  }
  const left = spread(270, 315, a, 80, 3, 90), right = spread(720, 315, b, 80, 3, 90);
  return {
    ...words,
    scene: [
      { t: 'panel', x: 120, y: 200, w: 300, h: 230 }, { t: 'panel', x: 570, y: 200, w: 300, h: 230 },
      ...[...left, ...right].map(([x, y]) => ({ t: 'gem', x, y, s: 0.95 })),
      { t: 'text', x: 495, y: 355, v: '+', size: 120 }, ...eq,
    ],
    countables: [...left, ...right], box: { x: 640, y: 540, w: 230, h: 260 }, hero: [150, 880, 100],
  };
}

function minus(a, b, frame, wide) {
  const words = { q: `${a} subtract ${b} is ?`, say: `${a} subtract ${b} is what?`, rightSay: `${a} subtract ${b} is ${a - b}!` };
  if (frame) {
    const spots = frameSpots(220, 180, 112, a), w = wide ? 340 : 230;
    return {
      ...words,
      scene: [{ t: 'frame', x: 220, y: 180, cell: 112, dots: spots.map(() => RED), crossed: b }, ...sentence([a, '−', b, '='], 650)],
      countables: spots.slice(0, a - b), box: { x: 600, y: 480, w, h: 260 }, hero: [150, 880, 100],
    };
  }
  const left = spread(320, 270, a - b, 95, 5, 80);
  const gone = spread(780, 390, b, 100, 2, 95);
  return {
    ...words,
    scene: [
      ...cart(120, 300, 400),
      ...left.map(([x, y]) => ({ t: 'gem', x, y, s: 1.05 })),
      ...gone.map(([x, y]) => ({ t: 'gem', x, y, s: 1, dim: true })),
      { t: 'roll', x1: 540, y1: 280, x2: 700, y2: 340 },
      ...sentence([a, '−', b, '='], 750),
    ],
    countables: left, box: { x: 640, y: 570, w: 230, h: 250 }, hero: [880, 200, 90],
  };
}

// One write-the-answer question for a level step. `used` is shared across the level.
// step: { write: 'howmany' | 'bond' | 'plus' | 'minus', range: [lo, hi], pic: 'gems' | 'frame' }
export function makeWrite(step, rand, used = new Set()) {
  const [lo, hi] = step.range, frame = step.pic === 'frame', wide = hi >= 10;
  let q = null, key = '';
  for (let k = 0; k < 30; k++) {
    if (step.write === 'howmany') { const n = pick(rand, lo, hi); key = `howmany-${n}`; q = { answer: n, ...howMany(n, wide) }; }
    else if (step.write === 'bond') { const w = pick(rand, Math.max(lo, 2), hi), p = pick(rand, 1, w - 1); key = `bond-${w}-${p}`; q = { answer: w - p, ...bond(w, p) }; }
    else if (step.write === 'plus') { const t = pick(rand, Math.max(lo, 2), hi), a = pick(rand, 1, t - 1); key = `plus-${a}-${t - a}`; q = { answer: t, ...plus(a, t - a, frame, wide) }; }
    else if (step.write === 'minus') { const a = pick(rand, Math.max(lo, 2), hi), b = pick(rand, 1, a - 1); key = `minus-${a}-${b}`; q = { answer: a - b, ...minus(a, b, frame, wide) }; }
    else throw new Error(`unknown question type: ${step.write}`);
    // Avoid a repeat, and avoid the same answer twice running, so he has to work each one out.
    if (!used.has(key) && (q.answer !== used.lastAnswer || k >= 20)) break;
  }
  used.add(key);
  used.lastAnswer = q.answer;
  return { kind: 'write', id: `write-${step.write}`, key, title: q.q, ...q };
}
