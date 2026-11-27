// Numerals: the shapes Judah traces, and the checker that reads a number he writes.
// Pure functions, no DOM. Everything is in the 1000 x 1000 stage box.
//
// The checker is a point-cloud recogniser ($P, Vatavu, Anthony and Wobbrock 2012). Each
// written number is turned into 32 points, scaled and centred, and compared with stored
// shapes of 0-9 (several per number, including the ways small children write them).
// Stroke order and direction don't matter, which suits a 3-year-old.
//
// The app always knows the answer, so it only has to decide whether the writing looks
// more like that number than like any other (readAnswer).

import { arc } from './trace.js';

const line = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
const join = (...parts) => parts.flat(1);

// Points on an oval, angles as in arc(): degrees, counter-clockwise, 90 = 12 o'clock.
export function oval(cx, cy, rx, ry, from, to, step = 4) {
  const out = [], n = Math.max(2, Math.ceil(Math.abs(to - from) / step));
  for (let k = 0; k <= n; k++) {
    const a = (from + (to - from) * k / n) * Math.PI / 180;
    out.push([cx + rx * Math.cos(a), cy - ry * Math.sin(a)]);
  }
  return out;
}

// The numerals as traced, in stroke order and pen direction. Plain print, mostly one stroke.
export const NUMERALS = {
  0: [oval(500, 500, 230, 340, 90, 450)],
  1: [line(500, 150, 500, 850)],
  2: [join(arc(500, 340, 190, 160, -20), [[300, 850], [720, 850]])],
  3: [join(arc(480, 320, 170, 150, -90), arc(480, 660, 190, 90, -150))],
  4: [[[560, 150], [260, 620], [760, 620]], line(620, 150, 620, 850)],
  5: [join([[320, 150], [320, 440]], arc(470, 620, 200, 140, -150)), line(320, 150, 700, 150)],
  6: [join([[620, 150], [380, 420]], arc(500, 640, 210, 155, 515))],
  7: [[[280, 150], [720, 150], [420, 850]]],
  8: [join(arc(500, 325, 175, 30, 270), arc(500, 675, 175, 90, -270), arc(500, 325, 175, -90, 30))],
  9: [join(arc(500, 330, 180, 0, 360), [[680, 850]])],
  10: [line(300, 150, 300, 850), oval(640, 500, 170, 340, 90, 450)],
};

// Extra shapes the checker accepts: other ways children write each number.
const VARIANTS = {
  0: [[arc(500, 500, 330, 90, 450)], [oval(500, 500, 300, 340, 90, 450)], [oval(500, 500, 160, 340, 90, 450)], [oval(500, 500, 120, 340, 60, 420)]],
  1: [[[[400, 260], [500, 150], [500, 850]]], [[[400, 260], [500, 150], [500, 850]], line(380, 850, 620, 850)]],
  2: [[[[300, 260], [500, 150], [700, 280], [300, 850], [720, 850]]], [join(arc(500, 330, 200, 170, -40), [[300, 850], [720, 850]])]],
  3: [[join([[300, 150], [700, 150], [480, 430]], arc(480, 640, 210, 100, -150))], [join(arc(480, 330, 180, 160, -90), arc(480, 670, 180, 90, -160))]],
  4: [[[[620, 850], [620, 150], [250, 600], [780, 600]]], [[[300, 150], [300, 560], [760, 560]], line(640, 150, 640, 850)]],
  5: [[join([[700, 150], [320, 150], [320, 440]], arc(470, 620, 200, 140, -150))], [join([[320, 150], [320, 460]], arc(480, 640, 190, 150, -160)), line(320, 150, 680, 150)]],
  6: [[join([[600, 150], [360, 520]], arc(500, 650, 200, 160, 520))], [join(arc(560, 400, 260, 70, 180), arc(500, 650, 200, 180, 540))]],
  7: [[[[280, 150], [720, 150], [420, 850]], line(380, 500, 620, 500)], [[[280, 150], [720, 150], [500, 850]]]],
  8: [[arc(500, 320, 170, 90, 450), arc(500, 670, 190, 90, 450)], [join(arc(500, 330, 170, -90, 270), arc(500, 670, 180, 90, 450))]],
  9: [[arc(500, 330, 180, 0, 360), line(680, 330, 680, 850)], [join(arc(500, 330, 180, 0, 360), [[680, 650], [600, 830], [440, 850]])]],
};

const N_POINTS = 32;

function toCloud(strokes) {
  const pts = [];
  strokes.forEach((s, id) => { for (const [x, y] of s) pts.push({ x, y, id }); });
  return pts;
}

function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i].id === pts[i - 1].id) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

function resample(src, n) {
  const pts = src.map(p => ({ ...p }));
  const total = pathLength(pts);
  if (total < 1e-6) return null;
  const I = total / (n - 1), out = [{ ...pts[0] }];
  let D = 0;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].id !== pts[i - 1].id) continue;
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (d > 0 && D + d >= I) {
      const t = (I - D) / d;
      const q = { x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y), id: pts[i].id };
      out.push(q);
      pts.splice(i, 0, q);
      D = 0;
    } else D += d;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}

