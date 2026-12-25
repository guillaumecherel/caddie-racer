const fs = require("fs"), assert = require("assert");
const html = fs.readFileSync(__dirname + "/index.html", "utf8");
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
new Function(scripts.join("\n")); // syntax
const S = new Function(scripts[0] + ";return {TUNE,LEVELS,segmentsOf,newCart,step,bounce,moverBox}")();
const L = S.LEVELS[2], segs = S.segmentsOf(L), sp = (c) => Math.hypot(c.vx, c.vy);
// bounce on the top wall (normal 0,1)
const hit = { nx: 0, ny: 1, x: 0, y: 0 }, deg = (c) => Math.atan2(c.vy, c.vx) * 180 / Math.PI;
const near = (a, e, tol = 1e-6) => assert(Math.abs(a - e) < tol, a + " != " + e);
const none = { tap: null, held: null };
const cart = (vx, vy) => ({ ...S.newCart({ start: { x: 0, y: 30, a: 0 } }), vx, vy });
{ const c = cart(300, -400); S.bounce(c, hit); near(deg(c), Math.atan2(400, 300) * 180 / Math.PI); near(sp(c), 375); near(c.aim, 0); } // mirror, slower, not turned
{ const c = cart(300, -400); c.tap = { tap: 0, held: 0 }; S.bounce(c, hit); near(sp(c), 780); near(deg(c), 0); near(c.aim, 0); }        // pressed right: faster, to the right
// chained boosts: each adds its full speed to the last, without limit; then only friction slows the cart
{ const c = cart(0, -400); for (let i = 0; i < 20; i++) { c.tap = { tap: 2, held: 2 }; S.bounce(c, hit); near(sp(c), 400 + (i + 1) * S.TUNE.boost); c.vy = -Math.abs(c.vy); c.vx = 0; }
  c.frozen = 0; const v = sp(c); for (let i = 0; i < 480; i++) S.step(c, none, []); near(sp(c), v * Math.exp(-S.TUNE.drag * 4), 1e-3); }
// pressing a backward diagonal: slows down and turns to the side pressed, never the other one, whatever the way it rolls
for (let d = 0; d < 8; d++) for (const [off, side] of [[3, 1], [-3, -1]]) {
  const a = d * Math.PI / 4, c = S.newCart({ start: { x: 0, y: 0, a } }), to = (d + off + 8) % 8; c.vx = Math.cos(a) * 600; c.vy = Math.sin(a) * 600;
  let across = 0, before = 600; const ahead = () => c.vx * Math.cos(a) + c.vy * Math.sin(a);
  for (let i = 0; i < 240; i++) { S.step(c, { tap: i ? null : to, held: to }, []); const now = side * (c.vy * Math.cos(a) - c.vx * Math.sin(a)); assert(now >= across - 1e-9 && ahead() < before); across = now; before = ahead(); }
  assert(across > 100 && ahead() < 0); }
// far faster than any chain of boosts: walls still hold
for (const n of S.LEVELS.keys()) { const w = S.segmentsOf(S.LEVELS[n]); for (let d = 0; d < 32; d++) { const c = S.newCart(S.LEVELS[n]); c.vx = 9000 * Math.cos(d * Math.PI / 16); c.vy = 9000 * Math.sin(d * Math.PI / 16); for (let i = 0; i < 600; i++) { S.step(c, none, w); assert(w.inside(c.x, c.y)); } } }
// movers: never closer than 90 to a wall they move towards; same place at the same moment; still during the pause of a bounce
S.LEVELS.forEach((level, n) => { const still = S.segmentsOf({ ...level, movers: [] }); for (const m of level.movers ?? []) for (let q = 0; q < 1; q += .02) {
  const [x, y, w, h] = S.moverBox(m, q * m.period), across = m.by[0] !== 0;
  for (const s of [1, -1]) for (let a = 2; a < (across ? h : w); a += 6) for (let d = 1, inside = null; d < 90; d += 8) {
    const px = across ? (s > 0 ? x + w + d : x - d) : x + a, py = across ? y + a : (s > 0 ? y + h + d : y - d), free = still.inside(px, py);
    if (inside === null) { inside = free; if (!free) break; } else assert(free, `floor ${n + 1}: ${m.kind} too close to a wall`);
  } } });
{ const level = { walls: [[0, 0], [600, 0], [600, 600], [0, 600]], movers: [{ kind: "pallet", box: [400, 200, 80, 200], by: [0, 100], period: 4 }] }, w = S.segmentsOf(level), c = { ...S.newCart({ start: { x: 200, y: 330, a: 0 } }), vx: 500 };
  let e = []; for (let i = 0; i < 100 && !e.length; i++) e = S.step(c, none, w); assert(e.length && c.vx < 0 && Math.abs(c.x - 367) < 8);
  S.step(c, { tap: 6, held: 6 }, w); const at = c.clock; assert(c.frozen > 0 && e[0].boosted); S.step(c, none, w); near(c.clock, at); near(sp(c), e[0].speed + S.TUNE.boost, 1e-6); }
