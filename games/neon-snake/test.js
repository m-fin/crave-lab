// Neon Snake 2084 rules. Plain Node, no dependencies. The browser build is loaded
// in a sandbox (no module/require) so the UMD path stays the one index.html uses.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const G = require('./game.js');
const B = require('./bots.js');

let fail = 0;
function ok(name, c) {
  const pass = c === true;
  if (!pass) fail++;
  const detail = pass || c === false || c == null ? '' : ' ' + c;
  console.log((pass ? 'PASS ' : 'FAIL ') + name + detail);
}
function eq(name, got, exp) {
  const pass = JSON.stringify(got) === JSON.stringify(exp);
  if (!pass) fail++;
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' got ' + JSON.stringify(got) + ' expected ' + JSON.stringify(exp)));
}

const P = [
  { name: 'ALPHA', color: '#ffffff' },
  { name: 'BETA', color: '#36e7ff' },
  { name: 'GAMMA', color: '#ff3df0' },
  { name: 'DELTA', color: '#ffd23d' },
];

function board(snakes, extra) {
  return Object.assign({
    w: 12, h: 12, tick: 0, seed: 1, rng: 1, food: [], foodCount: 0,
    maxTicks: 100, over: false, events: [],
  }, extra, { snakes });
}
function snake(id, dir, body, extra) {
  return Object.assign({
    id, name: 'S' + id, color: '#fff', dir, body, grow: 0, alive: true, score: 0, diedAt: null, cause: null,
  }, extra);
}
// Living snakes only. Dead snakes stay on the board as ghosts and do not block food.
function boardIssue(st) {
  const occ = new Set();
  for (const s of st.snakes) {
    if (!s.alive) continue;
    for (const c of s.body) {
      if (c[0] < 0 || c[1] < 0 || c[0] >= st.w || c[1] >= st.h) return 'snake out of bounds ' + c;
      const k = c[0] + ',' + c[1];
      if (occ.has(k)) return 'snakes overlap at ' + k;
      occ.add(k);
    }
  }
  const seen = new Set();
  if (st.food.length > st.foodCount) return 'more food than foodCount';
  for (const f of st.food) {
    if (f[0] < 0 || f[1] < 0 || f[0] >= st.w || f[1] >= st.h) return 'food out of bounds ' + f;
    const k = f[0] + ',' + f[1];
    if (occ.has(k)) return 'food on a snake at ' + k;
    if (seen.has(k)) return 'two foods at ' + k;
    seen.add(k);
  }
  return null;
}
function blockedCells(st) {
  const b = new Set();
  for (const s of st.snakes) if (s.alive) s.body.forEach((c, i) => {
    if (i === s.body.length - 1 && s.grow === 0) return;
    b.add(c[0] + ',' + c[1]);
  });
  return b;
}
// Wall or a body cell that is still occupied this tick. A head-on is not known until every snake has moved.
function fatal(st, id, dir) {
  const s = st.snakes[id];
  const x = s.body[0][0] + G.DIRS[dir][0], y = s.body[0][1] + G.DIRS[dir][1];
  if (x < 0 || y < 0 || x >= st.w || y >= st.h) return true;
  return blockedCells(st).has(x + ',' + y);
}
function safeExists(st, id) {
  const dir = st.snakes[id].dir;
  for (let d = 0; d < 4; d++) {
    if ((d + 2) % 4 === dir) continue;
    if (!fatal(st, id, d)) return true;
  }
  return false;
}

eq('DIRS are up, right, down, left', G.DIRS, [[0, -1], [1, 0], [0, 1], [-1, 0]]);

