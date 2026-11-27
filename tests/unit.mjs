// Unit checks for the pure modules. Run: node tests/unit.mjs
import { makeStroke, newTrace, feed, arc } from '../js/trace.js';
import { makeMaze, reachable, solution, layout, newWalk, walk, cellCenter } from '../js/maze.js';
import { ITEMS, letterId } from '../js/letters.js';
import { buildLevel, MIN_ROUTE, BOSS_LETTERS } from '../js/curriculum.js';
import { WORLDS, WORLD_ORDER, LEVELS_PER_WORLD, levelCount, levelSpec, levelOpen, worldOpen, currentLevel, totalStars, nextLevel } from '../js/levels.js';
import { NUMERALS, readAnswer, readDigit, groupStrokes } from '../js/digits.js';
import { makeWrite, makeCount, makeMatch } from '../js/mathq.js';
import { rng } from '../js/maze.js';
import { messy } from './digits-probe.mjs';

let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok' : 'FAIL'} - ${msg}`); if (!ok) fails++; };

// Feed a polyline into a trace, densified like the app does.
function run(t, strokes, line, tol = 80) {
  let r = {};
  for (let i = 0; i < line.length; i++) {
    const [x, y] = line[i], prev = line[i - 1];
    const n = prev ? Math.max(1, Math.ceil(Math.hypot(x - prev[0], y - prev[1]) / 4)) : 1;
    for (let k = 1; k <= n; k++) {
      const f = prev ? k / n : 1;
      r = feed(t, strokes, prev ? prev[0] + (x - prev[0]) * f : x, prev ? prev[1] + (y - prev[1]) * f : y, tol);
    }
  }
  return r;
}

// --- trace ---
const L = ITEMS['letter-L'].strokes.map(s => makeStroke(s));

let t = newTrace();
run(t, L, [[360, 150], [360, 850]]);
check(t.s === 1 && !t.done, 'L: first stroke traced top to bottom completes stroke 1');
run(t, L, [[360, 850], [700, 850]]);
check(t.done, 'L: second stroke completes the letter');

t = newTrace();
run(t, L, [[360, 850], [360, 150]]);
check(t.s === 0 && L[0].cum[t.idx] <= 100, 'L: tracing the down-stroke bottom to top earns no more than the first bit');

t = newTrace();
run(t, L, [[360, 600], [360, 850]]);
check(t.s === 0 && t.idx === 0, 'L: starting halfway down earns nothing (no skipping ahead)');

t = newTrace();
run(t, L, [[360, 150], [360, 400], [100, 400], [100, 800], [600, 800]]);
check(t.s === 0 && L[0].cum[t.idx] < 300, 'L: wandering off the road and back in further down earns nothing extra');
run(t, L, [[360, 400], [360, 850]]);
check(t.s === 1, 'L: coming back to the road resumes and finishes the stroke');

t = newTrace();
run(t, L, [[360, 150], [440, 500], [360, 850]], 45);
check(t.s === 0, 'tight tolerance: a line 80 units off the road does not count');

t = newTrace();
const shield = ITEMS.shield.strokes.map(s => makeStroke(s));
run(t, shield, arc(500, 520, 300, 90, 450));
check(t.done, 'shield: a counter-clockwise circle from the top completes');
t = newTrace();
run(t, shield, arc(500, 520, 300, 90, -270));
check(!t.done && shield[0].cum[t.idx] <= 100, 'shield: a clockwise circle does not');

t = newTrace();
run(t, shield, [[500, 220], [500, 520]]);
check(!t.done, 'shield: a short cut across the middle does not complete');

for (const [id, it] of Object.entries(ITEMS)) {
  const s = it.strokes.map(x => makeStroke(x));
  const tt = newTrace();
  for (const st of it.strokes) run(tt, s, st);
  check(tt.done, `${id}: tracing every stroke exactly completes the item`);
}

// --- maze ---
for (const [c, r] of [[3, 3], [4, 4], [6, 6], [5, 3]]) {
  for (let seed = 1; seed <= 40; seed++) {
    const m = makeMaze(c, r, seed);
    if (reachable(m) !== c * r || !solution(m)) { check(false, `maze ${c}x${r} seed ${seed} not fully connected`); break; }
  }
  check(true, `maze ${c}x${r}: 40 seeds all connected and solvable`);
}
const m = makeMaze(4, 4, 7);
check(JSON.stringify(m.open) === JSON.stringify(makeMaze(4, 4, 7).open), 'maze: same seed builds the same maze');

const Lay = layout(m);
let w = newWalk(m);
for (const cell of solution(m)) walk(w, m, Lay, ...cellCenter(Lay, cell));
check(w.done, 'maze: walking the solution reaches the goal');

