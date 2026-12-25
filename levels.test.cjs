// Every tutorial ghost finishes its level; a search bot finishes every level well within its time.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/index.html", "utf8").match(/<script id="sim">([\s\S]*?)<\/script>/)[1];
const S = new Function(src + ";return {TUNE,LEVELS,segmentsOf,newCart,step,collect,demoInput,leaves,DIRS}")();
const eighth = (a) => (Math.round(a / Math.PI * 4) + 8) % 8;
const H = S.TUNE.step;
S.LEVELS.forEach((L, n) => {
  const segs = S.segmentsOf(L);
  if (L.demo) {
    const c = S.newCart(L), items = [...L.items]; let t = 0, i, log = [], out = 0;
    while ((i = S.demoInput(L.demo, t))) { for (const e of S.step(c, i, segs)) log.push(`${t.toFixed(2)}@${c.x | 0},${c.y | 0}${e.boosted ? "*" : ""}`); S.collect(c, items); t += H; if (S.leaves(c, L.exit)) { out = t; break; } }
    console.log(n + 1, "ghost: left", items.length, "of", L.items.length, out ? "exit in" : "NO EXIT", t.toFixed(1) + "s", log.join(" | "), `end ${c.x.toFixed(0)},${c.y.toFixed(0)}`);
    process.env.TUNE || assert(items.length === 0 && out);
  }
  if (n >= 7) return;         // their own tests, below
  const [i1, i2] = L.items, goals = [...({ 5: [[85, 500], i1, [757, 230], i2], 6: [[1275, 230], ...L.items] }[n] ?? L.items), [L.exit.x, L.exit.y, "exit"]];   // the last floor winds too much for a crow's flight
  // beam search, items in listed order
  const acts = [{ tap: null, held: null }, ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((d) => [{ tap: d, held: null }, { tap: d, held: d }, { tap: null, held: d }])];
  let beam = [{ c: S.newCart(L), items: [...goals], s: 0 }], done = null;
  for (let k = 1; !done && k * 0.15 < L.time; k++) {
    const next = [];
    for (const b of beam) for (const a of acts) {
      const c = { ...b.c }, items = [...b.items];
      for (let i = 0; i < 18; i++) { S.step(c, i ? { ...a, tap: null } : a, segs); if (items.length > 1) { const real = items.slice(0, -1); S.collect(c, real); items.splice(0, items.length, ...real, goals.at(-1)); } else if (S.leaves(c, L.exit)) { items.length = 0; break; } }
      if (!items.length) { done = k * 0.15; break; }
      const [x, y] = items[0], D = Math.hypot(x - c.x, y - c.y) || 1, toward = (c.vx * (x - c.x) + c.vy * (y - c.y)) / D;
      next.push({ c, items, s: (goals.length - items.length) * 1000 - D + toward * 0.35 });
    }
    next.sort((p, q) => q.s - p.s);
    const seen = new Set(); beam = [];
    for (const b of next) { const key = [b.c.x / 15 | 0, b.c.y / 15 | 0, Math.round(b.c.aim * 4), b.c.vx / 60 | 0, b.c.vy / 60 | 0, b.items.length].join(); if (!seen.has(key)) { seen.add(key); beam.push(b); if (beam.length >= (n === 6 ? 60 : 400)) break; } }
  }
  console.log(n + 1, L.floor, "bot:", done?.toFixed(1), "s of", L.time);
  process.env.TUNE || assert(done && done < L.time * 0.65);
  // a player's rhythm: presses around each impact, early or late, then a push along the new lane
  // never during the pause of the bounce before: there, by the rules, a press changes that bounce
  const chains = { 3: [["left", "down"]], 4: [["left"]], 5: [["up", "right", "up", "left"]], 6: [
    ["left", "downright", "left", "up", "right", "down"], ["left", "downright", "left", "downright", "right", "down"], ["downleft", "left", "down", "left", "downright", "right", "down"]] }[n] ?? [];
  const keys = S.DIRS, none = { tap: null, held: null };
  for (const [way, chain] of chains.entries()) for (const off of [-0.18, -0.12, -0.05, 0.05, 0.1, 0.15]) for (const gap of [0]) {
    const c = S.newCart(L), items = [...L.items], log = []; let t = 0, k = 0, plan = [], from = 0, until = 1, last = L.entry.dir, gone = false, was = null;
    while (!gone && t < L.time) {
      if (!plan.length && k < chain.length) {     // sees the wall coming
        const f = { ...c }; for (let i = 1; i <= 30; i++) if (S.step(f, none, segs).length) { plan = chain[k++].split(" ").map((d, m) => [Math.max(t + i * H + off, t + c.frozen + H) + m * gap, keys[d]]); from = Infinity; break; }
      }
      let tap = null;
      if (plan.length && t >= plan[0][0]) { last = tap = plan.shift()[1]; if (!plan.length) { from = t + 0.3; until = from + 0.45; } }
      if (was === null && t >= from && t < until) {     // no push started right before a wall
        const f = { ...c }; for (let i = 1; i <= 40; i++) if (S.step(f, none, segs).length) { until = 0; break; }
      }
      const hold = t >= from && t < until ? last : null;
      for (const e of S.step(c, { tap: tap ?? (hold !== null && was === null ? hold : null), held: hold }, segs)) log.push(`${t.toFixed(1)}@${c.x | 0},${c.y | 0}${e.boosted ? "*" : ""}`);
      S.collect(c, items); t += H; was = hold; gone = S.leaves(c, L.exit);
    }
    console.log(n + 1, "way", way + 1, "press", off, gone ? "out" : "STUCK", "left", items.length, "in", t.toFixed(1) + "s", process.env.TUNE ? log.join(" ") : ""); process.env.TUNE || assert(gone && (way !== (n === 6 ? 1 : 0) || items.length === 0));
  }
});