// ---- init ----
const players = P.slice();
const st0 = G.init(1, players);
eq('default width', st0.w, 30);
eq('default height', st0.h, 30);
eq('default food count', st0.foodCount, 4);
eq('default maxTicks', st0.maxTicks, 1500);
eq('four snakes', st0.snakes.length, 4);
eq('tick starts at 0', st0.tick, 0);
ok('game is not over at the start', st0.over === false && st0.events.length === 0 && st0.winner === undefined);
eq('seed is kept', st0.seed, 1);
eq('same seed, same rng after the opening food spawn', G.init(1, players).rng, st0.rng);
ok('rng stays a uint32', st0.rng === (st0.rng >>> 0));
const starts = [
  [1, [[4, 4], [3, 4], [2, 4]]],
  [3, [[25, 25], [26, 25], [27, 25]]],
  [2, [[25, 4], [25, 3], [25, 2]]],
  [0, [[4, 25], [4, 26], [4, 27]]],
];
st0.snakes.forEach((s, i) => {
  eq('snake ' + i + ' dir', s.dir, starts[i][0]);
  eq('snake ' + i + ' body', s.body, starts[i][1]);
  eq('snake ' + i + ' length', s.body.length, 3);
  eq('snake ' + i + ' name', s.name, P[i].name);
  eq('snake ' + i + ' color', s.color, P[i].color);
  ok('snake ' + i + ' starts alive at score 0', s.alive && s.score === 0 && s.grow === 0 && s.diedAt === null && s.cause === null && s.id === i);
});
eq('four foods at seed 1', st0.food.length, 4);
ok('opening food is on empty cells', boardIssue(st0) || true);

const custom = G.init(4, players, { w: 20, h: 16, food: 6, maxTicks: 80 });
eq('custom size', [custom.w, custom.h, custom.foodCount, custom.maxTicks], [20, 16, 6, 80]);
eq('custom snake 1', [custom.snakes[1].dir, custom.snakes[1].body], [3, [[15, 11], [16, 11], [17, 11]]]);
eq('custom snake 2', [custom.snakes[2].dir, custom.snakes[2].body], [2, [[15, 4], [15, 3], [15, 2]]]);
eq('custom snake 3', [custom.snakes[3].dir, custom.snakes[3].body], [0, [[4, 11], [4, 12], [4, 13]]]);
eq('custom food count', custom.food.length, 6);
ok('custom food is on empty cells', boardIssue(custom) || true);
const solo = G.init(8, [P[0]], { w: 18, h: 14 });
eq('solo still uses the first start', solo.snakes[0].body, [[4, 4], [3, 4], [2, 4]]);
eq('omitted opts match the defaults', [G.init(1, [P[0]]).w, G.init(1, [P[0]]).h, G.init(1, [P[0]]).foodCount, G.init(1, [P[0]]).maxTicks], [30, 30, 4, 1500]);

let foodBad = 0;
for (let seed = 0; seed < 40; seed++) {
  const s = G.init(seed, players, { food: 8 });
  if (s.food.length !== 8 || boardIssue(s)) foodBad++;
}
ok('40 seeds: 8 foods, never on a snake or on each other', foodBad === 0);

const [r1, n1] = G.rng(1), [r2, n2] = G.rng(1), [r3] = G.rng(2);
ok('rng is deterministic', r1 === r2 && n1 === n2 && r1 >= 0 && r1 < 1 && r3 !== r1);

// ---- determinism ----
function replay(seed, ticks) {
  let st = G.init(seed, players, { w: 24, h: 24, food: 3, maxTicks: 500 });
  for (let t = 0; t < ticks; t++) {
    const acts = st.snakes.map((s, i) => ((t + i) % 5 === 0 ? (s.dir + 1) % 4 : null));
    st = G.step(st, acts);
  }
  return st;
}
const repA = replay(1, 25), repB = replay(1, 25), repC = replay(2, 25);
ok('same seed and actions match after 25 ticks', JSON.stringify(repA) === JSON.stringify(repB));
ok('different seeds diverge', JSON.stringify(G.init(1, players).food) !== JSON.stringify(G.init(2, players).food) && JSON.stringify(repA) !== JSON.stringify(repC));
ok('replay food stays valid', (boardIssue(repA) || true) === true && (boardIssue(repC) || true) === true);

// ---- step returns a new state ----
const prev = G.init(9, players);
const snap = JSON.stringify(prev);
const next = G.step(prev, [0, 0, 0, 0]);
ok('step returns a different object', next !== prev && next.snakes !== prev.snakes && next.snakes[0].body !== prev.snakes[0].body);
eq('step advances the tick', next.tick, 1);
ok('step does not mutate the previous state', JSON.stringify(prev) === snap);
next.snakes[0].body[0][0] = -9;
next.food.push([1, 1]);
next.events.push({ type: 'death', id: 0, cause: 'wall' });
ok('later edits to the new state leave the previous one alone', JSON.stringify(prev) === snap);
const cloned = G.clone(prev);
cloned.snakes[0].score = 99;
eq('clone is a deep copy', prev.snakes[0].score, 0);