w = newWalk(m);
const [gx, gy] = cellCenter(Lay, m.goal), [sx, sy] = cellCenter(Lay, m.start);
let bonks = 0;
for (let k = 0; k <= 100; k++) {
  const r = walk(w, m, Lay, sx + (gx - sx) * k / 100, sy + (gy - sy) * k / 100);
  if (r.bonk) bonks++;
}
check(!w.done, 'maze: a straight line through the walls does not reach the goal');

// corner cut: find a cell with an L-shaped two-step route and jump straight to the diagonal
{
  let tested = false;
  for (let seed = 1; seed < 50 && !tested; seed++) {
    const mm = makeMaze(4, 4, seed), LL = layout(mm), sol = solution(mm);
    for (let i = 0; i + 2 < sol.length && !tested; i++) {
      const [a, , c] = [sol[i], sol[i + 1], sol[i + 2]];
      if (Math.abs(a[0] - c[0]) === 1 && Math.abs(a[1] - c[1]) === 1) {
        const ww = newWalk(mm);
        for (const cell of sol.slice(0, i + 1)) walk(ww, mm, LL, ...cellCenter(LL, cell));
        walk(ww, mm, LL, ...cellCenter(LL, c));
        check(ww.cell[0] === c[0] && ww.cell[1] === c[1] && ww.trail.length === i + 3, 'maze: cutting a corner goes through the connecting cell');
        tested = true;
      }
    }
  }
  check(tested, 'maze: found a corner to test');
}

// --- letters and drills ---
for (const [id, it] of Object.entries(ITEMS)) {
  const pts = it.strokes.flat(), inBox = pts.every(([x, y]) => x >= 80 && x <= 920 && y >= 80 && y <= 920);
  if (!inBox) check(false, `${id}: every point sits inside the stage with a margin`);
}
check(true, 'items: every stroke point sits inside the stage with a margin');
for (const ch of 'LTIHEFOCUJDPBRSGVWMNAKXYZ') check(!!ITEMS[letterId(ch)], `letters: ${ch} exists`);

// A pen that cuts the corner of a one-stroke zigzag must not finish it.
{
  const z = ITEMS.zigzag.strokes.map(s => makeStroke(s));
  const tt = newTrace();
  run(tt, z, [[200, 200], [200, 800]]);
  check(!tt.done, 'zigzag: a straight line down the left edge does not finish it');
}

