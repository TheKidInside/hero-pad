// Recogniser accuracy probe on synthetic messy writing. Run: node tests/digits-probe.mjs
// Not part of the pass/fail suite; prints a confusion summary.
import { NUMERALS, readDigit, readAnswer } from '../js/digits.js';
import { rng } from '../js/maze.js';

export function messy(strokes, rand, { jitter = 18, shear = 0.18, squash = 0.25, reverse = true } = {}) {
  const sx = 1 - squash / 2 + rand() * squash, sy = 1 - squash / 2 + rand() * squash, sh = (rand() * 2 - 1) * shear;
  const rot = (rand() * 2 - 1) * 0.12;
  return strokes.map(s => {
    const dense = [];
    for (let i = 0; i < s.length; i++) {
      if (i) {
        const [ax, ay] = s[i - 1], [bx, by] = s[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 10));
        for (let k = 1; k <= n; k++) dense.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
      } else dense.push(s[0]);
    }
    let w = 0, wx = 0, wy = 0;
    const out = dense.map(([x, y]) => {
      wx += (rand() * 2 - 1) * jitter * 0.3; wy += (rand() * 2 - 1) * jitter * 0.3;
      wx *= 0.85; wy *= 0.85;
      let X = (x - 500) * sx, Y = (y - 500) * sy;
      X += sh * Y;
      const c = Math.cos(rot), s2 = Math.sin(rot);
      return [500 + X * c - Y * s2 + wx, 500 + X * s2 + Y * c + wy];
    });
    w++;
    return reverse && rand() < 0.3 ? out.reverse() : out;
  });
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('digits-probe.mjs')) {
  const rand = rng(11);
  let total = 0, right = 0, accepted = 0, falseAccept = 0, falseTotal = 0;
  const conf = {};
  for (let d = 0; d <= 9; d++) {
    let r = 0;
    for (let k = 0; k < 60; k++) {
      const w = messy(NUMERALS[d], rand);
      const got = readDigit(w);
      total++; if (got === d) { right++; r++; } else conf[`${d}->${got}`] = (conf[`${d}->${got}`] || 0) + 1;
      if (readAnswer(w, d).ok) accepted++;
      for (let e = 0; e <= 9; e++) if (e !== d) { falseTotal++; if (readAnswer(w, e).ok) falseAccept++; }
    }
    console.log(d, `${r}/60`);
  }
  console.log('top-1', (right / total * 100).toFixed(1) + '%', 'accepted when right', (accepted / total * 100).toFixed(1) + '%', 'false accept', (falseAccept / falseTotal * 100).toFixed(2) + '%');
  console.log(conf);
  let ten = 0;
  for (let k = 0; k < 40; k++) if (readAnswer(messy(NUMERALS[10], rand), 10, { boxH: 700 }).ok) ten++;
  console.log('10:', `${ten}/40`);
}