// ---- reverse input is ignored ----
const DIR_NAME = ['up', 'right', 'down', 'left'];
for (let dir = 0; dir < 4; dir++) {
  const [dx, dy] = G.DIRS[dir];
  const body = [[6, 6], [6 - dx, 6 - dy], [6 - 2 * dx, 6 - 2 * dy]];
  const base = board([snake(0, dir, body)]);
  const turnedAround = G.step(base, [(dir + 2) % 4]);
  const straight = G.step(base, [null]);
  const head = turnedAround.snakes[0].body[0];
  ok('reverse ' + DIR_NAME[dir] + ' is ignored',
    turnedAround.snakes[0].alive && turnedAround.snakes[0].dir === dir &&
    head[0] === 6 + dx && head[1] === 6 + dy &&
    JSON.stringify(turnedAround.snakes[0].body) === JSON.stringify(straight.snakes[0].body));
}
const facingWall = board([snake(0, 3, [[0, 5], [1, 5], [2, 5]])]);
const ignored = G.step(facingWall, [1]);
const kept = G.step(facingWall, [null]);
ok('reverse is ignored even when it would leave the wall',
  !ignored.snakes[0].alive && ignored.snakes[0].cause === 'wall' && ignored.snakes[0].dir === 3 &&
  JSON.stringify(ignored) === JSON.stringify(kept));
const turned = G.step(board([snake(0, 1, [[4, 4], [3, 4], [2, 4]])]), [0]);
eq('a left turn is applied', [turned.snakes[0].dir, turned.snakes[0].body[0]], [0, [4, 3]]);
const held = G.step(board([snake(0, 1, [[4, 4], [3, 4], [2, 4]])]), [1]);
eq('repeating the current direction keeps going', [held.snakes[0].dir, held.snakes[0].body[0]], [1, [5, 4]]);

// ---- collisions ----
const wall = G.step(board([snake(0, 3, [[0, 5], [1, 5], [2, 5]])]), [null]);
ok('left wall kills only that snake', wall.over && wall.winner === 0 && !wall.snakes[0].alive && wall.snakes[0].cause === 'wall' && wall.snakes[0].diedAt === 1);
eq('a snake that hits a wall does not move', wall.snakes[0].body[0], [0, 5]);
const bottom = G.step(board([snake(0, 2, [[3, 11], [3, 10], [3, 9]])], { h: 12 }), [null]);
eq('bottom wall', bottom.snakes[0].cause, 'wall');
const right = G.step(board([snake(0, 1, [[11, 3], [10, 3], [9, 3]])], { w: 12 }), [null]);
eq('right wall', right.snakes[0].cause, 'wall');

const self = G.step(board([snake(0, 3, [[2, 2], [2, 1], [1, 1], [1, 2], [0, 2]])]), [null]);
ok('running into your own body is fatal', self.over && !self.snakes[0].alive && self.snakes[0].cause === 'body' && self.snakes[0].diedAt === 1);
eq('self-collision leaves the body where it was', self.snakes[0].body[0], [2, 2]);

const tailOk = G.step(board([snake(0, 2, [[1, 0], [0, 0], [0, 1], [1, 1]])]), [null]);
ok('moving into your own tail is allowed when it vacates', tailOk.snakes[0].alive && !tailOk.over && tailOk.snakes[0].cause === null);
eq('head lands on the vacated tail', tailOk.snakes[0].body[0], [1, 1]);
eq('tail chase keeps the same length', tailOk.snakes[0].body.length, 4);
const tailGrow = G.step(board([snake(0, 2, [[1, 0], [0, 0], [0, 1], [1, 1]], { grow: 1 })]), [null]);
ok('a tail that is growing this tick does not vacate', !tailGrow.snakes[0].alive && tailGrow.snakes[0].cause === 'body' && tailGrow.over);