// turning without a wall is slower than pushing straight
{ const gain = (vx, vy) => { const c = cart(vx, vy); for (let i = 0; i < 60; i++) S.step(c, { tap: i ? null : 0, held: 0 }, []); return c.vx - vx; }; const slow = gain(0, 400), turn = S.TUNE.turn; S.TUNE.turn = 1; assert(slow < 0.9 * gain(0, 400)); S.TUNE.turn = turn; }
// eight directions: a press points the cart there at once
const compass = (c) => ((Math.round(c.aim / Math.PI * 4) % 8) + 8) % 8, facing = (a) => S.newCart({ start: { x: 0, y: 0, a: a * Math.PI / 4 } });
for (let from = 0; from < 8; from++) for (let to = 0; to < 8; to++) { const c = facing(from); S.step(c, { tap: to, held: to }, []); for (let i = 0; i < 40; i++) S.step(c, none, []); assert(compass(c) === to && sp(c) < 1.2 * S.TUNE.thrust * S.TUNE.step); }
// letting go of two arrows, one a moment before the other: still on the diagonal; one kept: follows it
const letGo = (ms) => { const c = facing(7); S.step(c, { tap: 0, held: 7 }, []); for (let i = 0; i < 60; i++) S.step(c, { tap: null, held: 7 }, []); for (let i = 0; i < ms * .12; i++) S.step(c, { tap: null, held: 0 }, []); return compass(c); };
assert(letGo(40) === 7 && letGo(300) === 0);
// off a wall (above): straight out that way, whatever the way in, late too, changed during the pause; into the wall: the mirror line
const out = (vx, presses, late = 0) => { const c = cart(vx, -300); S.bounce(c, hit); for (let i = 0; i < late * 120; i++) S.step(c, none, []); for (const [tap, held] of presses) { S.step(c, { tap, held }, []); for (let i = 0; i < 4; i++) S.step(c, { tap: null, held }, []); } return Math.round(deg(c)); };
for (const vx of [300, -300, 0]) for (const d of [0, 1, 2, 3, 4]) for (const late of [0, .15]) assert.strictEqual(out(vx, [[d, d]], late), d * 45);
assert.deepStrictEqual([out(300, [[6, 6]]), out(-300, [[5, 5]]), out(300, [[2, 2], [4, 3]]), out(300, [[4, 5]]), out(300, [[2, 2], [0, 0]])], [45, 135, 135, 180, 0]);   // 3rd: down, then left with it; 4th: left, up still held
// pressed up to 0.2 s before the wall: bounced and boosted within that very step
{ const c = { ...S.newCart({ start: { x: 400, y: 100, a: 0 } }), vx: 0, vy: -500 }, e = S.step(c, { tap: 0, held: 0 }, S.segmentsOf(S.LEVELS[4]));
  assert(e.length === 1 && e[0].boosted && sp(c) > 700 && Math.round(deg(c)) === 0); near(c.y + c.lagY, 100, 12); }