// --- levels ---
let allWinding = true;
const HANDWRITING = WORLD_ORDER.filter(w => w !== 'mine');
for (const world of HANDWRITING) {
  check(WORLDS[world].levels.length === LEVELS_PER_WORLD, `${world}: has ${LEVELS_PER_WORLD} levels`);
  check(WORLDS[world].levels[LEVELS_PER_WORLD - 1].boss === true, `${world}: level ${LEVELS_PER_WORLD} is the boss`);
  for (let n = 1; n <= LEVELS_PER_WORLD; n++) {
    const sp = levelSpec(world, n), ms = buildLevel(world, n, 42 + n);
    check(JSON.stringify(ms) === JSON.stringify(buildLevel(world, n, 42 + n)), `${world} ${n}: same seed, same mission`);
    check(ms[0].kind === 'maze' && ms.at(-1).kind === 'maze', `${world} ${n}: opens and closes with a maze`);
    check(ms.every(i => i.world === world), `${world} ${n}: every item uses the world's backdrop`);
    check(ms.slice(1, -1).every(i => i.kind === 'trace' && it_ok(i)), `${world} ${n}: middle items are real trace items`);
    check(sp.boss ? ms.length === BOSS_LETTERS + 2 : ms.length >= 5 && ms.length <= 6, `${world} ${n}: mission length ${ms.length} is sensible`);
    if (!sp.boss) for (const ch of sp.letters) check(ms.some(i => i.letter === ch), `${world} ${n}: teaches ${ch}`);
    for (const i of ms.filter(x => x.kind === 'maze')) {
      if (solution(makeMaze(i.cols, i.rows, i.seed)).length < Math.ceil(i.cols * i.rows * MIN_ROUTE)) allWinding = false;
    }
  }
  const taught = new Set(WORLDS[world].levels.flatMap(l => l.letters || []));
  check(WORLDS[world].letters.every(c => taught.has(c)), `${world}: every letter on its list is taught by a level`);
}
// --- Gem Mine ---
{
  check(levelCount('mine') === 10, 'mine: has 10 levels');
  check(levelSpec('mine', 10).boss === true, 'mine: level 10 is the boss');
  const traced = new Set();
  for (let n = 1; n <= 10; n++) {
    const sp = levelSpec('mine', n), ms = buildLevel('mine', n, 42 + n);
    check(JSON.stringify(ms) === JSON.stringify(buildLevel('mine', n, 42 + n)), `mine ${n}: same seed, same mission`);
    check(ms[0].kind === 'maze' && ms.at(-1).kind === 'maze', `mine ${n}: opens and closes with a maze`);
    check(ms.length >= 5 && ms.length <= 8, `mine ${n}: mission length ${ms.length} is sensible`);
    for (const i of ms.filter(x => x.kind === 'maze')) {
      if (solution(makeMaze(i.cols, i.rows, i.seed)).length < Math.ceil(i.cols * i.rows * MIN_ROUTE)) allWinding = false;
    }
    for (const it of ms.slice(1, -1)) {
      if (it.kind === 'trace') traced.add(it.numeral);
      if (it.kind !== 'write') continue;
      // Every digit of an answer must already have been traced in this or an earlier level.
      const digits = String(it.answer).split('').map(Number);
      check(digits.every(d => traced.has(d) || (it.answer === 10 && traced.has(10))), `mine ${n}: "${it.title}" answer ${it.answer} was traced first`);
      check(it.answer >= 1 && it.answer <= 10, `mine ${n}: "${it.title}" answer ${it.answer} is 1-10`);
      check(it.countables.length === it.answer, `mine ${n}: "${it.title}" Tally's count hint ends on the answer`);
      check(!/take away|add /i.test(it.title) && (it.id !== 'write-plus' || it.title.includes(' plus ')) && (it.id !== 'write-minus' || it.title.includes(' subtract ')), `mine ${n}: "${it.title}" says plus / subtract`);
      const b = it.box;
      check(b.x >= 40 && b.y >= 40 && b.x + b.w <= 960 && b.y + b.h <= 960, `mine ${n}: answer box sits on the stage`);
      check(it.mirrorOk === (n <= 4), `mine ${n}: backwards numbers ${n <= 4 ? 'count' : 'do not count'}`);
    }
    const answers = ms.filter(x => x.kind === 'write').map(x => x.answer);
    check(answers.every((a, k) => k === 0 || a !== answers[k - 1]) || answers.length < 2, `mine ${n}: no answer twice in a row (${answers.join(',')})`);
  }
  for (let n = 0; n <= 10; n++) check(traced.has(n), `mine: the numeral ${n} is traced somewhere`);
  check(worldOpen({ levels: {} }, 'mine'), 'mine: open from the start');

  // write questions across many seeds: sums are right and never repeat in a level
  for (let seed = 1; seed <= 30; seed++) {
    const r = rng(seed), used = new Set();
    for (const step of [{ write: 'plus', range: [2, 5] }, { write: 'plus', range: [2, 5] }, { write: 'plus', range: [2, 5] }]) makeWrite(step, r, used);
    if (used.size !== 3) { check(false, `plus questions repeated (seed ${seed})`); break; }
  }
  for (let seed = 1; seed <= 50; seed++) {
    const r = rng(seed);
    const p = makeWrite({ write: 'plus', range: [6, 10], pic: 'frame' }, r);
    const m = makeWrite({ write: 'minus', range: [6, 10], pic: 'frame' }, r);
    const b = makeWrite({ write: 'bond', range: [3, 5] }, r);
    const [pa, pb] = p.title.match(/\d+/g).map(Number), [ma, mb] = m.title.match(/\d+/g).map(Number), [bw, bp] = b.title.match(/\d+/g).map(Number);
    if (pa + pb !== p.answer || ma - mb !== m.answer || bw - bp !== b.answer || pa + pb > 10 || m.answer < 1 || b.answer < 1) {
      check(false, `sums wrong for seed ${seed}: ${p.title}=${p.answer} ${m.title}=${m.answer} ${b.title}=${b.answer}`);
      break;
    }
  }
  check(true, 'mine: 50 seeds of plus, subtract and bond questions all have the right answers');
  const c = makeCount(5, rng(3));
  check(c.gems.every((g, i) => c.gems.every((h, j) => i === j || Math.hypot(g[0] - h[0], g[1] - h[1]) > 150)), 'count: gems never overlap');
  const mt = makeMatch([5, 8], rng(4));
  check(new Set(mt.frames.map(f => f.n)).size === 3 && mt.nums.map(x => x.v).sort().join() === mt.frames.map(f => f.n).sort().join(), 'match: three different amounts, each with its number');
}