// A steps onto B's tail. B is moving up, so that tail cell empties this tick.
const vacate = G.step(board([
  snake(0, 1, [[2, 4], [1, 4], [0, 4]]),
  snake(1, 0, [[3, 2], [3, 3], [3, 4]]),
]), [null, null]);
ok('entering another snake\'s vacating tail is allowed', vacate.snakes[0].alive && vacate.snakes[1].alive && !vacate.over);
eq('both heads after a tail slip', [vacate.snakes[0].body[0], vacate.snakes[1].body[0]], [[3, 4], [3, 1]]);
const heldTail = G.step(board([
  snake(0, 1, [[2, 4], [1, 4], [0, 4]]),
  snake(1, 0, [[3, 2], [3, 3], [3, 4]], { grow: 1 }),
]), [null, null]);
ok('a growing tail still kills the snake that enters it', !heldTail.snakes[0].alive && heldTail.snakes[0].cause === 'body' && heldTail.snakes[1].alive);
eq('the growing snake still moves', heldTail.snakes[1].body[0], [3, 1]);

const intoBody = G.step(board([
  snake(0, 1, [[1, 5], [0, 5], [0, 4]]),
  snake(1, 1, [[4, 5], [3, 5], [2, 5], [2, 6]]),
]), [null, null]);
ok('head-into-body kills the intruder and not the other snake',
  !intoBody.snakes[0].alive && intoBody.snakes[0].cause === 'body' && intoBody.snakes[1].alive && intoBody.snakes[1].cause === null && !intoBody.over);
eq('the other snake moves on', intoBody.snakes[1].body[0], [5, 5]);

const intoHead = G.step(board([
  snake(0, 1, [[1, 5], [0, 5], [0, 4]]),
  snake(1, 1, [[2, 5], [2, 6], [2, 7]]),
]), [null, null]);
ok('the cell a head is leaving stays blocked', !intoHead.snakes[0].alive && intoHead.snakes[0].cause === 'body' && intoHead.snakes[1].alive);
eq('the snake whose head was entered lives', intoHead.snakes[1].body[0], [3, 5]);

const headOn = G.step(board([
  snake(0, 1, [[1, 5], [0, 5], [0, 4]]),
  snake(1, 3, [[3, 5], [4, 5], [4, 4]]),
], { food: [[2, 5]], foodCount: 1 }), [null, null]);
ok('head-on kills both snakes', headOn.over && headOn.snakes.every(s => !s.alive && s.cause === 'head-on' && s.diedAt === 1 && s.score === 0));
eq('head-on snakes do not move or eat the food they met on', [headOn.snakes[0].body[0], headOn.snakes[1].body[0], headOn.food], [[1, 5], [3, 5], [[2, 5]]]);
eq('head-on winner is the ranking leader', headOn.winner, G.ranking(headOn)[0].id);
eq('both head-on deaths are events', headOn.events.map(e => e.id + ':' + e.cause).sort(), ['0:head-on', '1:head-on']);

const bystander = G.step(board([
  snake(0, 3, [[0, 5], [1, 5], [2, 5]], { score: 2 }),
  snake(1, 1, [[6, 6], [5, 6], [4, 6]], { score: 2 }),
], { maxTicks: 50 }), [null, null]);
ok('one wall death leaves a tied game running', !bystander.over && !bystander.snakes[0].alive && bystander.snakes[0].cause === 'wall' && bystander.snakes[1].alive);
eq('the survivor moved', bystander.snakes[1].body[0], [7, 6]);
bystander.snakes[1].dir = 0;
bystander.snakes[1].body = [[6, 0], [6, 1], [6, 2]];
const bothDead = G.step(bystander, [null, null]);
ok('the last snake dying ends the game', bothDead.over && !bothDead.snakes[1].alive && bothDead.snakes[1].cause === 'wall' && bothDead.snakes[1].diedAt === 2);
eq('the earlier death stays put', [bothDead.snakes[0].diedAt, bothDead.snakes[0].body], [1, [[0, 5], [1, 5], [2, 5]]]);
eq('later death ranks first when scores are tied', bothDead.winner, 1);

// ---- eating ----
let ate = G.step(board([snake(0, 1, [[2, 2], [1, 2], [0, 2]])], { w: 10, h: 10, food: [[3, 2], [8, 8]], foodCount: 2, rng: 1 }), [null]);
eq('eating scores one and schedules growth', [ate.snakes[0].score, ate.snakes[0].grow, ate.snakes[0].body.length], [1, 1, 3]);
ok('the other food stays, the eaten cell does not, and a new one respawns',
  ate.food.length === 2 && ate.food.some(f => f[0] === 8 && f[1] === 8) && !ate.food.some(f => f[0] === 3 && f[1] === 2));