// held: pushes at once where it points, and turns while pushing elsewhere; a tap never pushes
const go = (hold) => { const c = S.newCart({ start: { x: 0, y: 0, a: 0 } }); for (let i = 0; i < 90; i++) S.step(c, { tap: i ? null : hold[0], held: i < hold[1] * 120 ? hold[0] : null }, []); return [Math.round(sp(c) / 10) * 10, Math.round(c.aim / Math.PI * 4)]; };
console.log("hold right", go([0, 1]), "hold up", go([6, 1]), "tap up", go([6, .1])); assert(go([6, .1])[0] === 0 && go([0, 1])[0] > 200 && go([6, 1])[1] === -2);
// boosted: time stops, a second press turns again and starts the pause over, then it leaves from the wall itself
{ const w = S.segmentsOf(S.LEVELS[4]), c = { ...S.newCart({ start: { x: 300, y: 60, a: 0 } }), vx: -300, vy: -300 }, at = [];
  for (let i = 0; i < 80; i++) { S.step(c, { tap: i === 0 ? 2 : i === 18 ? 1 : null, held: null }, w); at.push([c.x, c.y, c.frozen]); }
  const go = at.findIndex(([, , frozen]) => frozen <= 0), off = (c.x - at[go][0]) - (c.y - at[go][1]);
  console.log("frozen for", (go / 120).toFixed(2), "s, then", Math.round(deg(c)), "degrees at", sp(c).toFixed(0), "- off the line by", off.toFixed(1), "px");
  assert(go / 120 > .3 && go / 120 < .36 && Math.round(deg(c)) === 45 && Math.abs(off) < 2); }
// demo path: push up, pivot left before the cut corner
let c = S.newCart(L), ev = [], t = 0;
let k = 0; while (!ev.length && t < 5) { ev = S.step(c, { tap: k++ ? null : 6, held: c.y >= 420 ? 6 : null }, segs); t += S.TUNE.step; }
console.log("first bounce", t.toFixed(2) + "s", ev[0], "speed", sp(c).toFixed(0));
assert(c.vx < -100 && Math.abs(c.vy) < 60);
// random play among the movers: never through anything, never stuck for good
S.LEVELS.forEach((level, n) => { if (!level.movers) return; const w = S.segmentsOf(level); for (let r = 0; r < 12; r++) { const c = S.newCart(level); let inp = {};
  for (let i = 0; i < 3000; i++) { if (i % 30 === 0) { const d = Math.random() * 8 | 0; inp = { tap: d, held: Math.random() < .7 ? d : null }; } S.step(c, inp, w); inp.tap = null; assert(w.inside(c.x, c.y), "through on floor " + (n + 1)); } } });
// random play never leaves the floor or explodes
let max = 0, n = 0;
for (let r = 0; r < 200; r++) {
  c = S.newCart(L); let inp = {};
  for (let i = 0; i < 6000; i++) {
    if (i % 30 === 0) { const d = Math.random() < .5 ? Math.floor(Math.random() * 4) * 2 : null; inp = { tap: d, held: Math.random() < .7 ? d : null }; }
    n += S.step(c, inp, segs).length; inp.tap = null; max = Math.max(max, sp(c));
    for (const s of segs) assert((c.x - s.x) * s.nx + (c.y - s.y) * s.ny > 10, "escaped " + JSON.stringify(c));
  }
}
console.log("random play ok, bounces", n, "max speed", max.toFixed(0), "bytes", html.length);



// sound: strict stand-in for Web Audio, as Node has none
const fin = (...v) => v.forEach((x) => assert(Number.isFinite(x), "not finite"));
const param = () => ({ value: 0, setValueAtTime: fin, setTargetAtTime: fin, cancelScheduledValues: fin, linearRampToValueAtTime: fin, exponentialRampToValueAtTime(v, t) { fin(v, t); assert(v > 0); } });
let voices = 0;
class Ctx { sampleRate = 48000; currentTime = 0; state = "running"; resume() { return Promise.resolve(); } destination = {};
  node() { return { gain: param(), frequency: param(), playbackRate: param(), Q: param(), setPeriodicWave(w) { assert(w); }, connect(n) { assert(n); }, start(t = 0, o = 0) { fin(t, o); voices++; }, stop: fin }; }
  createGain() { return this.node(); } createOscillator() { return this.node(); } createBufferSource() { return this.node(); } createDynamicsCompressor() { return this.node(); }
  createPeriodicWave(a, b) { assert(a.length === b.length); return {}; } createWaveShaper() { return this.node(); } createBiquadFilter() { return this.node(); }
  createBuffer(c, n) { assert(Number.isInteger(n)); const d = new Float32Array(n); this.last = d; bufs.push(d); return { getChannelData: () => d }; } }