// Resample, scale to a unit box (keeping the shape: a 1 stays a thin line), centre.
function normalise(strokes) {
  const r = resample(toCloud(strokes), N_POINTS);
  if (!r) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of r) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  let cx = 0, cy = 0;
  for (const p of r) { p.x = (p.x - minX) / size; p.y = (p.y - minY) / size; cx += p.x; cy += p.y; }
  cx /= r.length; cy /= r.length;
  for (const p of r) { p.x -= cx; p.y -= cy; }
  return r;
}

function cloudDistance(a, b, start) {
  const n = a.length, matched = new Array(n).fill(false);
  let sum = 0, i = start;
  do {
    let min = Infinity, index = -1;
    for (let j = 0; j < n; j++) {
      if (matched[j]) continue;
      const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y);
      if (d < min) { min = d; index = j; }
    }
    matched[index] = true;
    sum += (1 - ((i - start + n) % n) / n) * min;
    i = (i + 1) % n;
  } while (i !== start);
  return sum;
}

function match(a, b) {
  const n = a.length, step = Math.floor(Math.pow(n, 0.5));
  let min = Infinity;
  for (let i = 0; i < n; i += step) min = Math.min(min, cloudDistance(a, b, i), cloudDistance(b, a, i));
  return min;
}

const mirror = strokes => strokes.map(s => s.map(([x, y]) => [1000 - x, y]));

// Every stored shape: { digit, mirrored, cloud }.
const TEMPLATES = (() => {
  const out = [];
  for (let d = 0; d <= 9; d++) {
    for (const shape of [NUMERALS[d], ...(VARIANTS[d] || [])]) {
      out.push({ digit: d, mirrored: false, cloud: normalise(shape) });
      if (![0, 1, 8].includes(d)) out.push({ digit: d, mirrored: true, cloud: normalise(mirror(shape)) });
    }
  }
  return out;
})();

// Distance from some writing to the closest stored shape of each digit (lower is closer).
// Backwards shapes only count when mirrorOk.
export function scoreDigits(strokes, { mirrorOk = false } = {}) {
  const cloud = normalise(strokes);
  const best = new Array(10).fill(Infinity);
  if (!cloud) return best;
  for (const t of TEMPLATES) {
    if (t.mirrored && !mirrorOk) continue;
    best[t.digit] = Math.min(best[t.digit], match(cloud, t.cloud));
  }
  return best;
}

// The closest digit, for tests and debugging.
export function readDigit(strokes, opts) {
  const s = scoreDigits(strokes, opts);
  return s.indexOf(Math.min(...s));
}

// How much further the expected digit may be than the closest one and still count.
// Small, so a 3 written for a 5 doesn't pass.
export const ACCEPT_MARGIN = 1.1;

function bbox(s) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of s) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return { minX, minY, maxX, maxY };
}

// Split strokes into numbers written side by side (for 10): strokes whose left-to-right
// spans overlap belong to the same number. Tiny specks are dropped.
export function groupStrokes(strokes, boxH) {
  const speck = boxH * 0.12;
  const items = strokes.filter(s => s.length).map(s => ({ s, b: bbox(s) }))
    .filter(({ b }) => b.maxX - b.minX >= speck || b.maxY - b.minY >= speck)
    .sort((a, b) => a.b.minX - b.b.minX);
  const groups = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    if (g) {
      const overlap = Math.min(g.b.maxX, it.b.maxX) - Math.max(g.b.minX, it.b.minX);
      const narrow = Math.min(g.b.maxX - g.b.minX, it.b.maxX - it.b.minX);
      if (overlap >= 0.3 * narrow) {
        g.strokes.push(it.s);
        g.b = { minX: Math.min(g.b.minX, it.b.minX), maxX: Math.max(g.b.maxX, it.b.maxX), minY: Math.min(g.b.minY, it.b.minY), maxY: Math.max(g.b.maxY, it.b.maxY) };
        continue;
      }
    }
    groups.push({ strokes: [it.s], b: { ...it.b } });
  }
  return groups;
}

// Does the writing say `answer`? strokes: [[[x, y], ...], ...] in stage units.
// box: the answer box ({ h }), used for the size checks.
export function readAnswer(strokes, answer, { boxH = 270, mirrorOk = false } = {}) {
  const want = String(answer);
  const groups = groupStrokes(strokes, boxH);
  if (groups.length !== want.length) return { ok: false, groups: groups.length };
  const tallest = Math.max(...groups.map(g => g.b.maxY - g.b.minY));
  if (tallest < boxH * 0.25) return { ok: false, small: true };
  for (let k = 0; k < want.length; k++) {
    const s = scoreDigits(groups[k].strokes, { mirrorOk }), d = Number(want[k]);
    if (!(s[d] <= Math.min(...s) * ACCEPT_MARGIN)) return { ok: false, read: s.indexOf(Math.min(...s)) };
  }
  return { ok: true };
}
