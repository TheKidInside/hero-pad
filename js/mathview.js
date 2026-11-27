// Draws Gem Mine items as SVG strings in the 1000 x 1000 stage box. No state of its own:
// the app passes in what has happened so far (lit gems, finished tracks, hint numbers).

import { gemSVG } from './art.js';

const f = v => Number(v).toFixed(1);
const text = (x, y, v, size, cls = 'eq') => `<text class="${cls}" x="${f(x)}" y="${f(y)}" font-size="${size}">${v}</text>`;

// A number bubble that pops above a counted gem or dot.
export function countLabel([x, y], n, lift = 100, fresh = false) {
  return `<g class="count-label${fresh ? ' fresh' : ''}"><circle cx="${f(x)}" cy="${f(y - lift)}" r="40"/>${text(x, y - lift + 22, n, 62, 'count-num')}</g>`;
}

function frame(p) {
  const { x, y, cell, dots = [], crossed = 0 } = p;
  let s = `<rect class="tf" x="${x}" y="${y}" width="${cell * 5}" height="${cell * 2}" rx="${cell * 0.18}"/>`;
  for (let i = 0; i < 10; i++) {
    const cx = x + (i % 5) * cell + cell / 2, cy = y + Math.floor(i / 5) * cell + cell / 2;
    s += `<rect class="tf-cell" x="${cx - cell / 2}" y="${cy - cell / 2}" width="${cell}" height="${cell}"/>`;
    if (i >= dots.length) continue;
    const gone = i >= dots.length - crossed;
    s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(cell * 0.34)}" fill="${gone ? '#c9d6d4' : dots[i]}"/>`;
    if (gone) s += `<path class="tf-x" d="M${f(cx - cell * 0.28)} ${f(cy - cell * 0.28)} L${f(cx + cell * 0.28)} ${f(cy + cell * 0.28)}"/>`;
  }
  return s;
}

function shape(p) {
  switch (p.t) {
    case 'gem': return gemSVG(p.x, p.y, p.s, !p.dim);
    case 'frame': return frame(p);
    case 'text': return text(p.x, p.y, p.v, p.size);
    case 'line': return `<line class="bond-line" x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}"/>`;
    case 'ellipse': return `<ellipse class="bond-part" cx="${p.cx}" cy="${p.cy}" rx="${p.rx}" ry="${p.ry}"/>`;
    case 'circle': return `<circle class="bond-part" cx="${p.cx}" cy="${p.cy}" r="${p.r}"/>`;
    case 'panel': return `<rect class="panel" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="26"/>`;
    case 'track': return `<line class="rail" x1="60" y1="${p.y}" x2="940" y2="${p.y}"/>`;
    case 'cart': return `<rect class="cart" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="16"/>`
      + `<circle class="wheel" cx="${p.x + 60}" cy="${p.y + p.h + 25}" r="30"/><circle class="wheel" cx="${p.x + p.w - 60}" cy="${p.y + p.h + 25}" r="30"/>`;
    case 'roll': return `<path class="roll" d="M${p.x1} ${p.y1} Q${(p.x1 + p.x2) / 2} ${p.y1 - 50} ${p.x2} ${p.y2}"/>`;
    default: return '';
  }
}

// The answer box. state: 'empty' (dashed), 'right' (gold).
export function answerBox(b, state = 'empty') {
  const cls = `answer ${state}`;
  if (b.round) return `<circle class="${cls}" cx="${b.x + b.w / 2}" cy="${b.y + b.h / 2}" r="${b.w / 2}"/>`;
  return `<rect class="${cls}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="26"/>`;
}

export function tick(b) {
  const x = b.x + b.w, y = b.y;
  return `<g class="tick"><circle cx="${x}" cy="${y}" r="44"/><path d="M${x - 20} ${y} L${x - 5} ${y + 16} L${x + 22} ${y - 16}"/></g>`;
}

// write item: picture, box, the numbers Tally has counted so far, tick when right.
export function writeScene(item) {
  let s = item.scene.map(shape).join('');
  s += answerBox(item.box, item.right ? 'right' : 'empty');
  item.labels.forEach((n, i) => { s += countLabel(item.countables[i], n, 70, item.hinting && i === item.labels.length - 1); });
  if (item.right) s += tick(item.box);
  return s;
}

export function countScene(item) {
  let s = '';
  item.gems.forEach((g, i) => {
    const k = item.lit.indexOf(i);
    s += gemSVG(g[0], g[1], 1.6, k >= 0);
    if (k >= 0) s += countLabel(g, k + 1, 110, k === item.lit.length - 1);
  });
  return s;
}

export function matchScene(item) {
  let s = '';
  for (const m of item.matched) {
    s += `<path class="track-done" d="M${m.pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')}"/>`;
  }
  item.frames.forEach((fr, i) => {
    s += frame({ ...fr, dots: new Array(fr.n).fill('#e2475e') });
    if (item.matched.some(m => m.from === i)) s += `<rect class="tf-done" x="${fr.x - 8}" y="${fr.y - 8}" width="${fr.cell * 5 + 16}" height="${fr.cell * 2 + 16}" rx="16"/>`;
  });
  item.nums.forEach((n, j) => {
    const done = item.matched.some(m => m.to === j);
    s += `<circle class="num-bubble${done ? ' done' : ''}" cx="${n.x}" cy="${n.y}" r="62"/>${text(n.x, n.y + 26, n.v, 76, 'num-text')}`;
  });
  return s;
}

// Hit areas, shared by the app and its test hooks.
export const inFrame = (fr, x, y) => x >= fr.x - 40 && x <= fr.x + fr.cell * 5 + 40 && y >= fr.y - 40 && y <= fr.y + fr.cell * 2 + 40;
export const inNum = (n, x, y) => Math.hypot(n.x - x, n.y - y) <= 110;
export const inZone = (b, x, y, pad = 70) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