// Level 7: no way around the first rebounds, every aisle open
{ const L = S.LEVELS[6], segs = S.segmentsOf(L), R = 17, G = 5;      // narrower than the cart: 17 px on each side
  const free = (x, y) => { for (let a = 0; a < 16; a++) if (!segs.inside(x + R * Math.cos(a * Math.PI / 8), y + R * Math.sin(a * Math.PI / 8))) return false; return true; };
  const reach = (closed) => { const seen = new Set(), todo = [[1275, 810]]; while (todo.length) { const [x, y] = todo.pop(), k = x + "," + y; if (seen.has(k) || !free(x, y) || closed(x, y)) continue; seen.add(k); todo.push([x + G, y], [x - G, y], [x, y + G], [x, y - G]); } return seen; };
  const all = reach(() => false); assert(all.has("300,850") && L.items.every(([x, y]) => all.has(`${5 * Math.round(x / 5)},${5 * Math.round(y / 5)}`)));
  assert(!reach((x, y) => x > 1080 && y < 340).has("300,850"), "a way around the top right"); console.log("7 no shortcut"); }

// The fastest way to the exit without any boosted bounce, in at most that many seconds (null: none)
function withoutBoost(L, most) {
  const segs = S.segmentsOf(L);
  // Distance left to the exit, around the obstacles
  const G = 20, N = 1 + Math.ceil(Math.max(...L.walls.flat()) / G), D = new Float32Array(N * N).fill(1e9), todo = [];
  const free = Array.from({ length: N * N }, (_, k) => [0, 1, 2, 3, 4, 5, 6, 7].every((a) => segs.inside(k % N * G + 20 * Math.cos(a * Math.PI / 4), (k / N | 0) * G + 20 * Math.sin(a * Math.PI / 4))));
  free.forEach((ok, k) => { if (ok && Math.hypot(k % N * G - L.exit.x, (k / N | 0) * G - L.exit.y) < 62) { D[k] = 0; todo.push(k); } });
  const around = (k) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [k % N + a, (k / N | 0) + b])).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x);
  const gap = (k, n) => G * Math.hypot(k % N - n % N, (k / N | 0) - (n / N | 0));
  for (const k of todo) for (const n of around(k)) if (free[n] && D[k] + gap(k, n) < D[n] - 0.1) { D[n] = D[k] + gap(k, n); todo.push(n); }
  const grid = (v) => Math.max(0, Math.min(N - 1, Math.round(v / G))), far = (x, y) => Math.min(...around(grid(y) * N + grid(x)).map((n) => D[n] + Math.hypot(n % N * G - x, (n / N | 0) * G - y)));
  let best = null, beam = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => { const c = S.newCart(L); S.step(c, { tap: d, held: d }, segs); return { c, d, t: H }; });
  while (!best && beam.length && beam[0].t < most) {
    const next = [], seen = new Set();
    for (const b of beam) for (let d = 0; d < 8; d++) {
      const c = { ...b.c }; let t = b.t, ok = true;
      for (let i = 0; ok && i < 16; i++) { ok = !S.step(c, { tap: i === 0 && d !== b.d ? d : null, held: d }, segs).some((e) => e.boosted); t += H; if (ok && S.leaves(c, L.exit)) { best = Math.min(best ?? 99, t); break; } }
      const key = [c.x / 10 | 0, c.y / 10 | 0, c.vx / 60 | 0, c.vy / 60 | 0, d].join();
      if (!ok || seen.has(key)) continue;
      seen.add(key); const now = far(c.x, c.y);
      next.push({ c, d, t, s: Math.min(far(c.x + c.vx * 0.25, c.y + c.vy * 0.25), now + 150) * 0.7 + now * 0.3 });
    }
    beam = next.sort((a, b) => a.s - b.s).slice(0, 300);
  }
  return best;
}

