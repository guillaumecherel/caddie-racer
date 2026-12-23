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
  const [i1, i2] = L.items, goals = [...({ 5: [[85, 500], i1, [757, 230], i2], 6: [[1275, 230], i1, [500, 160], [800, 480], [327, 605], [60, 560], i2, [327, 400]] }[n] ?? L.items), [L.exit.x, L.exit.y, "exit"]];   // the last floor winds too much for a crow's flight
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
  const chains = { 4: [["left", "down"]], 5: [["up", "right", "up", "left"]], 6: [
    ["left", "downright", "left", "up", "right", "down"], ["left", "downright", "left", "downright", "right", "down"], ["downleft", "left", "down", "left", "downright", "right", "down"]] }[n] ?? [];
  const keys = S.DIRS, none = { tap: null, held: null };
  for (const [way, chain] of chains.entries()) for (const off of [-0.18, -0.12, -0.05, 0.05, 0.1, 0.15]) for (const gap of [0]) {
    const c = S.newCart(L), items = [...L.items], log = []; let t = 0, k = 0, plan = [], from = 0, until = 1, last = L.entry.dir, gone = false, was = null;
    while (!gone && t < L.time) {
      if (!plan.length && k < chain.length) {     // sees the wall coming
        const f = { ...c }; for (let i = 1; i <= 30; i++) if (S.step(f, none, segs).length) { plan = chain[k++].split(" ").map((d, m) => [t + i * H + off + m * gap, keys[d]]); from = Infinity; break; }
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
    console.log(n + 1, "way", way + 1, "press", off, gone ? "out" : "STUCK", "left", items.length, "in", t.toFixed(1) + "s", process.env.TUNE ? log.join(" ") : ""); process.env.TUNE || assert(gone && (way > 0 || items.length === 0));
  }
});

// Level 7: no way around the first rebounds, every aisle open, nothing touches a stack's place
{ const L = S.LEVELS[6], segs = S.segmentsOf(L), R = 17, G = 5;      // narrower than the cart: 17 px on each side
  const free = (x, y) => { for (let a = 0; a < 16; a++) if (!segs.inside(x + R * Math.cos(a * Math.PI / 8), y + R * Math.sin(a * Math.PI / 8))) return false; return true; };
  const reach = (closed) => { const seen = new Set(), todo = [[1275, 810]]; while (todo.length) { const [x, y] = todo.pop(), k = x + "," + y; if (seen.has(k) || !free(x, y) || closed(x, y)) continue; seen.add(k); todo.push([x + G, y], [x - G, y], [x, y + G], [x, y - G]); } return seen; };
  const all = reach(() => false); assert(all.has("300,850") && all.has("940,155") && all.has("180,210"));
  for (const [x, y] of L.stacks) assert(segs.inside(x - 29, y) && segs.inside(x + 29, y) && segs.inside(x, y - 29) && segs.inside(x, y + 29));
  assert(!reach((x, y) => x > 1080 && y < 340).has("300,850"), "a way around the top right"); console.log("7 no shortcut"); }