ok('respawned food misses the snake', boardIssue(ate) || true);
eq('eat event', ate.events.filter(e => e.type === 'eat').map(e => [e.id, e.at]), [[0, [3, 2]]]);
ate.food = [[0, 0]];
ate = G.step(ate, [null]);
eq('the body lengthens on the move after eating', [ate.snakes[0].body.length, ate.snakes[0].grow, ate.snakes[0].score, ate.snakes[0].body[0]], [4, 0, 1, [4, 2]]);
ok('a plain move does not score', ate.events.every(e => e.type !== 'eat'));

const pair = G.step(board([
  snake(0, 1, [[2, 2], [1, 2], [0, 2]]),
  snake(1, 0, [[8, 8], [8, 9], [8, 10]]),
], { food: [[3, 2], [8, 7]], foodCount: 2, rng: 5 }), [null, null]);
eq('both snakes can eat on the same tick', [pair.snakes[0].score, pair.snakes[1].score, pair.food.length], [1, 1, 2]);
ok('food after a double eat is still valid', boardIssue(pair) || true);

// Board smaller than the requested food count: spawning must stop instead of spinning.
const packed = G.init(3, [P[0]], { w: 5, h: 5, food: 30, maxTicks: 10 });
eq('init places food only on free cells', packed.food.length, 22);
ok('packed food does not overlap', boardIssue(packed) || true);
const packedStep = G.step(packed, [null]);
eq('step returns once the board is full of food', [packedStep.tick, packedStep.food.length, packedStep.snakes[0].cause], [1, 25, 'wall']);
ok('a full board of food has no duplicates', boardIssue(packedStep) || true);
const fullSnake = G.step(board([snake(0, 1, [[0, 0], [0, 1], [1, 1], [1, 0]])], { w: 2, h: 2, food: [], foodCount: 1, maxTicks: 10 }), [null]);
ok('a snake filling the board can still take its vacating tail', fullSnake.snakes[0].alive && fullSnake.tick === 1 && !fullSnake.over);
eq('no food is spawned when every cell is a snake', [fullSnake.food, fullSnake.snakes[0].body[0]], [[], [1, 0]]);

// ---- game over ----
let limited = G.init(1, [P[0]], { w: 20, h: 20, food: 1, maxTicks: 3 });
limited = G.step(limited, [null]);
limited = G.step(limited, [null]);
ok('maxTicks has not tripped yet', !limited.over && limited.tick === 2 && limited.snakes[0].alive);
limited = G.step(limited, [null]);
ok('reaching maxTicks ends the game after that move', limited.over && limited.tick === 3 && limited.snakes[0].alive && limited.winner === 0);
eq('the snake still moved on the last tick', limited.snakes[0].body[0], [7, 4]);
const stalled = G.step(limited, [2]);
ok('stepping an over game is a no-op', stalled !== limited && JSON.stringify(stalled) === JSON.stringify(limited));
const again = G.step(wall, [0]);
ok('stepping after a wall death is a no-op', again !== wall && JSON.stringify(again) === JSON.stringify(wall));

const lead = G.step(board([
  snake(0, 3, [[0, 5], [1, 5], [2, 5]], { score: 1 }),
  snake(1, 1, [[6, 6], [5, 6], [4, 6]], { score: 4 }),
], { maxTicks: 50 }), [null, null]);
ok('a sole survivor who is strictly ahead ends the game', lead.over && lead.winner === 1 && lead.snakes[1].alive && !lead.snakes[0].alive);
const behind = G.step(board([
  snake(0, 3, [[0, 5], [1, 5], [2, 5]], { score: 4 }),
  snake(1, 1, [[6, 6], [5, 6], [4, 6]], { score: 1 }),
], { maxTicks: 50 }), [null, null]);
ok('a sole survivor who is behind keeps playing', !behind.over && behind.snakes[1].alive && behind.winner === undefined);
const crowd = G.step(board([
  snake(0, 1, [[4, 4], [3, 4], [2, 4]], { score: 1 }),
  snake(1, 3, [[8, 8], [9, 8], [10, 8]], { score: 9 }),
], { maxTicks: 50 }), [null, null]);
ok('a score lead does not end the game while two snakes are alive', !crowd.over && crowd.snakes.every(s => s.alive));

