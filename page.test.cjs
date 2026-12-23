// Runs the whole page against a minimal fake DOM: title, START, then the game.
const fs = require("fs"), assert = require("assert");
const html = fs.readFileSync(__dirname + "/index.html", "utf8");
const src = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
const els = {}, on = {}; let raf;
const ctx2d = () => new Proxy({}, { get: (o, k) => k in o ? o[k] : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}, set: (o, k, v) => (o[k] = v, true) });
const el = (id) => els[id] ??= (() => { const cls = new Set(id === "root" ? ["titled"] : []), at = { "aria-pressed": "false" }, l = {}, g = ctx2d();
  return { id, style: { setProperty() {} }, dataset: { k: id }, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, v) => v ? cls.add(c) : cls.delete(c) },
    getContext: () => g, addEventListener: (t, f) => { l[t] = f; }, fire: (t) => l[t]({ currentTarget: el(id) }), click() { this.onclick?.(); l.click?.({ currentTarget: this }); }, append() {}, getBoundingClientRect: () => ({ bottom: 150 }), blur() {}, remove() { this.gone = true; },
    getAttribute: (k) => at[k], setAttribute: (k, v) => { at[k] = String(v); }, matches: () => false, closest: () => null }; })();
Object.assign(globalThis, { Path2D: class { moveTo() {} lineTo() {} closePath() {} }, innerWidth: 390, innerHeight: 844, devicePixelRatio: 3, matchMedia: () => ({ matches: false }), focus() {}, window: globalThis,
  document: { documentElement: el("root"), getElementById: el, querySelectorAll: () => [el("left"), el("right")], createElement: (n) => el(n + Math.random()), addEventListener() {}, hidden: false },
  addEventListener: (t, f) => { on[t] = f; }, requestAnimationFrame: (f) => { raf = f; } });
const peek = new Function(src + ";return { stacks: () => stacks, cans: () => cans, cart: () => cart, titled, title, state: () => state, index: () => index, items: () => items, load, LEVELS, demoInput, souvenirs, takeEscalator, draw, heldDir }")();
let now = 0; Object.defineProperty(globalThis, "performance", { value: { now: () => now } }); const run = (s) => { for (let i = 0; i < s * 60; i++) { now += 1000 / 60; raf(now); } };
const key = (t, code, k = "") => on[t]({ code, key: k, target: el("body"), preventDefault() {} });
raf(0); run(3); assert(peek.title.t === 0); key("keydown", "Enter"); run(2); assert(peek.title.t > 1 && peek.title.t < 2); // the first press starts the climb
key("keydown", "Enter"); assert(peek.title.t >= 4 && peek.title.go === null); // the next one skips it
run(1); assert(els.start.classList.contains("ready"));
els.start.fire("click"); run(0.5); assert(peek.titled()); run(1); assert(!peek.titled());
const x0 = peek.cart().x; run(1); assert(peek.cart().x === x0 && peek.state() === "ready"); // the ghost doesn't move the player
key("keydown", "ArrowRight"); run(0.5); assert(peek.state() === "play" && peek.cart().x > x0);
key("keydown", "KeyR", "r"); key("keyup", "ArrowRight"); run(0.1); key("keydown", "KeyR", "r"); assert(peek.cart().x === x0 && peek.souvenirs().length === 0);
key("keydown", "ArrowRight"); run(3.2); assert(peek.state() === "leaving" || peek.state() === "riding", peek.state()); assert.deepStrictEqual(peek.souvenirs(), ["bread"]);
key("keyup", "ArrowRight"); run(2); assert(peek.index() === 1 && peek.state() === "ready"); assert.deepStrictEqual(peek.souvenirs(), ["bread"]);
key("keydown", "ArrowDown"); run(21); key("keyup", "ArrowDown"); assert(els.verdict.textContent === "Temps écoulé");
els.next.click(); assert(peek.state() === "ready" && peek.index() === 1);
els.home.click(); assert(peek.titled()); run(2); els.start.click(); run(2); assert(!peek.titled() && peek.index() === 1);
// eight directions by touch, sliding included; two arrows make a diagonal
el("cross").getBoundingClientRect = () => ({ left: 100, right: 256, top: 600, bottom: 756 });
const touch = (type, deg, far = 55) => on[type]({ pointerId: 7, pointerType: "touch", clientX: 178 + Math.cos(deg * Math.PI / 180) * far, clientY: 678 + Math.sin(deg * Math.PI / 180) * far, target: el("body") });
for (const wobble of [-20, 0, 20]) for (let d = 0; d < 8; d++) { touch("pointerdown", d * 45 + wobble); assert(peek.heldDir() === d, d + " " + wobble); touch("pointerup", 0); }
touch("pointerdown", 0); touch("pointermove", 26); assert(peek.heldDir() === 0); touch("pointermove", 45); assert(peek.heldDir() === 1); touch("pointermove", 45, 5); assert(peek.heldDir() === 1); touch("pointerup", 0); assert(peek.heldDir() === null);
for (const [a, b, d] of [["Up", "Right", 7], ["Right", "Down", 1], ["Left", "Up", 5], ["Down", "Left", 3], ["Left", "Right", 0]]) { key("keydown", "Arrow" + a); key("keydown", "Arrow" + b); assert(peek.heldDir() === d); key("keyup", "Arrow" + a); key("keyup", "Arrow" + b); }
for (let i = 2; i < 7; i++) { peek.load(i); run(1); assert(peek.state() === "ready"); }
// a stack on the way: the cans fly, the cart keeps its speed, a restart puts them back
key("keydown", "ArrowUp"); run(0.1); key("keyup", "ArrowUp"); { const c = peek.cart(), n = peek.stacks().length; Object.assign(c, { x: 850, y: 157, vx: -500, vy: 0 }); run(0.3); assert(peek.stacks().length === n - 1 && peek.cans().length === 14 && c.vx < -400); key("keydown", "KeyR"); assert(peek.stacks().length === n && !peek.cans().length); run(0.1); }
peek.takeEscalator(); run(1); assert(peek.state() === "ending"); run(15.5); assert(!els.leave.classList.contains("on")); run(2); assert(els.leave.classList.contains("on"));
els.leave.click(); assert(peek.titled() && peek.state() === "ready"); run(2); els.start.click(); run(2); assert(peek.index() === 0 && peek.souvenirs().length === 0);
console.log("page ok");