const bufs = []; let actx;
globalThis.AudioContext = class extends Ctx { constructor() { super(); actx = this; } };
globalThis.matchMedia = () => ({ matches: false });
let timer; globalThis.setInterval = (f) => { timer = f; };
const Snd = new Function(scripts[1] + ";globalThis.song = compileSong(SONG); return Sound")();
Snd.move(100); Snd.bounce(1, 100);  // before unlock: silent, no error
let t0 = performance.now(); Snd.unlock(); console.log("sound built in", Math.round(performance.now() - t0), "ms");
for (const d of bufs) assert(d.every((v) => Math.abs(v) <= 1) && d.some((v) => v > 0) && d.some((v) => v < 0));
const count = (d) => { actx.currentTime += 1; voices = 0; Snd.bounce(d, 300); return voices; };
assert.deepStrictEqual([-1, 0, .2, .5, 1].map(count), [4, 4, 5, 8, 11]);
for (const s of [0, 50, 2000]) Snd.move(s); Snd.mute(true);
console.log("sound ok, buffers", bufs.map((b) => b.length));

// metal: bright, and no single pitch standing out
const m = bufs.find((b) => b.length === 24000), pow = [];
for (let f = 200; f < 12000; f += 20) { let re = 0, im = 0; for (let i = 0; i < 9600; i++) { re += m[i] * Math.cos(2 * Math.PI * f * i / 48000); im += m[i] * Math.sin(2 * Math.PI * f * i / 48000); } pow.push([f, re * re + im * im]); }
const tot = pow.reduce((a, p) => a + p[1], 0), top = pow.reduce((a, p) => p[1] > a[1] ? p : a);
console.log("metal: centre", Math.round(pow.reduce((a, p) => a + p[0] * p[1], 0) / tot), "Hz, strongest 20 Hz band", (100 * top[1] / tot).toFixed(1) + " %");
assert(top[1] / tot < 0.2);

// music: whole loop plays, then stops when switched off
actx.currentTime += 10;
voices = 0; timer(); assert(voices === 0); Snd.rise(4.2); console.log("rise voices", voices); assert(voices > 60); Snd.rise(0); Snd.play("title"); voices = 0; for (let k = 0; k < 320; k++) { timer(); actx.currentTime += 0.04; } assert(voices > 100); console.log("title song voices", voices);
Snd.wind(true); Snd.chime(3); Snd.wind(false); Snd.play("ending"); let lastNote = 0; for (let k = 0; k < 1000; k++) { voices = 0; timer(); if (voices) lastNote = k * .04; actx.currentTime += .04; } console.log("ending song: last note booked at", lastNote.toFixed(1), "s"); assert(lastNote > 17 && lastNote < 21);
Snd.play("none"); voices = 0; timer(); assert(voices === 0); Snd.start().then(() => {}); Snd.play("game"); actx.currentTime += 1;
let total = 0, peak = 0;
const loopS = song.length * 60 / 152 / 4;
for (let k = 0; k < loopS / 0.04; k++) { voices = 0; timer(); total += voices; peak = Math.max(peak, voices); actx.currentTime += 0.04; }
// another tune every five floors, each a full band
for (const [floor, name] of [[5, "latin"], [10, "japan"], [15, "reggae"]]) { Snd.floor(floor); let sum = 0; for (let k = 0; k < 500; k++) { voices = 0; timer(); sum += voices; actx.currentTime += .04; } console.log(name, "voices/s", sum / 20); assert(sum / 20 > 20 && sum / 20 < 90); }
Snd.music(false); voices = 0; timer(); assert(voices === 0);
console.log("music ok:", song.length / 16, "bars,", loopS.toFixed(1) + "s loop,", (total / loopS).toFixed(0), "voices/s");