const ranked = board([
  snake(0, 1, [[1, 1], [0, 1], [0, 2]], { score: 5, alive: false, diedAt: 2, cause: 'wall' }),
  snake(1, 1, [[4, 1], [3, 1], [3, 2]], { score: 5, alive: false, diedAt: 6, cause: 'body' }),
  snake(2, 1, [[8, 1], [7, 1], [7, 2]], { score: 5, alive: true }),
]);
eq('ranking is score, then alive, then later death', G.ranking(ranked).map(s => s.id), [2, 1, 0]);
eq('ranking does not reorder the state', ranked.snakes.map(s => s.id), [0, 1, 2]);

// ---- bots ----
eq('roster brains', B.ROSTER.map(r => r.name), ['GREEDY', 'PATHFINDER', 'SURVIVOR', 'HUNTER']);
ok('roster brains are the exported functions', B.ROSTER[0].brain === B.greedy && B.ROSTER[1].brain === B.pathfinder && B.ROSTER[2].brain === B.survivor && B.ROSTER[3].brain === B.hunter);

function botChoices(st, id) {
  return [['GREEDY', B.greedy], ['PATHFINDER', B.pathfinder], ['SURVIVOR', B.survivor], ['HUNTER', B.hunter]].map(([name, fn]) => {
    const d = fn(st, id);
    const rev = (d + 2) % 4 === st.snakes[id].dir;
    const bad = typeof d !== 'number' || d < 0 || d > 3 || rev || (safeExists(st, id) && fatal(st, id, d));
    return bad ? name + ' chose ' + d : null;
  }).filter(Boolean);
}
// Facing the left wall. Up and down are open; left is the wall; right is the neck.
const trap = board([snake(0, 3, [[0, 5], [1, 5], [2, 5]])], { food: [[6, 5]], foodCount: 1 });
ok('bots turn away from a wall', botChoices(trap, 0).join(', ') || true);
// The cell behind the head is open and holds the only nearby food. A 180 is still illegal.
const uTurn = board([snake(0, 0, [[2, 2], [3, 2], [3, 3], [3, 4]])], { food: [[2, 3]], foodCount: 1 });
ok('bots do not reverse when that cell is open', botChoices(uTurn, 0).join(', ') || true);
// Forward, up, and down all die. The only open neighbor is behind the head.
const boxed = board([snake(0, 3, [[0, 0], [0, 1], [0, 2]])], { w: 8, h: 8, food: [[4, 0]], foodCount: 1 });
const boxedPicks = [B.greedy, B.pathfinder, B.survivor, B.hunter].map(fn => fn(boxed, 0));
ok('bots do not reverse when it is the only cell that is not instant death', boxedPicks.every(d => d !== 1) && boxedPicks.every(d => d === 0 || d === 2 || d === 3));

function play(seed) {
  const roster = B.ROSTER.map(r => ({ name: r.name, color: r.color }));
  let st = G.init(seed, roster);
  let guard = 0;
  while (!st.over) {
    if (++guard > st.maxTicks + 2) return { st, runaway: true, bad: ['did not end by maxTicks'] };
    const bad = [];
    const acts = B.ROSTER.map((r, i) => {
      if (!st.snakes[i].alive) return null;
      const d = r.brain(st, i);
      if ((d + 2) % 4 === st.snakes[i].dir) bad.push(r.name + ' reversed on tick ' + st.tick);
      else if (safeExists(st, i) && fatal(st, i, d)) bad.push(r.name + ' took fatal dir ' + d + ' on tick ' + st.tick);
      else if (typeof d !== 'number' || d < 0 || d > 3) bad.push(r.name + ' returned ' + d);
      return d;
    });
    if (bad.length) return { st, runaway: false, bad };
    st = G.step(st, acts);
    const issue = boardIssue(st);
    if (issue) return { st, runaway: false, bad: [issue + ' on tick ' + st.tick] };
  }
  return { st, runaway: false, bad: [] };
}
const matchA = play(217);
const matchB = play(217);
const matchC = play(2);
ok('seed 217 bot match ' + (matchA.bad.join('; ') || 'stays legal'), matchA.bad.length === 0 && !matchA.runaway);
ok('seed 217 ends within maxTicks', matchA.st.over === true && matchA.st.tick > 0 && matchA.st.tick <= matchA.st.maxTicks);
eq('seed 217 winner is the ranking leader', matchA.st.winner, G.ranking(matchA.st)[0].id);
ok('seed 217 bot match is deterministic', JSON.stringify(matchA.st) === JSON.stringify(matchB.st));
ok('seed 2 bot match ' + (matchC.bad.join('; ') || 'ends'), matchC.bad.length === 0 && !matchC.runaway && matchC.st.over && matchC.st.tick <= matchC.st.maxTicks);

