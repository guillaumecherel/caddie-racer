// Renders the title screen without a browser: node shot.cjs out.png
const fs = require("fs"), zlib = require("zlib");
const src = fs.existsSync("/tmp/title.js") && process.argv[3] ? fs.readFileSync("/tmp/title.js", "utf8") : fs.readFileSync(__dirname + "/caddie-racer.html", "utf8").match(/<script id="title">([\s\S]*?)<\/script>/)[1];
const Title = new Function(src + ";return Title")();
function shot(w, h, o) {
  const px = new Uint8Array(w * h * 3); let n = 0;
  const ctx = { clearRect() {}, fillRect(x, y, a, b) {
    n++; let col, al = 1; const s = this.fillStyle;
    if (s[0] === "#") { if (s.length !== 7) throw s; col = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); } else { const v = s.match(/[\d.]+/g).map(Number); col = v; al = v[3]; }
    for (const v of [x, y, a, b]) if (!Number.isFinite(v)) throw new Error("NaN rect");
    for (let j = Math.max(0, y); j < Math.min(h, y + b); j++) for (let i = Math.max(0, x); i < Math.min(w, x + a); i++) for (let k = 0; k < 3; k++) { const q = (j * w + i) * 3 + k; px[q] = px[q] * (1 - al) + col[k] * al; }
  } };
  o.end ? Title.ending(ctx, w, h, o) : Title.draw(ctx, w, h, o); return { px, w, h, n };
}
const TITLES = [[150, 170, { t: 1 }], [150, 170, { t: 4 }], [150, 170, { t: 4.2, go: .5 }], [195, 380, { t: 9 }], [380, 180, { t: 6.55 }]];
const all = ["bread", "leek", "apple", "cheese", "milk", "fish", "bear", "duck", "cactus", "banana"], end = (w, h, t, souvenirs = all) => [w, h, { end: true, t, souvenirs }];
const END = [[150, 219, { t: 0, waiting: .2 }], [150, 219, { t: 2 }], [150, 219, { t: 7 }], end(150, 219, .9), end(150, 219, 1.7), end(150, 219, 2.4), end(150, 219, 4.6), end(375, 540, 17.4)];
const Z = 2, shots = (process.env.END ? END : TITLES).map((a) => shot(...a));
const W = shots.reduce((a, s) => a + s.w + 6, 0) * Z, H = Math.max(...shots.map((s) => s.h)) * Z, raw = Buffer.alloc((W * 3 + 1) * H, 90);
let x0 = 0;
for (const s of shots) { for (let y = 0; y < s.h * Z; y++) for (let x = 0; x < s.w * Z; x++) for (let k = 0; k < 3; k++) raw[y * (W * 3 + 1) + 1 + (x0 + x) * 3 + k] = s.px[((y / Z | 0) * s.w + (x / Z | 0)) * 3 + k]; x0 += (s.w + 6) * Z; }
for (let y = 0; y < H; y++) raw[y * (W * 3 + 1)] = 0;
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), r = Buffer.alloc(4); l.writeUInt32BE(d.length); r.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([l, b, r]); };
const hd = Buffer.alloc(13); hd.writeUInt32BE(W); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 2;
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", hd), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
console.log(W, H, "rects per frame", shots.map((s) => s.n).join(" "));