// Level 8: the way in bounces beats every way without a boosted bounce; both fit the time, widely
{ const L = S.LEVELS[7], segs = S.segmentsOf(L), none = { tap: null, held: null }; let onTime = 0;
  for (const off of [-0.18, -0.12, -0.05, 0, 0.05, 0.1]) {        // holds each direction, presses the next around the impact
    const c = S.newCart(L), chain = [4, 6, 4]; let t = 0, clock = 0, at = null, held = 6, was = null;
    while (clock < L.time && !S.leaves(c, L.exit)) {
      if (at === null && chain.length && c.frozen <= 0) { const f = { ...c }; for (let i = 1; i <= 30; i++) if (S.step(f, none, segs).length) { at = t + i * H + off; break; } }
      if (at !== null && t >= at) { held = chain.shift(); at = null; }
      S.step(c, { tap: held === was ? null : held, held }, segs); was = held; t += H; if (c.frozen <= 0) clock += H;
    }
    console.log("8 bouncing, press", off, clock.toFixed(2) + "s"); assert(clock < L.time * 0.5); if (off === 0) onTime = clock;
  }
  const best = withoutBoost(L, 6);
  console.log("8 without a bounce", best?.toFixed(2), "s of", L.time); assert(best > onTime + 0.1 && best < L.time * 0.5); }

// Levels 9 and up: the main line, pressed early or late, leaves with every item, well within the time; nothing without boosts beats it
{ const none = { tap: null, held: null }, LINES = {
    9: ["upleft", "upright", "upleft"], 10: ["downleft", "downright", "right"], 11: ["up", "right", "down", "left"], 12: ["up", "left", "down", "right", "up", "left"],
    13: ["left", "down", "right", "up"], 14: ["downright", "upright", "downright", "right"], 15: ["down", "left", "down", "right"], 16: ["upleft", "upright", "upleft", "upright"],
    17: ["right", "up", "downright", "upright", "upleft", "right"], 18: ["upleft", "upright", "upleft", "right", "downleft", "right", "up", "left"] };
  for (const [floor, chain] of Object.entries(LINES)) {
    const L = S.LEVELS[floor - 1], segs = S.segmentsOf(L), took = [];
    const soon = (c, steps) => { const f = { ...c }; for (let i = 1; i <= steps; i++) if (S.step(f, none, segs).length) return i; return 0; };
    for (const always of [false, true]) for (const off of [-0.18, -0.12, -0.05, 0, 0.05, 0.1, 0.15]) {      // short pushes, or the direction held all the way
      const c = S.newCart(L), items = [...L.items], start = floor === "14" ? 7 : L.entry.dir; let t = 0, clock = 0, k = 0, at = null, from = 0, until = floor === "14" ? 0.6 : 1, last = start, was = null, gone = false;
      while (!gone && t < L.time) {
        if (at === null && k < chain.length && c.frozen <= 0 && t >= from - 0.3) { const i = soon(c, 30); if (i) { at = Math.max(t + i * H + off, t + H); from = Infinity; } }
        let tap = null; if (at !== null && t >= at) { last = tap = S.DIRS[chain[k++]]; at = null; from = t + 0.3; until = from + 0.45; }
        if (was === null && t >= from && t < until && soon(c, 40)) until = 0;
        const hold = always || t >= from && t < until ? last : null;
        S.step(c, { tap: tap ?? (hold !== null && was !== hold ? hold : null), held: hold }, segs); S.collect(c, items);
        t += H; if (c.frozen <= 0) clock += H; was = hold; gone = S.leaves(c, L.exit);
      }
      took.push(clock); assert(gone && !items.length && clock < L.time * 0.5, `${floor}, press ${off}${always ? " held" : ""}: ${gone ? "out" : "stuck"}, ${items.length} left, ${clock.toFixed(1)} s`);
    }
    const plain = withoutBoost(L, took[10] + 1.5);
    console.log(floor, L.floor, "press early to late", took.slice(0, 7).map((v) => v.toFixed(1)).join(" "), "- held", took.slice(7).map((v) => v.toFixed(1)).join(" "), "of", L.time, "- without a boost", plain?.toFixed(1) ?? "slower by far"); assert(plain === null || plain > took[10], "a way without boosts is faster");
  } }