// --- reading written numbers ---
{
  for (let d = 0; d <= 9; d++) check(readDigit(NUMERALS[d]) === d && readAnswer(NUMERALS[d], d, { boxH: 700 }).ok, `digits: a neat ${d} reads as ${d}`);
  check(readAnswer(NUMERALS[10], 10, { boxH: 700 }).ok, 'digits: a neat 10 reads as 10');
  check(groupStrokes(NUMERALS[4], 700).length === 1 && groupStrokes(NUMERALS[10], 700).length === 2, 'digits: a two-stroke 4 is one number, 10 is two');
  const rand = rng(21);
  let right = 0, wrongOk = 0, total = 0;
  for (let d = 0; d <= 9; d++) for (let k = 0; k < 12; k++) {
    const w = messy(NUMERALS[d], rand);
    total++;
    if (readAnswer(w, d, { boxH: 700 }).ok) right++;
    if (readAnswer(w, (d + 3) % 10, { boxH: 700 }).ok) wrongOk++;
  }
  check(right / total >= 0.95, `digits: messy writing of the right number is accepted (${right}/${total})`);
  check(wrongOk === 0, `digits: messy writing never passes for a different number (${wrongOk} did)`);
  const back3 = NUMERALS[3].map(s => s.map(([x, y]) => [1000 - x, y]));
  check(readAnswer(back3, 3, { boxH: 700, mirrorOk: true }).ok && !readAnswer(back3, 3, { boxH: 700 }).ok, 'digits: a backwards 3 counts only when backwards is allowed');
  check(!readAnswer([[[500, 500], [505, 520]]], 1, { boxH: 270 }).ok, 'digits: a tiny tap is not an answer');
  check(!readAnswer(NUMERALS[1], 10, { boxH: 700 }).ok && !readAnswer(NUMERALS[10], 1, { boxH: 700 }).ok, 'digits: 1 is not 10 and 10 is not 1');
}

check(allWinding, 'levels: every maze route winds through at least half the cells');
function it_ok(i) { return makeStroke(i.strokes[0]).len > 0; }

const boss = [buildLevel('web', 6, 1), buildLevel('web', 6, 2)].map(ms => ms.slice(1, -1).map(i => i.letter).join(''));
check(boss[0].length === BOSS_LETTERS, "boss: reviews five letters");
check(buildLevel('jump', 6, 5).slice(1, -1).every(i => WORLDS.jump.letters.includes(i.letter)), 'boss: only reviews its own world\'s letters');
check(new Set(buildLevel('hq', 6, 9).slice(1, -1).map(i => i.letter)).size === BOSS_LETTERS, 'boss: no letter twice');
check(buildLevel('jump', 6, 3)[0].cols === 7, 'jump boss: 7x7 maze');

// --- progress and unlocking ---
{
  const d = { levels: {} };
  check(worldOpen(d, 'web') && !worldOpen(d, 'hq') && !worldOpen(d, 'jump') && worldOpen(d, 'mine'), 'unlock: a fresh game opens Web City and Gem Mine');
  check(levelOpen(d, 'web', 1) && !levelOpen(d, 'web', 2), 'unlock: only level 1 is playable at the start');
  check(currentLevel(d, 'web') === 1, 'unlock: current level starts at 1');
  d.levels['web-1'] = { stars: 2 };
  check(!levelOpen(d, 'web', 2), 'unlock: 2 stars does not open the next level');
  d.levels['web-1'] = { stars: 3 };
  check(levelOpen(d, 'web', 2) && currentLevel(d, 'web') === 2, 'unlock: 3 stars opens the next level');
  d.levels['web-2'] = { stars: 5 };
  check(!worldOpen(d, 'hq'), 'unlock: Hero HQ stays shut until Web City level 4 is open');
  d.levels['web-3'] = { stars: 3 };
  check(worldOpen(d, 'hq') && !worldOpen(d, 'jump'), 'unlock: reaching Web City level 4 opens Hero HQ');
  check(totalStars(d) === 11, 'stars: total adds every level');
  check(nextLevel(d, 'web', 3).n === 4 && nextLevel(d, 'web', 4) === null, 'next: points at the next open level, or nothing');
  for (let n = 1; n <= 3; n++) d.levels[`hq-${n}`] = { stars: 3 };
  check(worldOpen(d, 'jump'), 'unlock: reaching Hero HQ level 4 opens Jump Land');
  d.levels['web-4'] = { stars: 5 }; d.levels['web-5'] = { stars: 5 }; d.levels['web-6'] = { stars: 4 };
  const nx = nextLevel(d, 'web', 6);
  check(nx && nx.world === 'hq' && nx.n === 1, 'next: after the boss, go on to the next world');
  d.levels['mine-9'] = { stars: 5 };
  check(levelOpen(d, 'mine', 1) && !levelOpen(d, 'mine', 2), 'unlock: Gem Mine level 1 is open, level 2 waits for its stars');
  for (let n = 1; n <= 9; n++) d.levels[`mine-${n}`] = { stars: 3 };
  check(levelOpen(d, 'mine', 10) && currentLevel(d, 'mine') === 10, 'unlock: Gem Mine runs to level 10');
  check(nextLevel(d, 'mine', 10) === null && nextLevel(d, 'mine', 9).n === 10, 'next: Gem Mine 9 leads to the boss, the boss is the end');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