// ---- browser script loading ----
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const gameTag = html.indexOf('<script src="game.js"></script>');
const botsTag = html.indexOf('<script src="bots.js"></script>');
const renderTag = html.indexOf('<script src="render.js"></script>');
ok('index.html loads game.js, then bots.js, then render.js', gameTag !== -1 && gameTag < botsTag && botsTag < renderTag);

function loadBrowser() {
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8'), sandbox, { filename: 'game.js' });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'bots.js'), 'utf8'), sandbox, { filename: 'bots.js' });
  return sandbox;
}
function rollout(api, brains, seed, ticks) {
  let st = api.init(seed, brains.map(b => ({ name: b.name, color: b.color })));
  for (let t = 0; t < ticks && !st.over; t++) {
    const acts = brains.map((b, i) => (st.snakes[i].alive ? b.brain(st, i) : null));
    st = api.step(st, acts);
  }
  return st;
}
const web = loadBrowser();
ok('browser build exposes NSGame and NSBots', !!(web.NSGame && web.NSGame.init && web.NSBots && web.NSBots.ROSTER.length === 4));
ok('browser build matches Node for 40 ticks of seed 217',
  JSON.stringify(rollout(G, B.ROSTER, 217, 40)) === JSON.stringify(rollout(web.NSGame, web.NSBots.ROSTER, 217, 40)));

// ---- swipe direction (same dirs as the board: 0 up, 1 right, 2 down, 3 left) ----
eq('swipe right', G.classifySwipe(40, 0), 1);
eq('swipe left', G.classifySwipe(-40, 5), 3);
eq('swipe down', G.classifySwipe(0, 40), 2);
eq('swipe up', G.classifySwipe(4, -40), 0);
eq('larger horizontal axis wins', G.classifySwipe(30, 12), 1);
eq('larger vertical axis wins', G.classifySwipe(-8, 30), 2);
eq('a tie follows the vertical axis', G.classifySwipe(30, 30), 2);
eq('an upward tie is up', G.classifySwipe(-30, -30), 0);
eq('a short swipe is ignored', G.classifySwipe(19, 0), null);
eq('a swipe of exactly the default minimum counts', G.classifySwipe(20, 0), 1);
eq('a custom minimum can accept a shorter swipe', G.classifySwipe(12, 0, 12), 1);
eq('a custom minimum still ignores a tiny swipe', G.classifySwipe(11, 4, 12), null);
eq('a zero swipe is ignored', G.classifySwipe(0, 0), null);
eq('a non-numeric swipe is ignored', G.classifySwipe('no', 40), null);
ok('a reverse swipe is the direction the snake already refuses',
  G.isReverse(1, G.classifySwipe(-48, 0)) === true && G.isReverse(1, G.classifySwipe(0, -48)) === false);
ok('isReverse is only the about-face',
  [0, 1, 2, 3].every((d) => G.isReverse(d, (d + 2) % 4) && !G.isReverse(d, d) && !G.isReverse(d, (d + 1) % 4) && !G.isReverse(d, (d + 3) % 4)));
eq('forward input at the start arms the round', G.queueTurn([], 1, 1, 0), [1]);
eq('forward input after the start is not queued', G.queueTurn([], 1, 1, 4), []);
eq('a reverse input is not queued', G.queueTurn([], 3, 1, 0), []);
eq('a turn is queued', G.queueTurn([], 0, 1, 0), [0]);
eq('a reverse of a queued turn is ignored', G.queueTurn([0], 2, 1, 3), [0]);
eq('the input queue holds at most three turns', G.queueTurn([0, 1, 0], 1, 1, 5), [0, 1, 0]);
eq('a turn still fits under the cap', G.queueTurn([0, 1], 0, 1, 5), [0, 1, 0]);

// ---- best score ----
eq('a higher score replaces the best', G.bestScore(4, 9), { best: 9, isNew: true });
eq('a lower score keeps the best', G.bestScore(9, 4), { best: 9, isNew: false });
eq('tying the best is not a new best', G.bestScore(5, 5), { best: 5, isNew: false });
eq('the first score above zero is a new best', G.bestScore(0, 1), { best: 1, isNew: true });
eq('a zero score does not set a best', G.bestScore(0, 0), { best: 0, isNew: false });
eq('a missing best accepts a real score', G.bestScore(null, 3), { best: 3, isNew: true });
eq('garbage scores do not move the best', G.bestScore(2, NaN), { best: 2, isNew: false });
eq('a negative stored best is treated as none', G.bestScore(-4, 2), { best: 2, isNew: true });

function memoryStore(initial) {
  const bag = Object.assign({}, initial);
  return {
    bag,
    getItem(k) { return Object.prototype.hasOwnProperty.call(bag, k) ? bag[k] : null; },
    setItem(k, v) { bag[k] = String(v); },
  };
}
const saved = memoryStore();
ok('a best score can be written and read back', G.writeStoredNumber(saved, 'ns2084best', 7) === true && G.readStoredNumber(saved, 'ns2084best') === 7);
eq('a missing stored best is zero', G.readStoredNumber(saved, 'ns2084tries'), 0);
saved.setItem('ns2084best', 'nope');
eq('a stored best that is not a number is zero', G.readStoredNumber(saved, 'ns2084best'), 0);
saved.setItem('ns2084best', '-3');
eq('a negative stored best is zero', G.readStoredNumber(saved, 'ns2084best'), 0);
eq('null storage reads as zero', G.readStoredNumber(null, 'ns2084best'), 0);
ok('null storage does not save', G.writeStoredNumber(undefined, 'ns2084best', 4) === false);
const denied = {
  getItem() { throw new Error('private mode'); },
  setItem() { throw new Error('private mode'); },
};
eq('reading storage that throws returns zero', G.readStoredNumber(denied, 'ns2084best'), 0);
ok('writing storage that throws returns false', G.writeStoredNumber(denied, 'ns2084best', 4) === false);
const after = G.bestScore(G.readStoredNumber(denied, 'ns2084best'), 6);
eq('a failed read still lets a new score become the best', after, { best: 6, isNew: true });
ok('that new best is not persisted when storage throws', G.writeStoredNumber(denied, 'ns2084best', after.best) === false);

function pauseCase(extra) {
  return Object.assign({ webdriver: false, visibility: 'hidden', mode: 'vs', over: false, frozen: false }, extra);
}
ok('a hidden human game auto-pauses', G.shouldAutoPause(pauseCase()) === true);
ok('watch mode does not auto-pause', G.shouldAutoPause(pauseCase({ mode: 'watch' })) === false);
ok('a headless browser does not auto-pause', G.shouldAutoPause(pauseCase({ webdriver: true })) === false);
ok('a visible tab does not auto-pause', G.shouldAutoPause(pauseCase({ visibility: 'visible' })) === false);
ok('a finished game does not auto-pause', G.shouldAutoPause(pauseCase({ over: true })) === false);
ok('an already paused game is left alone', G.shouldAutoPause(pauseCase({ frozen: true })) === false);
ok('missing pause options do not auto-pause', G.shouldAutoPause(null) === false);

ok('the page classifies swipes with the tested helper', html.includes('NSGame.classifySwipe'));
ok('the page queues turns with the tested helper', html.includes('NSGame.queueTurn'));
ok('the page updates the best score with the tested helper', html.includes('NSGame.bestScore'));
ok('the page reads saved numbers through the storage guard', html.includes('NSGame.readStoredNumber'));
ok('the page auto-pauses through the tested helper', html.includes('NSGame.shouldAutoPause'));
ok('game over can say New best!', html.includes('New best!'));
ok('the page has a Pause control and a Paused overlay', html.includes('id="pause"') && html.includes('>Paused<'));
ok('leaving the tab can pause', html.includes('visibilitychange'));
ok('arrow buttons have accessible names', ['Up', 'Down', 'Left', 'Right'].every((name) => html.includes('aria-label="' + name + '"')));
ok('a swipe can cancel scrolling', html.includes('passive: false') || html.includes('passive:false'));

console.log(fail ? fail + ' FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
