/*
  THE DINO  -  AI EDITION
  =======================
  Everything from the normal version, plus:
      * COMBOS + SCORE  - catch fruit quickly in a row: x2 .. x5 points, bonus coins every 10 in a row
      * BEST SCORE      - saved, shown on the home screen, "NEW BEST!" party when you beat it
      * POWER-UPS       - Magnet (pulls fruit and coins to you), Slow-Motion clock, Golden Apple (+3 food, +2 coins)
      * MISSIONS        - 3 goals at a time that pay coins; claim one and a new one appears
      * CLOSE CALLS     - a bomb that only just misses you = "CLOSE ONE!" bonus points
      * TUTORIAL        - the first time you play, a hand shows you how to drag the dinosaur
      * JUICE           - dust when the dinosaur runs, a freeze-frame when you get hit, power-up timers

  A 2D fruit-catching game that runs in any web browser (computer, tablet or phone).
  It is a translation of main.py (the pygame version): same game, same rules, same look.

  HOW TO RUN (on your computer)
      Keep index.html and game.js in the same folder, then double-click index.html.

  HOW TO PUT IT ONLINE
      Upload index.html and game.js to your GitHub repository and turn on GitHub Pages.

  CONTROLS
      Mouse or finger - press PLAY, then press and hold on the dinosaur and drag it anywhere.
      F               - full screen on / off  (Esc also leaves full screen)
      P or Esc        - pause the game
      SKINS button    - (home screen, top left) choose which dinosaur and fruit set you play with
      SHOP button     - (home screen, under SKINS) buy new skins and fruit sets with your coins
      SETTINGS button - (home screen, top right) volume for the home music and for the game arena

  COINS
      Gold dino coins fall from the sky on every level.  Catch them!  They are saved in the browser,
      so you keep them after the game ends.

  RULES
      Catch the falling fruit (each one = +1 FOOD).  Never touch a bomb!
      35 FOOD = level 2 (faster fruit)      65 FOOD = level 3 (tricky fruit + shields)
      100 FOOD = you win.   A bomb sends you back to level 1.

  Everything (dinosaur, fruit, backgrounds, even the sound effects) is drawn or
  made by the code below, so there are no image or sound files to carry around.

  PYTHON  ->  JAVASCRIPT  cheat sheet for reading this file
      pygame Surface         ->  a <canvas> made with makeCanvas()
      surface.blit(img, ..)  ->  ctx.drawImage(img, ..)
      (r, g, b) tuples       ->  [r, g, b] arrays
      random.uniform(a, b)   ->  rand(a, b)
      class / def / self     ->  class / function / this
*/
"use strict";

// =============================================================================
//  SETTINGS  -  numbers you can play with
// =============================================================================
const W = 1280, H = 720;     // the game is drawn at this size, the browser scales it to your screen

const LEVEL_2_AT = 35;       // FOOD needed to reach level 2   (FOOD never resets between levels)
const LEVEL_3_AT = 65;       // FOOD needed to reach level 3
const WIN_AT = 100;          // FOOD needed to win

// speed = how fast things fall (pixels per second), spawnEvery = seconds between pairs of fruit,
// bombRate = bombs per second on average, wobble = 1 means things also drift and zig-zag sideways
const LEVELS = {
  1: { speed: [190, 320], spawnEvery: 1.40, bombRate: 0.30, wobble: 0 },
  2: { speed: [300, 470], spawnEvery: 1.35, bombRate: 0.30, wobble: 0 },
  3: { speed: [400, 620], spawnEvery: 1.05, bombRate: 0.40, wobble: 1 },
};
const SHIELD_RATE = 0.12;    // shields per second on average (level 3 only)
const SHIELD_SECONDS = 5.0;   // how long the shield protects the dinosaur
const COIN_EVERY = [3.5, 7.0];  // a coin falls every 3.5 - 7 seconds
const COMBO_TIME = 2.2;         // seconds you have to catch the next fruit to keep a combo going
const POWER_EVERY = [9, 15];    // a power-up (magnet, clock or golden apple) falls every 9 - 15 seconds
const MAGNET_SECONDS = 7.0;
const SLOW_SECONDS = 5.0;

/** Combo -> points multiplier. */
function comboMult(c) { return c >= 15 ? 5 : c >= 10 ? 4 : c >= 6 ? 3 : c >= 3 ? 2 : 1; }
const SOUND_ON = true;       // false = silent game

const GROUND_TOP = 640;      // where the grass starts on screen
const FLOOR_Y = 664;         // fruit and bombs land here
const STAND_Y = 678;         // y of the dinosaur's feet when it stands on the ground

const DINO_PAD = 20;                // empty space above the head in the dinosaur picture (room for hair)
const DINO_W = 200, DINO_H = 190;   // size of the dinosaur picture
const DINO_FOOT = 184;              // y (inside that picture) where the feet touch the ground
const DINO_START_X = 40;            // where the dinosaur stands (far left) when a game starts

const IS_TOUCH = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;


// =============================================================================
//  SMALL HELPERS
// =============================================================================
const PI = Math.PI, TAU = Math.PI * 2;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function mod(a, b) { return ((a % b) + b) % b; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function choice(list) { return list[Math.floor(Math.random() * list.length)]; }

function lerpColor(c1, c2, t) {
  t = clamp(t, 0, 1);
  return c1.map((v, i) => Math.round(v + (c2[i] - v) * t));
}

function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
/** Overshoots a little and settles - makes pop-ups feel bouncy. */
function easeOutBack(t, s = 1.70158) {
  t = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * t * t * t + s * t * t;
}

/** A random number maker that always gives the same numbers for the same seed (like random.Random(seed)). */
function makeRng(seed) {
  let s = (seed * 2654435761) >>> 0;
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    random: next,
    uniform: (a, b) => a + next() * (b - a),
    choice: list => list[Math.floor(next() * list.length)],
  };
}

/** Turns [r, g, b] (or [r, g, b, alpha 0-255]) into a colour the canvas understands. */
function paint(c) {
  if (typeof c === "string") return c;
  return c.length > 3 ? `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})` : `rgb(${c[0]},${c[1]},${c[2]})`;
}

function starPoints(cx, cy, rOut, rIn, angle = 0, points = 5) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = angle + PI * i / points - PI / 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** Turns a few points into a smooth curve (Catmull-Rom spline). */
function catmull(points, samples = 8) {
  const p = [points[0], ...points, points[points.length - 1]];
  const out = [];
  for (let i = 1; i < p.length - 2; i++) {
    const p0 = p[i - 1], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2];
    for (let s = 0; s < samples; s++) {
      const t = s / samples, t2 = t * t, t3 = t2 * t;
      const f = k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                         + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** A fat curved 'sausage': a smooth centre line with a width at each point -> polygon. */
function tubePolygon(points, widths, samples = 8, extra = 0) {
  const centre = catmull(points, samples);
  const n = centre.length;
  const left = [], right = [];
  for (let k = 0; k < n; k++) {
    const seg = Math.min(Math.floor(k / samples), widths.length - 2);
    const local = (k - seg * samples) / samples;
    const w = (lerp(widths[seg], widths[seg + 1], Math.min(local, 1)) + extra) / 2;
    const a = centre[Math.max(k - 1, 0)], b = centre[Math.min(k + 1, n - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d;
    left.push([centre[k][0] + nx * w, centre[k][1] + ny * w]);
    right.push([centre[k][0] - nx * w, centre[k][1] - ny * w]);
  }
  return left.concat(right.reverse());
}

/** Turns point p around centre c by ang radians (positive = clockwise on screen). */
function rotatePoint(p, c, ang) {
  const dx = p[0] - c[0], dy = p[1] - c[1];
  const ca = Math.cos(ang), sa = Math.sin(ang);
  return [c[0] + dx * ca - dy * sa, c[1] + dx * sa + dy * ca];
}

/** Points around a tilted ellipse. */
function ellipsePoints(cx, cy, rx, ry, deg = 0, n = 28) {
  const out = [];
  const a = deg * PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  for (let k = 0; k < n; k++) {
    const t = TAU * k / n;
    const x = rx * Math.cos(t), y = ry * Math.sin(t);
    out.push([cx + x * ca - y * sa, cy + x * sa + y * ca]);
  }
  return out;
}

function rectPts(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }


// =============================================================================
//  CANVAS DRAWING BASICS
// =============================================================================
function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function pathPoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function fillPoly(ctx, color, pts) {
  ctx.fillStyle = paint(color);
  pathPoly(ctx, pts);
  ctx.fill();
}

function fillEllipse(ctx, color, cx, cy, rx, ry) {
  ctx.fillStyle = paint(color);
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(rx, 0.1), Math.max(ry, 0.1), 0, 0, TAU);
  ctx.fill();
}

function fillCircle(ctx, color, cx, cy, r) { fillEllipse(ctx, color, cx, cy, r, r); }

function strokeCircle(ctx, color, cx, cy, r, width) {
  ctx.strokeStyle = paint(color);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(r, 0.1), 0, TAU);
  ctx.stroke();
}

function drawLine(ctx, color, a, b, width) {
  ctx.strokeStyle = paint(color);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function strokePolyline(ctx, color, pts, width) {
  ctx.strokeStyle = paint(color);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function linearGradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) g.addColorStop(p, paint(c));
  return g;
}

/** A ball with a light spot toward (lx, ly): many ellipses that shrink and brighten. */
function shadedEllipse(ctx, cx, cy, rx, ry, dark, light, lx = -0.45, ly = -0.55, steps = 16) {
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const a = rx * (1 - 0.78 * t), b = ry * (1 - 0.78 * t);
    fillEllipse(ctx, lerpColor(dark, light, Math.pow(t, 1.1)), cx + lx * rx * 0.55 * t, cy + ly * ry * 0.55 * t, a, b);
  }
}

/** Draws a picture centred on (x, y), turned by deg degrees (positive = counter-clockwise, like pygame). */
function drawRotated(ctx, img, x, y, deg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-deg * PI / 180);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

function drawCentered(ctx, img, x, y, scale = 1) {
  const w = img.width * scale, h = img.height * scale;
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
}


// =============================================================================
//  GLOWS AND SOFT SHADOWS  (small pictures made once and reused)
// =============================================================================
const glowCache = new Map();
const shadowCache = new Map();

/** A soft round light on a black background - added onto the screen it looks like a glow. */
function glowSprite(radius, color, power = 2) {
  const key = radius + "|" + color.join(",") + "|" + power;
  let c = glowCache.get(key);
  if (!c) {
    c = makeCanvas(radius * 2, radius * 2);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, k = Math.pow(1 - t, power);
      g.addColorStop(t, paint([Math.round(color[0] * k), Math.round(color[1] * k), Math.round(color[2] * k)]));
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, radius * 2, radius * 2);
    glowCache.set(key, c);
  }
  return c;
}

/** Adds light onto the picture. strength 0..1 makes it dimmer. */
function addGlow(ctx, x, y, radius, color, power = 2, strength = 1) {
  if (strength <= 0.01) return;
  radius = Math.max(Math.floor(radius / 4) * 4, 4);
  const g = glowSprite(radius, color, power);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp(strength, 0, 1);
  ctx.drawImage(g, x - radius, y - radius);
  ctx.restore();
}

/** A dark oval that fades out toward its edge. */
function softShadow(w, h, alpha = 120) {
  w = Math.max(Math.round(w), 2);
  h = Math.max(Math.round(h), 2);
  const key = w + "|" + h + "|" + alpha;
  let c = shadowCache.get(key);
  if (!c) {
    c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    ctx.translate(w / 2, h / 2);
    ctx.scale(w / 2, h / 2);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    const a = alpha / 255;
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.4, `rgba(0,0,0,${a * 0.75})`);
    g.addColorStop(0.75, `rgba(0,0,0,${a * 0.3})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    shadowCache.set(key, c);
  }
  return c;
}

function drawShadow(ctx, sprite, x, y, alpha = 1) {
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(sprite, x, y);
  ctx.globalAlpha = 1;
}


// =============================================================================
//  FONTS AND FANCY TEXT  (gradient fill + black outline + soft shadow)
// =============================================================================
// The fonts are loaded from Google Fonts in index.html, so they look the same on every computer and phone.
function fontFor(kind, size) {
  return kind === "title"
    ? `${size}px Anton, Impact, "Arial Black", sans-serif`
    : `900 ${size}px Nunito, "Arial Rounded MT Bold", "Trebuchet MS", Verdana, sans-serif`;
}

const textCache = new Map();
const measureCtx = makeCanvas(4, 4).getContext("2d");

/** Returns a picture of the text: gradient fill, outline and a drop shadow. */
function fancyText(text, kind, size, top, bottom, opts = {}) {
  const outline = opts.outline || [0, 0, 0];
  const outlinePx = opts.outlinePx !== undefined ? opts.outlinePx : 3;
  const shadow = opts.shadow || [0, 4];
  const shadowAlpha = opts.shadowAlpha !== undefined ? opts.shadowAlpha : 110;
  const key = [text, kind, size, top, bottom, outline, outlinePx, shadow, shadowAlpha].join("|");
  let c = textCache.get(key);
  if (c) return c;

  const font = fontFor(kind, size);
  measureCtx.font = font;
  const m = measureCtx.measureText(text);
  const ascent = Math.ceil(m.actualBoundingBoxAscent || size * 0.8);
  const descent = Math.ceil(m.actualBoundingBoxDescent || size * 0.2);
  const w = Math.ceil(m.width), h = ascent + descent;
  const pad = outlinePx + 3;
  const [sx, sy] = shadow;
  c = makeCanvas(w + 2 * pad + Math.abs(sx), h + 2 * pad + Math.abs(sy));
  const ctx = c.getContext("2d");
  const ox = pad + Math.max(-sx, 0), oy = pad + Math.max(-sy, 0);
  const base = oy + ascent;
  ctx.font = font;
  ctx.lineJoin = "round";
  if (shadowAlpha > 0) {
    ctx.globalAlpha = shadowAlpha / 255;
    ctx.fillStyle = ctx.strokeStyle = "#000";
    ctx.lineWidth = outlinePx * 2;
    ctx.strokeText(text, ox + sx, base + sy);
    ctx.fillText(text, ox + sx, base + sy);
    ctx.globalAlpha = 1;
  }
  if (outlinePx > 0) {
    ctx.strokeStyle = paint(outline);
    ctx.lineWidth = outlinePx * 2;
    ctx.strokeText(text, ox, base);
  }
  ctx.fillStyle = linearGradient(ctx, 0, oy, 0, oy + h, [[0, top], [1, bottom]]);
  ctx.fillText(text, ox, base);
  textCache.set(key, c);
  return c;
}


// =============================================================================
//  SOUND EFFECTS  (made from math - no sound files needed)
// =============================================================================
class GameAudio {
  constructor() {
    this.sounds = {};
    this.ok = false;
    this.ctx = null;
    if (!SOUND_ON) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.rate = 22050;
      // two volume "channels": home screen and game arena (set in SETTINGS)
      this.homeGain = this.ctx.createGain();
      this.gameGain = this.ctx.createGain();
      this.homeGain.connect(this.ctx.destination);
      this.gameGain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();      // fades the music in on the home screen, out in the game
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.homeGain);
      this.musicSrc = null;
      this.musicOn = false;
      this.bus = "home";
    } catch (e) {
      this.ctx = null;     // no sound in this browser: the game just stays silent
    }
  }

  /** Browsers only allow sound after the player clicks or taps, so every click calls this. */
  unlock() {
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      try { this.ctx.resume(); } catch (e) { /* ignore */ }
    }
    this.startMusic();
  }

  /** Stops all sound while the page is hidden (another tab or app). */
  sleep() {
    if (this.ctx && this.ctx.state === "running") {
      try { this.ctx.suspend(); } catch (e) { /* ignore */ }
    }
  }

  /** Home volume and game arena volume, 0 .. 1. */
  setVolumes(home, game) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.homeGain.gain.setTargetAtTime(home, now, 0.02);
    this.gameGain.gain.setTargetAtTime(game, now, 0.02);
  }

  /** The music loops forever; on = heard (home screen), off = faded out (game). */
  setMusic(on) {
    if (!this.ctx || on === this.musicOn) return;
    this.musicOn = on;
    this.musicGain.gain.setTargetAtTime(on ? 0.6 : 0, this.ctx.currentTime, on ? 0.5 : 0.25);
  }

  startMusic() {
    const buf = this.sounds.music;
    if (!buf || this.musicSrc || !this.ctx) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.musicGain);
      src.start();
      this.musicSrc = src;
    } catch (e) { /* ignore */ }
  }

  /** Makes the sounds one at a time, pausing after each so the loading bar can move. */
  *buildSteps() {
    if (!this.ctx) return;
    try {
      yield* this._build();
      this.ok = true;
    } catch (e) {
      this.sounds = {};   // something went wrong: the game just stays silent
    }
  }

  // ---- tiny synthesizer ----
  _wave(duration, fn) {
    const n = Math.floor(this.rate * duration);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = fn(i / this.rate, i / Math.max(n - 1, 1));
    return out;
  }

  _sweep(f0, f1, dur, vol = 0.5, decay = 6, shape = "sine") {
    const ratio = f1 / f0;
    return this._wave(dur, (t, u) => {
      const phase = Math.abs(ratio - 1) < 1e-6
        ? TAU * f0 * t
        : TAU * f0 * dur * (Math.pow(ratio, u) - 1) / Math.log(ratio);
      let s = Math.sin(phase);
      if (shape === "square") s = 0.55 * (s >= 0 ? 1 : -1) + 0.45 * s;
      return s * vol * Math.exp(-decay * u) * Math.min(1, t / 0.004);
    });
  }

  _noise(dur, vol = 0.6, decay = 5, smooth = 0.15) {
    let state = 0;
    return this._wave(dur, (t, u) => {
      state += smooth * (rand(-1, 1) - state);
      return state * vol * Math.exp(-decay * u);
    });
  }

  /** tracks = [samples, startTimeInSeconds] pairs added together. */
  _mix(...tracks) {
    let length = 0;
    for (const [s, start] of tracks) length = Math.max(length, Math.floor(start * this.rate) + s.length);
    const out = new Float32Array(length);
    for (const [s, start] of tracks) {
      const off = Math.floor(start * this.rate);
      for (let i = 0; i < s.length; i++) out[off + i] += s[i];
    }
    return out;
  }

  _make(samples, volume = 1) {
    const buf = this.ctx.createBuffer(1, samples.length, this.rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) data[i] = clamp(samples[i] * volume, -1, 1) * 0.915;
    return buf;
  }

  *_build() {
    const notes = { C5: 523, E5: 659, G5: 784, C6: 1047, E6: 1319, G6: 1568 };
    this.sounds.click = this._make(this._mix(
      [this._sweep(900, 1500, 0.07, 0.5, 18), 0]), 0.6);
    yield;
    this.sounds.pop = this._make(this._mix(
      [this._sweep(520, 1100, 0.13, 0.55, 12), 0],
      [this._sweep(1040, 2200, 0.09, 0.25, 14), 0.01]), 0.7);
    yield;
    this.sounds.coin = this._make(this._mix(
      [this._sweep(988, 988, 0.08, 0.4, 3, "square"), 0],
      [this._sweep(1319, 1319, 0.32, 0.4, 5, "square"), 0.07]), 0.42);
    yield;
    this.sounds.thud = this._make(this._mix(
      [this._sweep(180, 60, 0.12, 0.6, 10), 0]), 0.35);
    yield;
    this.sounds.shield = this._make(this._mix(
      [this._sweep(500, 1000, 0.18, 0.4, 6, "square"), 0],
      [this._sweep(750, 1500, 0.18, 0.4, 6, "square"), 0.09],
      [this._sweep(1000, 2000, 0.3, 0.4, 5, "square"), 0.18]), 0.5);
    yield;
    this.sounds.boom = this._make(this._mix(
      [this._noise(0.95, 0.9, 4.0, 0.2), 0],
      [this._sweep(140, 32, 0.8, 0.9, 3.5), 0]), 0.9);
    yield;
    this.sounds.puff = this._make(this._mix(
      [this._noise(0.4, 0.8, 8.0, 0.3), 0],
      [this._sweep(200, 70, 0.25, 0.5, 8), 0]), 0.6);
    yield;
    this.sounds.faint = this._make(this._mix(
      [this._sweep(440, 330, 0.28, 0.45, 3, "square"), 0.0],
      [this._sweep(392, 294, 0.28, 0.45, 3, "square"), 0.3],
      [this._sweep(349, 247, 0.28, 0.45, 3, "square"), 0.6],
      [this._sweep(294, 150, 0.6, 0.45, 2.5, "square"), 0.9]), 0.55);
    yield;
    this.sounds.levelup = this._make(this._mix(
      [this._sweep(notes.C5, notes.C5, 0.2, 0.4, 4, "square"), 0.00],
      [this._sweep(notes.E5, notes.E5, 0.2, 0.4, 4, "square"), 0.10],
      [this._sweep(notes.G5, notes.G5, 0.2, 0.4, 4, "square"), 0.20],
      [this._sweep(notes.C6, notes.C6, 0.55, 0.45, 3, "square"), 0.30],
      [this._sweep(notes.E6, notes.E6, 0.55, 0.3, 3), 0.30],
      [this._sweep(notes.G6, notes.G6, 0.55, 0.25, 3), 0.30]), 0.55);
    yield;
    const win = [[notes.C5, 0.0], [notes.E5, 0.12], [notes.G5, 0.24], [notes.C6, 0.36],
                 [notes.G5, 0.52], [notes.C6, 0.64], [notes.E6, 0.76], [notes.G6, 0.92]];
    const tracks = win.map(([f, start]) => [this._sweep(f, f, 0.3, 0.4, 4, "square"), start]);
    tracks.push([this._sweep(notes.C6, notes.C6, 1.0, 0.4, 2.5, "square"), 1.1]);
    tracks.push([this._sweep(notes.E6, notes.E6, 1.0, 0.3, 2.5), 1.1]);
    tracks.push([this._sweep(notes.G6, notes.G6, 1.0, 0.3, 2.5), 1.1]);
    this.sounds.win = this._make(this._mix(...tracks), 0.55);
    yield;
    this.sounds.whoosh = this._make(this._mix(
      [this._noise(0.5, 0.5, 2.5, 0.08), 0]), 0.45);
    yield;
    yield* this._buildMusic();
  }

  // ---- home screen music: a happy little tune, written by this code (free to use, no copyright) ----
  _note(out, start, dur, freq, vol, shape) {
    const rate = this.rate, n = out.length;
    const i0 = Math.floor(start * rate);
    const release = shape === "pad" ? 0.25 : 0.06;
    const len = Math.floor((dur + release) * rate);
    const dph = TAU * freq / rate;
    let ph = 0;
    for (let k = 0; k < len; k++) {
      const t = k / rate;
      let env = Math.min(1, t / (shape === "pad" ? 0.12 : 0.006));
      if (shape === "pluck") env *= Math.exp(-t * 7);
      else if (shape === "bass") env *= Math.exp(-t * 3.2);
      if (t > dur) env *= Math.max(0, 1 - (t - dur) / release);
      let v;
      if (shape === "lead") {
        ph += dph * (1 + 0.004 * Math.sin(TAU * 5.5 * t) * Math.min(1, t * 3));     // a little vibrato
        v = Math.sin(ph) + 0.3 * Math.sin(3 * ph) + 0.12 * Math.sin(5 * ph);
      } else if (shape === "pad") {
        ph += dph;
        v = Math.sin(ph) + 0.4 * Math.sin(2 * ph + 0.3);
      } else if (shape === "bass") {
        ph += dph;
        v = Math.sin(ph) + 0.35 * Math.sin(2 * ph);
      } else {
        ph += dph;
        v = Math.sin(ph) + 0.2 * Math.sin(2 * ph) + 0.1 * Math.sin(3 * ph);
      }
      out[(i0 + k) % n] += v * vol * env;       // "% n" wraps the end around, so the loop is seamless
    }
  }

  _drum(out, start, kind) {
    const rate = this.rate, n = out.length;
    const i0 = Math.floor(start * rate);
    const len = Math.floor({ kick: 0.22, snare: 0.16, hat: 0.05 }[kind] * rate);
    let ph = 0, prev = 0;
    for (let k = 0; k < len; k++) {
      const t = k / rate;
      let v;
      if (kind === "kick") {
        ph += TAU * (45 + 90 * Math.exp(-t * 25)) / rate;
        v = Math.sin(ph) * Math.exp(-t * 14) * 0.5;
      } else {
        const x = Math.random() * 2 - 1;
        const hp = (x - prev) * 0.5;
        prev = x;
        v = kind === "snare" ? hp * Math.exp(-t * 22) * 0.22 + Math.sin(TAU * 190 * t) * Math.exp(-t * 30) * 0.1
                             : hp * Math.exp(-t * 80) * 0.08;
      }
      out[(i0 + k) % n] += v;
    }
  }

  *_buildMusic() {
    const beat = 60 / 112, bar = 4 * beat;
    const prog = ["C", "G", "Am", "F", "C", "G", "Am", "F", "F", "G", "Em", "Am", "F", "G", "C", "C"];
    const CH = { C: [48, 52, 55], G: [43, 47, 50], Am: [45, 48, 52], F: [41, 45, 48], Em: [40, 43, 47] };
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const out = new Float32Array(Math.floor(prog.length * bar * this.rate));

    // the melody: 4-bar phrases, each played twice (the 2nd time it ends on a home note)
    const scale = [67, 69, 72, 74, 76, 79, 81, 84];
    const rhythms = [[[0, 1], [1, 0.5], [1.5, 0.5], [2, 1], [3, 1]], [[0, 0.5], [0.5, 0.5], [1, 1], [2, 0.5], [2.5, 1.5]],
                     [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]], [[0, 1], [1, 1], [2, 2]]];
    const makePhrase = (chords, seed) => {
      const rng = makeRng(seed);
      const notes = [];
      let idx = 4;
      chords.forEach((ch, b) => {
        const rh = rhythms[b % 4];
        rh.forEach(([at, len], j) => {
          if (j === 0) {                     // first note of a bar: a note of the chord
            const tones = CH[ch].map(m => m % 12);
            let best = idx, bestD = 99;
            scale.forEach((m, k) => {
              if (tones.includes(m % 12) && Math.abs(k - idx) < bestD) { best = k; bestD = Math.abs(k - idx); }
            });
            idx = best;
          } else {
            idx = clamp(idx + rng.choice([-2, -1, -1, 1, 1, 2]), 0, scale.length - 1);
          }
          notes.push([b * 4 + at, len, scale[idx]]);
        });
      });
      return notes;
    };
    const phraseA = makePhrase(prog.slice(0, 4), 7);
    const phraseB = makePhrase(prog.slice(8, 12), 21);

    for (let i = 0; i < prog.length; i++) {
      const t0 = i * bar;
      const ch = CH[prog[i]];
      for (const m of ch) this._note(out, t0, bar * 0.98, mtof(m + 12), 0.035, "pad");                     // soft chords
      const r = ch[0] - 12;
      [r, r, r + 12, r, r + 7, r, r + 12, r + 7].forEach((m, k) => {                                           // bass
        this._note(out, t0 + k * beat / 2, beat * 0.45, mtof(m), 0.13, "bass");
      });
      [0, 1, 2, 1, 0, 1, 2, 1].forEach((k2, k) => {                                                            // sparkly arpeggio
        this._note(out, t0 + k * beat / 2, beat * 0.4, mtof(ch[k2] + 24), 0.035, "pluck");
      });
      for (let b = 0; b < 4; b++) {                                                                           // drums
        if (b === 0 || b === 2) this._drum(out, t0 + b * beat, "kick");
        if (b === 1 || b === 3) this._drum(out, t0 + b * beat, "snare");
        this._drum(out, t0 + b * beat + beat / 2, "hat");
      }
      if (i % 4 === 3) this._drum(out, t0 + 3.5 * beat, "kick");
      if (i % 4 === 3) yield;
    }
    const lead = (phrase, startBar, ending) => {
      for (const [at, len, m] of phrase) {
        let note = m;
        if (ending && at >= 12) note = at >= 14 ? 72 : 76;        // land on C at the end of the 2nd time
        this._note(out, startBar * bar + at * beat, len * beat * 0.9, mtof(note), 0.07, "lead");
      }
    };
    lead(phraseA, 0, false);
    lead(phraseA, 4, true);
    lead(phraseB, 8, false);
    lead(phraseB, 12, true);
    let peak = 0;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
    this.sounds.music = this._make(out, 0.8 / Math.max(peak, 1e-6));
    yield;
  }

  play(name, bus = null) {
    const buf = this.sounds[name];
    if (!buf || !this.ctx) return;
    try {
      this.unlock();
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(bus === "game" || (!bus && this.bus === "game") ? this.gameGain : this.homeGain);
      src.start();
    } catch (e) { /* ignore */ }
  }
}


// =============================================================================
//  DRAWING TOOLS
// =============================================================================
/** A small drawing sheet with handy shape tools. finish() gives back the finished picture. */
class Pen {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.canvas = makeCanvas(w, h);
    this.ctx = this.canvas.getContext("2d");
    this.ctx.lineJoin = "round";
    this.ctx.lineCap = "round";
  }

  poly(color, pts) { fillPoly(this.ctx, color, pts); }

  /** A filled shape with an outline around it. */
  polyOutline(fill, pts, outline, ow = 2) {
    const ctx = this.ctx;
    pathPoly(ctx, pts);
    ctx.strokeStyle = paint(outline);
    ctx.lineWidth = ow * 2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.fillStyle = paint(fill);
    ctx.fill();
  }

  ellipse(color, cx, cy, rx, ry) { fillEllipse(this.ctx, color, cx, cy, rx, ry); }
  circle(color, cx, cy, r) { fillCircle(this.ctx, color, cx, cy, r); }
  line(color, a, b, width) { drawLine(this.ctx, color, a, b, width); }

  tube(color, pts, widths, extra = 0) {
    fillPoly(this.ctx, color, tubePolygon(pts, widths, 8, extra));
    this.circle(color, pts[0][0], pts[0][1], (widths[0] + extra) / 2);
    const last = pts.length - 1;
    this.circle(color, pts[last][0], pts[last][1], (widths[widths.length - 1] + extra) / 2);
  }

  shadedCircle(cx, cy, r, dark, light, lx = -0.45, ly = -0.55, steps = 16) {
    shadedEllipse(this.ctx, cx, cy, r, r, dark, light, lx, ly, steps);
  }

  shadedEllipse(cx, cy, rx, ry, dark, light, lx = -0.45, ly = -0.55, steps = 16) {
    shadedEllipse(this.ctx, cx, cy, rx, ry, dark, light, lx, ly, steps);
  }

  eraseCircle(cx, cy, r) {
    this.ctx.save();
    this.ctx.globalCompositeOperation = "destination-out";
    fillCircle(this.ctx, [0, 0, 0], cx, cy, r);
    this.ctx.restore();
  }

  finish() { return this.canvas; }
}


// =============================================================================
//  THE DINOSAUR   (a cartoon T-rex, drawn from shapes)
// =============================================================================
const DINO = {
  outline: [12, 28, 90],
  dark: [30, 74, 190],
  base: [50, 116, 238],
  light: [116, 178, 255],
  belly: [176, 218, 255],
  bellyDark: [118, 168, 238],
  spike: [20, 50, 150],
  far: [34, 84, 202],
  claw: [244, 238, 214],
  mouth: [122, 22, 48],
  tongue: [240, 96, 120],
};
// =============================================================================
//  SKINS   (every skin is the same dinosaur with its own colours, clothes, hair, face and thing to hold)
// =============================================================================
/** Makes a full colour set for a dinosaur from one main colour. */
function dinoColors(base, outline, spike) {
  return {
    outline, spike, base,
    dark: lerpColor(base, [0, 0, 0], 0.26),
    light: lerpColor(base, [255, 255, 255], 0.42),
    belly: lerpColor(base, [255, 255, 255], 0.62),
    bellyDark: lerpColor(base, [255, 255, 255], 0.28),
    far: lerpColor(base, [0, 0, 0], 0.16),
    claw: [244, 238, 214],
    mouth: [122, 22, 48],
    tongue: [240, 96, 120],
  };
}

/** Colours for the clothes a skin wears. */
function clothes(base, style, collar) {
  return {
    style, base,
    dark: lerpColor(base, [0, 0, 0], 0.3),
    light: lerpColor(base, [255, 255, 255], 0.38),
    collar: collar || lerpColor(base, [0, 0, 0], 0.3),
  };
}

// The order here is the order of the cards in the SKINS window.
const SKINS = [
  { id: "vekua", name: "VEKUAZAVRI",
    colors: dinoColors([150, 96, 62], [44, 22, 10], [24, 20, 28]),
    shirt: clothes([44, 96, 210], "hoodie"),
    hair: "messy", hairColor: [26, 22, 30],
    face: { sleepy: true, stubble: true }, prop: "pancakes",
    card: [[110, 226, 255], [16, 120, 200]] },
  { id: "gziro", name: "GZIROZAVRI",
    colors: dinoColors([246, 194, 152], [88, 42, 22], [24, 20, 28]),
    shirt: clothes([34, 70, 200], "jacket", [245, 246, 255]),
    hair: "spiky", hairColor: [26, 22, 30],
    face: { grin: true }, prop: "guitar",
    card: [[255, 206, 96], [238, 104, 28]] },
  { id: "ilo", name: "ILOZAVRI",
    colors: dinoColors([242, 198, 160], [84, 40, 20], [24, 20, 28]),
    shirt: clothes([238, 238, 248], "suit", [196, 198, 214]),
    hair: "wild", hairColor: [26, 22, 30],
    face: { beard: true, mustache: true }, prop: "mic",
    card: [[214, 156, 255], [118, 56, 210]] },
  { id: "gega", name: "GEGAZAVRI",
    colors: dinoColors([236, 226, 224], [58, 48, 60], [20, 18, 26]),
    shirt: clothes([50, 62, 72], "coat"),
    hair: "emo", hairColor: [20, 18, 26],
    face: { sleepy: true, freckles: true }, prop: "drumsticks",
    card: [[255, 132, 156], [198, 34, 78]] },
  { id: "mate", name: "MATEZAVRI",
    colors: dinoColors([252, 212, 186], [96, 46, 26], [214, 98, 40]),
    shirt: clothes([120, 186, 248], "tee", [190, 224, 255]),
    hair: "ginger", hairColor: [218, 102, 42],
    face: { mustache: true, goatee: true }, prop: "gamepad",
    card: [[255, 236, 120], [236, 168, 24]] },
  { id: "dino", name: "THE DINO",
    colors: DINO, shirt: null, hair: null, face: {}, prop: null,
    card: [[150, 214, 255], [46, 100, 228]] },
  // ---- skins you buy in the SHOP (they show up in SKINS after you buy them) ----
  { id: "lizo", name: "LIZOZAVRI", shop: true,
    colors: dinoColors([250, 150, 196], [70, 26, 56], [236, 108, 168]),
    shirt: clothes([126, 74, 40], "choco", [244, 200, 60]),
    hair: "bow", hairColor: [255, 210, 56],
    face: { lashes: true, blush: true }, prop: "flower",
    card: [[150, 238, 214], [34, 166, 146]] },
  { id: "vekuz", name: "VEKUZAVRI", shop: true, special: true,
    colors: dinoColors([118, 204, 96], [26, 48, 22], [66, 148, 56]),
    shirt: clothes([246, 246, 250], "labcoat", [255, 255, 255]),
    hair: "mohawk", hairColor: [24, 22, 30],
    face: {}, prop: null,
    card: [[255, 172, 150], [234, 88, 78]] },
];

// Fruit sets: which fruits fall from the sky.
const FRUIT_SETS = {
  classic: { id: "classic", name: "CLASSIC FRUITS", fruits: ["apple", "banana", "grapes"], card: [[255, 206, 130], [232, 96, 64]] },
  summer: { id: "summer", name: "SUMMER FRUITS", fruits: ["peach", "strawberry", "watermelon"], card: [[176, 242, 130], [40, 168, 92]] },
};

// What the SHOP sells (in this order).
const SHOP_ITEMS = [
  { kind: "skin", id: "lizo", price: 40 },
  { kind: "skin", id: "vekuz", price: 20 },
  { kind: "fruits", id: "summer", price: 55 },
];

/** Name, card colours... for a skin or a fruit set. */
function itemInfo(kind, id) {
  if (kind === "skin") {
    const sk = SKIN_BY_ID[id];
    return { kind, id, name: sk.name, card: sk.card, special: !!sk.special };
  }
  const fs = FRUIT_SETS[id];
  return { kind, id, name: fs.name, card: fs.card, special: false };
}

// =============================================================================
//  MISSIONS   (3 at a time; claim one and the next one from the list appears)
// =============================================================================
// stat = what is counted.  max = the best value in one game counts (instead of adding up).
// fixed = the goal stays the same when the list starts over (otherwise it gets 50 % bigger each time).
const MISSION_POOL = [
  { stat: "fruit", goal: 30, reward: 5, text: n => `Catch ${n} fruits` },
  { stat: "coin", goal: 5, reward: 5, text: n => `Collect ${n} coins` },
  { stat: "level", goal: 2, reward: 8, max: true, fixed: true, text: n => `Reach level ${n}` },
  { stat: "combo", goal: 6, reward: 6, max: true, text: n => `Make a ${n}-fruit combo` },
  { stat: "golden", goal: 2, reward: 8, text: n => `Catch ${n} golden apples` },
  { stat: "close", goal: 4, reward: 8, text: n => `Dodge ${n} bombs by a hair` },
  { stat: "points", goal: 1500, reward: 10, max: true, text: n => `Score ${n} points in one game` },
  { stat: "power", goal: 3, reward: 6, text: n => `Grab ${n} power-ups` },
  { stat: "level", goal: 3, reward: 15, max: true, fixed: true, text: n => `Reach level ${n}` },
  { stat: "fruit", goal: 150, reward: 12, text: n => `Catch ${n} fruits` },
];

function ensureMissions(save) {
  if (!save.missions) save.missions = { slots: [0, 1, 2].map(i => ({ i, r: 0, p: 0 })), next: 3 };
}
function missionGoal(slot) {
  const def = MISSION_POOL[slot.i];
  if (def.fixed) return def.goal;
  const g = def.goal * (1 + 0.5 * slot.r);
  return def.goal >= 100 ? Math.round(g / 100) * 100 : Math.round(g);
}
function missionReward(slot) { return MISSION_POOL[slot.i].reward + 3 * slot.r; }
function missionText(slot) { return MISSION_POOL[slot.i].text(missionGoal(slot)); }
function missionDone(slot) { return slot.p >= missionGoal(slot); }

// ---- saved progress: coins, things you bought, the fruit set you use ----
const SAVE_KEY = "theDinoSaveAI";          // its own save, separate from the normal game
function loadSave() {
  const d = { coins: 0, owned: [], fruits: "classic", volHome: 1, volGame: 1, best: 0, tutorial: false, missions: null };
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (typeof v.coins === "number" && v.coins >= 0) d.coins = Math.floor(v.coins);
      if (Array.isArray(v.owned)) d.owned = v.owned.filter(x => typeof x === "string");
      if (FRUIT_SETS[v.fruits]) d.fruits = v.fruits;
      for (const k of ["volHome", "volGame"]) {
        if (typeof v[k] === "number" && v[k] >= 0 && v[k] <= 1) d[k] = v[k];
      }
      if (typeof v.best === "number" && v.best >= 0) d.best = Math.floor(v.best);
      if (v.tutorial === true) d.tutorial = true;
      const m = v.missions;
      if (m && Number.isInteger(m.next) && Array.isArray(m.slots) && m.slots.length === 3 &&
          m.slots.every(sl => sl && Number.isInteger(sl.i) && sl.i >= 0 && sl.i < MISSION_POOL.length &&
                              Number.isInteger(sl.r) && sl.r >= 0 && typeof sl.p === "number")) d.missions = m;
    }
  } catch (e) { /* storage blocked: start fresh */ }
  ensureMissions(d);
  return d;
}
function writeSave(d) {
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
}
const SKIN_BY_ID = {};
for (const s of SKINS) SKIN_BY_ID[s.id] = s;

// The chosen skin is remembered in the browser, so it is still equipped next time.
const SKIN_KEY = "theDinoSkinAI";
function loadSkin() {
  try {
    const v = window.localStorage.getItem(SKIN_KEY);
    if (v && SKIN_BY_ID[v]) return v;
  } catch (e) { /* storage blocked: use the default */ }
  return "dino";
}
function saveSkin(id) {
  try { window.localStorage.setItem(SKIN_KEY, id); } catch (e) { /* ignore */ }
}

/** Draws several shapes as ONE piece: all the outlines first, then all the fills. */
function blob(pen, shapes, color, outline, ow = 2.2) {
  const ctx = pen.ctx;
  ctx.strokeStyle = paint(outline);
  ctx.lineWidth = ow * 2;
  ctx.lineJoin = "round";
  for (const pts of shapes) {
    pathPoly(ctx, pts);
    ctx.stroke();
  }
  for (const pts of shapes) fillPoly(ctx, color, pts);
}

// Hair styles, drawn on top of the head.  (x, y) are inside the dinosaur picture.
const HAIR_CAP = [[135, 36], [134, 22], [140, 10], [151, 3], [166, 0], [180, 3], [188, 10], [191, 18], [182, 15],
                  [174, 17], [166, 13], [158, 17], [150, 15], [144, 22], [142, 36]];
const HAIR = {
  messy: {
    shapes: [HAIR_CAP, [[143, 8], [134, -6], [154, 2]], [[155, 3], [152, -11], [168, 0]], [[167, 1], [178, -9], [181, 5]],
             [[179, 6], [195, 1], [190, 13]], [[136, 18], [126, 13], [137, 28]], [[158, 14], [162, 23], [168, 13]]],
    shine: [[[148, 8], [160, 3]], [[168, 5], [180, 8]]],
  },
  spiky: {
    shapes: [HAIR_CAP, [[139, 13], [128, -2], [148, 5]], [[146, 6], [143, -14], [160, 1]], [[158, 2], [163, -17], [172, 1]],
             [[170, 2], [184, -12], [185, 7]], [[181, 8], [199, 2], [191, 15]], [[136, 22], [124, 16], [137, 31]]],
    shine: [[[150, 7], [158, 2]], [[166, 4], [176, 6]]],
  },
  wild: {
    shapes: [HAIR_CAP, [[139, 13], [125, 1], [148, 5]], [[145, 6], [139, -14], [158, 0]], [[155, 1], [158, -18], [169, 0]],
             [[166, 1], [178, -16], [181, 4]], [[178, 5], [196, -4], [190, 12]], [[135, 24], [121, 20], [136, 33]],
             [[186, 11], [199, 9], [191, 18]]],
    shine: [[[148, 7], [156, 3]], [[164, 4], [174, 5]]],
  },
  emo: {
    shapes: [HAIR_CAP,
             [[141, 8], [134, 16], [129, 32], [127, 50], [134, 58], [139, 44], [143, 28]],
             [[146, 13], [162, 6], [180, 7], [190, 14], [185, 20], [178, 22], [172, 33], [166, 23], [158, 30], [152, 21]]],
    shine: [[[148, 9], [160, 5]], [[132, 30], [130, 46]]],
  },
  ginger: {
    shapes: [HAIR_CAP, [[147, 9], [162, -5], [182, -4], [194, 6], [192, 13], [182, 9], [170, 10], [158, 15]]],
    shine: [[[160, 1], [178, 0]], [[150, 10], [158, 6]]],
  },
  bow: {
    shapes: [[[150, 12], [133, -1], [131, 19]], [[150, 12], [167, -3], [169, 17]], ellipsePoints(150, 12, 5.5, 5.5, 0, 14)],
    shine: [[[137, 4], [143, 8]], [[160, 2], [164, 6]]],
  },
  mohawk: {
    shapes: [[[138, 24], [145, 12], [160, 7], [177, 8], [187, 14], [180, 17], [162, 13], [146, 18]],
             [[140, 19], [131, 2], [148, 11]], [[146, 13], [144, -12], [159, 7]], [[155, 9], [162, -19], [170, 7]],
             [[165, 9], [180, -13], [180, 11]], [[175, 12], [194, 0], [186, 16]]],
    shine: [[[148, 6], [150, -4]], [[160, 2], [162, -8]]],
  },
};

function drawHair(pen, sk, hb) {
  const h = HAIR[sk.hair];
  if (!h) return;
  const mv = pts => pts.map(([x, y]) => [x, y + hb]);
  blob(pen, h.shapes.map(mv), sk.hairColor, sk.colors.outline);
  for (const line of h.shine) strokePolyline(pen.ctx, lerpColor(sk.hairColor, [255, 255, 255], 0.32), mv(line), 2);
}

/** Collar, pockets, zips, buttons... on the body. */
function drawShirtDetails(pen, sk, bob) {
  const s = sk.shirt, o = sk.colors.outline;
  const y = v => v + bob;
  if (s.style === "hoodie") {
    pen.polyOutline(s.dark, [[94, y(108)], [128, y(106)], [133, y(125)], [90, y(127)]], o, 1.2);   // front pocket
    for (const x of [130, 138]) {                                                                 // hood strings
      pen.line([250, 250, 250], [x, y(74)], [x - 2, y(95)], 2.2);
      pen.circle([250, 250, 250], x - 2, y(96), 2.4);
    }
  } else if (s.style === "jacket") {
    pen.line([210, 214, 230], [138, y(70)], [132, y(130)], 2.4);                                    // zip
    pen.polyOutline([230, 232, 244], [[134, y(80)], [140, y(80)], [139, y(88)], [135, y(88)]], o, 0.8);
    strokePolyline(pen.ctx, [255, 255, 255], [[52, y(104)], [74, y(114)], [100, y(118)], [124, y(116)]], 3.2);   // stripe
  } else if (s.style === "suit") {
    pen.polyOutline([70, 76, 98], [[112, y(80)], [140, y(80)], [140, y(98)], [112, y(98)]], o, 1.2); // chest panel
    pen.circle([255, 80, 80], 118, y(86), 2.6);
    pen.circle([90, 230, 120], 126, y(86), 2.6);
    pen.circle([255, 214, 60], 134, y(86), 2.6);
    pen.line([140, 220, 255], [116, y(93)], [136, y(93)], 2);
    strokePolyline(pen.ctx, [226, 184, 60], [[54, y(114)], [84, y(122)], [118, y(122)], [146, y(112)]], 4);  // belt
  } else if (s.style === "coat") {
    pen.line(s.dark, [124, y(68)], [134, y(92)], 2.6);                                              // lapels
    pen.line(s.dark, [144, y(76)], [134, y(92)], 2.6);
    for (const [bx, by] of [[138, 100], [136, 111], [132, 122]]) {                                 // buttons
      pen.circle([16, 18, 22], bx, y(by), 3);
      pen.circle([110, 120, 130], bx - 0.8, y(by) - 0.8, 1);
    }
  } else if (s.style === "tee") {
    pen.polyOutline([255, 214, 60], starPoints(110, y(98), 9, 4), o, 1);                            // star logo
  } else if (s.style === "choco") {
    const gold = [244, 200, 60];
    for (const band of [[[52, y(96)], [84, y(86)], [118, y(80)], [142, y(80)]],
                        [[50, y(114)], [90, y(108)], [128, y(102)], [148, y(96)]]]) {
      strokePolyline(pen.ctx, o, band, 8);
      strokePolyline(pen.ctx, gold, band, 5);
    }
    pen.polyOutline(gold, [[124, y(88)], [138, y(86)], [139, y(100)], [125, y(102)]], o, 1.4);       // buckle
    pen.poly(s.dark, [[128, y(91)], [135, y(90)], [135, y(97)], [128, y(98)]]);
  } else if (s.style === "labcoat") {
    pen.polyOutline([255, 255, 255], [[120, y(64)], [140, y(76)], [126, y(86)]], o, 1.4);           // collar flaps
    pen.polyOutline([255, 255, 255], [[134, y(72)], [152, y(70)], [144, y(88)]], o, 1.4);
    for (const [bx, by] of [[140, 100], [138, 112], [134, 124]]) {
      pen.circle([170, 176, 190], bx, y(by), 2.6);
    }
    pen.line([214, 218, 228], [96, y(66)], [112, y(128)], 2);                                       // fold
  }
}

function drawClaws(pen, c, bob) {
  pen.poly(c.claw, [[148, 101 + bob], [158, 103 + bob], [149, 106 + bob]]);
  pen.poly(c.claw, [[148, 105 + bob], [157, 109 + bob], [148, 109 + bob]]);
}

/** The thing each skin holds.  front = false: drawn behind the arm, front = true: in the hand. */
function drawProp(pen, sk, bob, GY, front) {
  const c = sk.colors, o = c.outline, b = bob, p = sk.prop;
  if (!front && p === "guitar") {
    const black = [30, 30, 40], white = [246, 246, 252];
    const prongs = [[[154, 122 + b], [118, 126 + b]], [[154, 125 + b], [124, 150 + b]]];       // flying-V body
    for (const pr of prongs) pen.tube(o, pr, [14, 9], 4);
    for (const pr of prongs) pen.tube(black, pr, [14, 9]);
    pen.tube(white, [[148, 121 + b], [124, 125 + b]], [3.5, 2.5]);
    pen.tube(white, [[148, 127 + b], [129, 145 + b]], [3.5, 2.5]);
    pen.line(o, [150, 122 + b], [190, 86 + b], 8);                                                  // neck
    pen.line([128, 84, 48], [150, 122 + b], [190, 86 + b], 4.6);
    pen.polyOutline(black, [[186, 84 + b], [196, 74 + b], [199, 79 + b], [192, 90 + b]], o, 1.2);   // head
    pen.line([230, 230, 240], [150, 122 + b], [189, 87 + b], 0.8);
  } else if (!front && p === "mic") {
    const x = 157;
    const metal = [196, 202, 216];
    for (const dx of [-14, 14]) {                                                                   // stand legs
      pen.line(o, [x, GY - 6], [x + dx, GY + 4], 5);
      pen.line(metal, [x, GY - 6], [x + dx, GY + 4], 2.8);
    }
    pen.line(o, [x, GY - 2], [x, 76 + b], 6);
    pen.line(metal, [x, GY - 2], [x, 76 + b], 3.2);
    pen.line(o, [x, 78 + b], [176, 70 + b], 5);
    pen.line(metal, [x, 78 + b], [176, 70 + b], 2.8);
    pen.ellipse(o, 181, 69 + b, 8, 7);                                                              // microphone
    pen.ellipse([62, 64, 78], 181, 69 + b, 6.4, 5.4);
    pen.line([150, 154, 170], [176, 67 + b], [186, 67 + b], 1);
    pen.line([150, 154, 170], [176, 71 + b], [186, 71 + b], 1);
  } else if (front && p === "pancakes") {
    const px = 168, py = 100 + b;
    pen.ellipse(o, px, py + 2, 21, 6.6);                                                            // plate
    pen.ellipse([248, 248, 255], px, py + 1.5, 19.5, 5.2);
    for (let k = 0; k < 3; k++) {                                                                   // 3 pancakes
      const yy = py - 3 - k * 5;
      pen.ellipse(o, px, yy, 16, 5.8);
      pen.ellipse([212, 144, 60], px, yy, 14.6, 4.6);
      pen.ellipse([240, 186, 100], px, yy - 1.3, 13, 3.1);
    }
    pen.ellipse([150, 72, 20], px + 1, py - 14, 10, 2.8);                                           // syrup
    pen.poly([150, 72, 20], [[px - 8, py - 14], [px - 5, py - 14], [px - 6.5, py - 6]]);
    pen.poly([150, 72, 20], [[px + 7, py - 14], [px + 10, py - 14], [px + 8.5, py - 9]]);
    pen.polyOutline([255, 236, 120], [[px - 4, py - 20], [px + 4, py - 20], [px + 5, py - 15], [px - 3, py - 15]], o, 1);
  } else if (front && p === "drumsticks") {
    for (const [x2, y2] of [[188, 78], [194, 94]]) {
      pen.line(o, [142, 111 + b], [x2, y2 + b], 5.6);
      pen.line([226, 186, 128], [142, 111 + b], [x2, y2 + b], 3.4);
      pen.circle(o, x2, y2 + b, 3.8);
      pen.circle([244, 210, 156], x2, y2 + b, 2.5);
    }
  } else if (front && p === "flower") {
    const fx = 161, fy = 97 + b;
    pen.line(o, [156, 104 + b], [158, 134 + b], 5);                                                 // stem
    pen.line([86, 178, 66], [156, 104 + b], [158, 134 + b], 2.6);
    pen.polyOutline([96, 196, 70], [[157, 122 + b], [168, 116 + b], [164, 126 + b]], o, 1);         // leaf
    const petals = [];
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 - PI / 2;
      petals.push(ellipsePoints(fx + Math.cos(a) * 6.5, fy + Math.sin(a) * 6.5, 5.6, 5.6, 0, 12));
    }
    blob(pen, petals, [255, 142, 186], o, 1.3);
    pen.circle(o, fx, fy, 4.6);
    pen.circle([255, 214, 70], fx, fy, 3.4);
  } else if (front && p === "gamepad") {
    const gx = 163, gy = 108 + b;
    blob(pen, [ellipsePoints(gx, gy, 17, 8.5), ellipsePoints(gx - 10, gy + 5, 6.5, 6.5), ellipsePoints(gx + 10, gy + 5, 6.5, 6.5)],
         [172, 178, 196], o, 1.6);
    pen.poly([40, 42, 52], [[gx - 14, gy - 1.5], [gx - 6, gy - 1.5], [gx - 6, gy + 1.5], [gx - 14, gy + 1.5]]);
    pen.poly([40, 42, 52], [[gx - 11.5, gy - 4], [gx - 8.5, gy - 4], [gx - 8.5, gy + 4], [gx - 11.5, gy + 4]]);
    pen.circle([232, 60, 60], gx + 9, gy - 3, 1.9);
    pen.circle([60, 120, 232], gx + 12, gy, 1.9);
    pen.circle([60, 196, 90], gx + 9, gy + 3, 1.9);
    pen.circle([244, 200, 40], gx + 6, gy, 1.9);
  }
  if (front) drawClaws(pen, c, bob);
}

/** Beards, freckles, sleepy eyes... */
function drawFaceExtras(pen, sk, hb, hinge, ang, dead, blink) {
  const c = sk.colors, f = sk.face, ctx = pen.ctx;
  const ex = 164, ey = 27 + hb;
  const rot = pts => pts.map(p => rotatePoint([p[0], p[1] + hb], hinge, ang));
  if (f.sleepy && !dead && !blink) {                    // half-closed eyes
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 8.7, 9.3, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = paint(c.base);
    ctx.fillRect(ex - 10, ey - 12, 20, 11.5);
    ctx.restore();
    pen.line(c.outline, [ex - 8.5, ey - 0.5], [ex + 8.5, ey - 0.5], 2.4);
  }
  if (f.lashes && !dead) {
    for (const [a, b2] of [[[168, 19], [172, 14]], [[164, 18], [165, 13]], [[171, 22], [176, 18]]]) {
      pen.line(c.outline, [a[0], a[1] + hb], [b2[0], b2[1] + hb], 2);
    }
  }
  if (f.blush) pen.ellipse([255, 110, 150, 150], 175, 41 + hb, 7, 4);
  if (f.freckles) {
    for (const [x, y] of [[154, 37], [158, 41], [163, 38], [168, 41], [172, 37], [176, 41]]) pen.circle([200, 128, 104], x, y + hb, 1.4);
  }
  if (f.stubble) {
    const dot = lerpColor(c.base, [0, 0, 0], 0.45);
    for (const p of rot([[158, 59], [164, 61], [170, 60], [176, 59], [182, 58], [161, 63], [168, 63], [175, 62]])) pen.circle(dot, p[0], p[1], 0.95);
    for (const [x, y] of [[170, 47], [176, 46], [182, 45], [173, 50], [179, 49]]) pen.circle(dot, x, y + hb, 0.95);
  }
  if (f.beard) {
    blob(pen, [rot([[147, 57], [160, 61], [176, 60], [187, 57], [191, 62], [185, 72], [171, 78], [156, 76], [146, 68]]),
               [[140, 34 + hb], [147, 34 + hb], [151, 55 + hb], [143, 57 + hb]]], sk.hairColor, c.outline, 1.4);
    const shine = lerpColor(sk.hairColor, [255, 255, 255], 0.28);
    for (const [a, b2] of [[[160, 66], [164, 72]], [[170, 66], [172, 73]], [[180, 64], [180, 70]]]) {
      const [p1, p2] = rot([a, b2]);
      pen.line(shine, p1, p2, 1.4);
    }
  }
  if (f.mustache) {
    blob(pen, [[[168, 50 + hb], [178, 45 + hb], [188, 45 + hb], [195, 49 + hb], [188, 52 + hb], [180, 50 + hb], [171, 54 + hb]]],
         sk.hairColor, c.outline, 1.2);
  }
  if (f.goatee) blob(pen, [rot([[174, 61], [184, 60], [183, 70], [178, 73]])], sk.hairColor, c.outline, 1.2);
}

const dinoCache = new Map();

/** Draws the dinosaur facing right, wearing a skin.  Remembers every pose it has drawn, so it is fast. */
function renderDino(t, run = false, phase = 0, blink = false, mouth = 0, dead = false, dangle = false, skinId = "dino") {
  const sk = SKIN_BY_ID[skinId] || SKIN_BY_ID.dino;
  let frame = Math.floor(t * 24) % 120;        // the idle animation loops every 5 seconds
  let step = 0;
  if (run) {
    step = Math.floor(mod(phase, TAU) / TAU * 24) % 24;
    frame = 0;
  }
  if (sk.face.grin && !dead) mouth = Math.max(mouth, 0.3);      // always smiling
  const mouthQ = Math.floor(clamp(mouth, 0, 1) * 8);
  const key = [sk.id, frame, step, run ? 1 : 0, blink ? 1 : 0, mouthQ, dead ? 1 : 0, dangle ? 1 : 0].join(",");
  const cached = dinoCache.get(key);
  if (cached) return cached;
  if (dinoCache.size > 700) dinoCache.clear();

  const c = sk.colors;
  const sh = sk.shirt;
  const ph = step / 24 * TAU;
  const tl = frame / 120 * TAU;
  mouth = mouthQ / 8;
  const pen = new Pen(DINO_W, DINO_H);
  pen.ctx.translate(0, DINO_PAD);          // leave room above the head for hair
  const GY = DINO_FOOT - DINO_PAD;
  const ow = 2.2;
  const breathe = Math.sin(2 * tl);
  let bob = run ? -Math.abs(Math.sin(ph)) * 3.5 : breathe * 1.2;
  let sway = run ? Math.sin(ph + 1) * 6 : Math.sin(tl) * 3.5;
  if (dead || dangle) {
    bob = breathe * 0.8;
    sway = Math.sin(4 * tl) * 4;
  }

  const shift = (pts, dy) => pts.map(p => [p[0], p[1] + dy]);

  const foot = baseX => {
    if (dead || dangle) {
      const a = 4 * tl + baseX * 0.07;
      return [baseX + 5 * Math.sin(a), GY - 34 + 5 * Math.cos(a)];
    }
    if (run) {
      const p = ph + (baseX < 90 ? 0 : PI);
      return [baseX + 20 * Math.sin(p), GY - 14 - Math.max(0, Math.cos(p)) * 17];
    }
    return [baseX, GY - 14];
  };

  const leg = (hip, ankle, fill, widthHip) => {
    const [hx, hy] = hip, [ax, ay] = ankle;
    const dx = ax - hx, dy = ay - hy;
    const d = Math.hypot(dx, dy) || 1;
    const knee = [(hx + ax) / 2 + dy / d * 14, (hy + ay) / 2 - dx / d * 14];
    const pts = [hip, knee, ankle];
    const widths = [widthHip, 18, 11];
    const toe = [[ax - 7, ay - 4], [ax + 5, ay - 8], [ax + 18, ay - 3], [ax + 31, ay + 5], [ax + 35, ay + 11],
                 [ax + 31, ay + 14], [ax - 7, ay + 14]];
    pen.tube(c.outline, pts, widths, 2 * ow);
    pen.polyOutline(fill, toe, c.outline, ow);
    pen.tube(fill, pts, widths);
    pen.line(c.outline, [ax + 15, ay + 14], [ax + 21, ay + 5], 1.2);
    pen.line(c.outline, [ax + 24, ay + 14], [ax + 29, ay + 8], 1.2);
    pen.poly(c.claw, [[ax + 33, ay + 8], [ax + 42, ay + 12], [ax + 33, ay + 14]]);
    pen.poly(c.claw, [[ax + 22, ay + 11], [ax + 28, ay + 15], [ax + 21, ay + 15]]);
  };

  // ---- back spikes (behind everything) ----
  const spikes = [[24, 97, -35, 9], [38, 89, -30, 11], [54, 80, -25, 13], [70, 70, -18, 14], [86, 63, -10, 15],
                  [102, 60, -4, 15], [118, 60, 4, 14], [130, 54, 12, 13], [140, 42, 20, 12]];
  for (const [sx, sy, ang, size] of spikes) {
    const a = ang * PI / 180;
    const dx = Math.sin(a), dy = -Math.cos(a);
    const tx = Math.cos(a), ty = Math.sin(a);
    const bx = sx - dx * 3, by = sy - dy * 3 + bob;
    const pts = [[bx - tx * size * 0.5, by - ty * size * 0.5], [bx + dx * size * 1.4, by + dy * size * 1.4],
                 [bx + tx * size * 0.5, by + ty * size * 0.5]];
    pen.polyOutline(c.spike, pts, c.outline, 1.8);
  }

  // ---- far hind leg (darker, behind the body) ----
  leg([96, 110 + bob], foot(106), c.far, 22);

  // ---- body outline (tail + neck + body share one outline) ----
  const tail = [[74, 86 + bob], [52, 95 + bob], [30, 102 + bob + sway * 0.5], [8, 106 + bob + sway]];
  const tailW = [46, 30, 16, 5];
  const neck = [[112, 84 + bob], [130, 66 + bob], [146, 48 + bob]];
  const neckW = [40, 32, 28];
  const ry = 36 + breathe * 0.8;
  pen.tube(c.outline, tail, tailW, 2 * ow);
  pen.tube(c.outline, neck, neckW, 2 * ow);
  pen.ellipse(c.outline, 98, 96 + bob, 52 + ow, ry + ow);

  // ---- tail and neck fill ----
  pen.tube(c.dark, tail, tailW);
  pen.tube(c.base, shift(tail, -2.5), tailW.map(w => Math.max(w - 5, 0.5)));
  pen.tube(c.light, shift(tail, -8), tailW.map(w => Math.max(w * 0.22, 2)));
  pen.tube(c.dark, neck, neckW);
  pen.tube(c.base, shift(neck, -2.5), neckW.map(w => w - 5));
  pen.tube(c.light, neck.map(([x, y]) => [x - 3, y - 4]), neckW.map(w => w * 0.22));

  // ---- body ----
  if (!sh) {
    pen.ellipse(c.dark, 98, 96 + bob, 52, ry);
    pen.shadedEllipse(98, 93 + bob, 50, ry - 3, c.base, c.light, -0.25, -0.75, 14);
    // belly
    pen.shadedEllipse(104, 112 + bob, 38, 17, c.bellyDark, c.belly, 0, -0.6, 8);
    for (let i = 0; i < 5; i++) {
      const x = 80 + i * 12;
      const e = 17 * Math.sqrt(Math.max(1 - Math.pow((x - 104) / 38, 2), 0)) - 3;
      pen.line(c.bellyDark, [x, 112 + bob - e], [x + 2, 112 + bob + e], 1.2);
    }
  } else {
    // clothes: the body is the shirt, hoodie, jacket...
    pen.ellipse(sh.dark, 98, 96 + bob, 52, ry);
    pen.shadedEllipse(98, 93 + bob, 50, ry - 3, sh.base, sh.light, -0.25, -0.75, 14);
    const collar = [[118, 60 + bob], [129, 69 + bob], [141, 79 + bob]];
    pen.tube(c.outline, collar, [10, 11, 10], 3);
    pen.tube(sh.collar, collar, [10, 11, 10]);
    drawShirtDetails(pen, sk, bob);
  }
  // scale spots
  const spots = sh ? [[44, 92], [30, 100]] : [[62, 84], [78, 74], [94, 70], [110, 72], [124, 76], [44, 92], [30, 100]];
  for (const [sx, sy] of spots) {
    pen.circle(c.dark, sx, sy + bob, 3.6);
    pen.circle(c.base, sx - 0.5, sy + bob - 0.6, 2.0);
  }

  // ---- near hind leg ----
  leg([84, 116 + bob], foot(78), c.base, 20);
  pen.polyOutline(c.base, ellipsePoints(87, 113 + bob, 19, 30, -24), c.outline, ow);
  pen.poly(lerpColor(c.base, c.light, 0.45), ellipsePoints(83, 106 + bob, 11, 19, -24));
  pen.poly(lerpColor(c.base, c.light, 0.8), ellipsePoints(80, 100 + bob, 5, 9, -24));

  // ---- little arm ----
  const arm = [[128, 98 + bob], [140, 108 + bob], [150, 106 + bob]];
  const armW = [13, 10, 8];
  if (sk.prop) drawProp(pen, sk, bob, GY, false);         // things held behind the arm (guitar, mic stand)
  pen.tube(c.outline, arm, armW, 2 * ow);
  pen.tube(c.base, arm, armW);
  if (sh) {                                                 // sleeve
    pen.tube(sh.base, [arm[0], [134, 103 + bob], arm[1]], [13, 12, 10]);
    pen.line(sh.dark, [137, 112 + bob], [143, 104 + bob], 2.4);
    if (sh.style === "jacket") pen.line([255, 255, 255], [127, 93 + bob], [140, 103 + bob], 2.2);
  }
  drawClaws(pen, c, bob);
  if (sk.prop) drawProp(pen, sk, bob, GY, true);          // things held in the hand

  // ---- head ----
  const hb = bob;
  const skull = shift([[138, 30], [146, 16], [162, 10], [180, 14], [194, 26], [198, 36], [196, 44], [182, 50],
                       [160, 54], [142, 54], [134, 44]], hb);
  pen.polyOutline(c.base, skull, c.outline, ow);
  pen.poly(c.dark, shift([[142, 48], [160, 50], [182, 46], [194, 40], [196, 44], [182, 50], [160, 54], [142, 54]], hb));
  pen.poly(c.light, shift([[146, 20], [162, 14], [180, 17], [191, 26], [176, 24], [160, 22]], hb));

  const hinge = [148, 53 + hb];
  const jaw = shift([[148, 52], [184, 50], [191, 55], [185, 61], [160, 65], [146, 60]], hb);
  const ang = (mouth * 32 + (dead ? 8 : 0)) * PI / 180;
  const jawR = jaw.map(p => rotatePoint(p, hinge, ang));
  if (mouth > 0.05 || dead) {
    pen.poly(c.mouth, [[150, 54 + hb], [190, 54 + hb], jawR[2], jawR[5]]);
    const tongueC = rotatePoint([166, 60 + hb], hinge, ang);
    pen.ellipse(c.tongue, tongueC[0], tongueC[1], 12, 4);
  }
  pen.polyOutline(c.base, jawR, c.outline, ow * 0.9);
  pen.poly(c.bellyDark, [jawR[3], jawR[4], jawR[5], rotatePoint([150, 56 + hb], hinge, ang), rotatePoint([184, 57 + hb], hinge, ang)]);
  for (const tx of [160, 169, 178, 187]) {
    pen.polyOutline([250, 250, 245], [[tx - 3, 53 + hb], [tx + 3, 53 + hb], [tx, 59 + hb]], c.outline, 0.8);
  }
  for (const tx of [164, 174, 183]) {
    const top = jaw[0][1] + (jaw[1][1] - jaw[0][1]) * (tx - 148) / 36;
    const tri = [[tx - 2.5, top + 1], [tx + 2.5, top + 1], [tx, top - 4.5]];
    pen.poly([250, 250, 245], tri.map(p => rotatePoint(p, hinge, ang)));
  }

  // nostril, brow, eye
  pen.ellipse(c.outline, 188, 27 + hb, 2.8, 2.0);
  const ex = 164, ey = 27 + hb;
  if (dead) {
    pen.ellipse([250, 250, 250], ex, ey, 8, 8.5);
    pen.line(c.outline, [ex - 5, ey - 5], [ex + 5, ey + 5], 2.6);
    pen.line(c.outline, [ex - 5, ey + 5], [ex + 5, ey - 5], 2.6);
  } else if (blink) {
    pen.ellipse(c.base, ex, ey, 8.4, 9);
    pen.line(c.outline, [ex - 6, ey + 1], [ex + 6, ey + 1], 2.4);
  } else {
    pen.ellipse(c.outline, ex, ey, 8.6, 9.2);
    pen.ellipse([252, 252, 252], ex, ey, 7.4, 8.1);
    pen.ellipse([10, 20, 62], ex + 1.8, ey + 0.8, 4.4, 5.2);
    pen.circle([255, 255, 255], ex + 0.6, ey - 1.6, 1.8);
    pen.circle([255, 255, 255], ex + 3.2, ey + 2.6, 0.9);
  }
  drawFaceExtras(pen, sk, hb, hinge, ang, dead, blink);
  const browDy = dead ? 3 : 0;
  pen.line(c.outline, [152, 17 + hb + browDy], [174, 20 + hb - browDy], 2.6);
  drawHair(pen, sk, hb);

  const img = pen.finish();
  dinoCache.set(key, img);
  return img;
}


// =============================================================================
//  FRUIT, BOMB, SHIELD AND BUBBLE PICTURES
// =============================================================================
function makeApple() {
  const pen = new Pen(86, 92);
  const out = [110, 10, 25];
  pen.ellipse(out, 43, 56, 36, 33.5);
  pen.shadedEllipse(43, 56, 34, 31.5, [168, 18, 34], [255, 112, 100], -0.35, -0.5, 20);
  pen.circle(out, 43, 26, 9.5);
  pen.eraseCircle(43, 25, 6.2);
  pen.tube([60, 36, 12], [[43, 29], [45, 18], [50, 10]], [6, 5, 5], 3);
  pen.tube([124, 78, 34], [[43, 29], [45, 18], [50, 10]], [6, 5, 5]);
  const leaf = [[50, 14], [62, 5], [78, 8], [82, 14], [68, 19]];
  pen.polyOutline([86, 196, 62], leaf, [18, 86, 30], 1.6);
  pen.line([150, 232, 110], [54, 13], [76, 11], 1.2);
  pen.ellipse([255, 196, 190], 27, 44, 6.5, 11);
  pen.ellipse([255, 238, 232], 26, 41, 3.2, 6);
  pen.circle([255, 255, 255], 60, 70, 2.4);
  return pen.finish();
}

function makeBanana() {
  const pen = new Pen(114, 86);
  const out = [118, 78, 10];
  const layers = [[-8, 9, [200, 146, 16], [236, 196, 30], [252, 232, 120]],
                  [0, 0, [214, 160, 18], [252, 214, 42], [255, 244, 156]]];
  for (const [dx, dy, dark, base, light] of layers) {
    const pts = [[20 + dx, 22 + dy], [38 + dx, 50 + dy], [68 + dx, 60 + dy], [100 + dx, 38 + dy]];
    const widths = [10, 29, 29, 12];
    pen.tube(out, pts, widths, 6);
    pen.tube(dark, pts, widths);
    pen.tube(base, pts.map(([x, y]) => [x, y - 2.5]), widths.map(w => w - 6));
    pen.tube(light, pts.slice(1, 3).map(([x, y]) => [x - 1, y - 7]), [7, 7]);
    pen.circle([96, 60, 24], pts[0][0] - 1, pts[0][1] - 1, 5);
    pen.circle([70, 44, 20], pts[3][0] + 1, pts[3][1] - 1, 3.6);
  }
  return pen.finish();
}

function makeGrapes() {
  const pen = new Pen(90, 108);
  const out = [56, 18, 96];
  pen.tube([60, 36, 12], [[45, 34], [45, 20], [40, 9]], [6, 5, 5], 3);
  pen.tube([124, 78, 34], [[45, 34], [45, 20], [40, 9]], [6, 5, 5]);
  const leaf = [[46, 18], [58, 6], [76, 8], [80, 16], [64, 22]];
  pen.polyOutline([86, 196, 62], leaf, [18, 86, 30], 1.6);
  const rows = [[4, 36], [3, 53], [2, 70], [1, 87]];
  for (const [count, y] of rows) {
    const x0 = 45 - (count - 1) * 11.5;
    for (let i = 0; i < count; i++) {
      const cx = x0 + i * 23, cy = y;
      pen.circle(out, cx, cy, 13.8);
      pen.shadedCircle(cx, cy, 12.4, [82, 26, 134], [192, 126, 240], -0.5, -0.55, 12);
      pen.circle([236, 214, 255], cx - 4.2, cy - 4.6, 2.6);
    }
  }
  return pen.finish();
}

function makePeach() {
  const pen = new Pen(86, 92);
  const o = [120, 40, 20];
  pen.tube([60, 36, 12], [[44, 26], [45, 16], [48, 8]], [5, 4, 4], 3);
  pen.tube([124, 78, 34], [[44, 26], [45, 16], [48, 8]], [5, 4, 4]);
  pen.ellipse(o, 43, 55, 36, 34);
  pen.shadedEllipse(43, 55, 34, 32, [238, 108, 70], [255, 216, 146], 0.45, -0.5, 18);
  pen.ctx.save();
  pen.ctx.beginPath();
  pen.ctx.ellipse(43, 55, 34, 32, 0, 0, TAU);
  pen.ctx.clip();
  pen.ellipse([236, 92, 82, 110], 26, 66, 22, 21);                                     // rosy side
  pen.ctx.restore();
  strokePolyline(pen.ctx, [204, 92, 58], catmull([[46, 23], [40, 44], [40, 66], [44, 87]], 6), 3);   // crease
  pen.polyOutline([86, 196, 62], [[48, 13], [60, 4], [77, 6], [71, 14], [56, 17]], [18, 86, 30], 1.6);
  pen.line([150, 232, 110], [52, 12], [72, 8], 1.2);
  pen.ellipse([255, 246, 226], 58, 38, 6.5, 4);
  pen.circle([255, 255, 255], 64, 45, 2);
  return pen.finish();
}

function berryPts(cx, cy, s, rot) {
  const pts = [];
  for (let k = 0; k < 36; k++) {
    const t = k / 36 * TAU;
    const yy = -Math.cos(t);                 // -1 = top, 1 = bottom
    const u = (yy + 1) / 2;
    const f = 1 - 0.62 * Math.pow(u, 1.6);  // wide at the top, pointy at the bottom
    pts.push(rotatePoint([cx + s * 0.92 * Math.sin(t) * f, cy + s * yy * 1.08], [cx, cy], rot));
  }
  return pts;
}

function makeStrawberry() {
  const pen = new Pen(100, 100);
  const o = [110, 10, 30];
  for (const [cx, cy, rot] of [[37, 58, -0.28], [63, 60, 0.24]]) {
    pen.polyOutline([222, 36, 60], berryPts(cx, cy, 25, rot), o, 2.2);
    pen.poly([248, 74, 92], berryPts(cx - 3, cy - 4, 17, rot));
    const hl = rotatePoint([cx - 9, cy - 8], [cx, cy], rot);
    pen.ellipse([255, 170, 176], hl[0], hl[1], 3.4, 6);
    for (const [dx, dy] of [[-11, -10], [0, -14], [11, -10], [-13, 2], [-2, -2], [9, 2], [-7, 12], [4, 13], [-1, 23]]) {
      const q = rotatePoint([cx + dx, cy + dy], [cx, cy], rot);
      pen.ellipse([120, 20, 30], q[0], q[1] + 0.6, 1.8, 2.6);
      pen.ellipse([255, 226, 110], q[0], q[1], 1.5, 2.3);
    }
    const top = rotatePoint([cx, cy - 25], [cx, cy], rot);
    pen.polyOutline([84, 192, 70], starPoints(top[0], top[1] + 1, 14, 5.5, rot, 5), [20, 80, 30], 1.4);
    const stem = rotatePoint([cx, cy - 39], [cx, cy], rot);
    pen.line([20, 80, 30], top, stem, 4.4);
    pen.line([96, 186, 72], top, stem, 2.2);
  }
  return pen.finish();
}

function makeWatermelon() {
  const pen = new Pen(112, 98);
  const o = [80, 10, 24];
  const tip = [56, 92];
  const outer = [];
  for (let k = 0; k <= 16; k++) {
    const x = 8 + 96 * k / 16;
    outer.push([x, 22 - 9 * Math.sin(PI * k / 16)]);
  }
  outer.push(tip);
  const shrink = (pts, f) => pts.map(p => [lerp(p[0], tip[0], f), lerp(p[1], tip[1], f) + f * 10]);
  pen.polyOutline([52, 150, 64], outer, o, 2.2);                                     // green skin
  pen.poly([150, 222, 108], shrink(outer, 0.07));
  pen.poly([244, 252, 222], shrink(outer, 0.11));
  const flesh = shrink(outer, 0.15);
  pen.ctx.fillStyle = linearGradient(pen.ctx, 0, 20, 0, 92, [[0, [255, 96, 112]], [1, [226, 38, 70]]]);
  pathPoly(pen.ctx, flesh);
  pen.ctx.fill();
  pen.poly([255, 150, 160], [[26, 32], [36, 31], [52, 76], [48, 78]]);              // shine
  for (const [x, y] of [[34, 40], [52, 37], [72, 38], [86, 40], [44, 52], [62, 52], [78, 52], [52, 66], [68, 64], [60, 78]]) {
    pen.ellipse([30, 10, 14], x, y, 2.4, 3.6);
    pen.circle([140, 120, 120], x - 0.7, y - 1.2, 0.8);
  }
  return pen.finish();
}

/** The three fruits of a set, arranged nicely (for the SHOP and SKINS cards). */
function makeFruitSetArt(sprites, fruits) {
  const c = makeCanvas(200, 170);
  const ctx = c.getContext("2d");
  const place = (name, x, y, sc, deg) => {
    const img = sprites[name];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(deg * PI / 180);
    ctx.scale(sc, sc);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  };
  place(fruits[2], 100, 64, 1.12, 0);
  place(fruits[0], 52, 108, 1.0, -12);
  place(fruits[1], 150, 108, 1.0, 12);
  return c;
}

const coinCache = new Map();
/** A shiny gold coin with a dinosaur on it.  r = radius. */
function makeCoin(r) {
  let c = coinCache.get(r);
  if (c) return c;
  const size = Math.ceil(r * 2 + 4), m = size / 2;
  c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  fillCircle(ctx, [150, 70, 0], m, m, r);                                          // dark edge
  ctx.fillStyle = linearGradient(ctx, 0, m - r, 0, m + r, [[0, [255, 224, 84]], [1, [242, 136, 14]]]);
  ctx.beginPath();
  ctx.arc(m, m, r - Math.max(2, r * 0.08), 0, TAU);
  ctx.fill();
  const ir = r * 0.74;                                                              // the sunken middle
  ctx.fillStyle = linearGradient(ctx, 0, m - ir, 0, m + ir, [[0, [250, 168, 24]], [1, [255, 216, 74]]]);
  ctx.beginPath();
  ctx.arc(m, m, ir, 0, TAU);
  ctx.fill();
  strokeCircle(ctx, [212, 110, 6], m, m, ir, Math.max(1.2, r * 0.07));
  strokeCircle(ctx, [255, 240, 160], m, m, ir + r * 0.08, Math.max(1, r * 0.05));
  // the dinosaur, pressed into the coin
  const dino = renderDino(0.001);
  const tint = color => {
    const t = makeCanvas(DINO_W, DINO_H);
    const tc = t.getContext("2d");
    tc.drawImage(dino, 0, 0);
    tc.globalCompositeOperation = "source-in";
    tc.fillStyle = paint(color);
    tc.fillRect(0, 0, DINO_W, DINO_H);
    return t;
  };
  const dw = ir * 1.6, dh = dw * DINO_H / DINO_W;
  const dx = m - dw / 2 + r * 0.02, dy = m - dh * 0.56;
  ctx.save();
  ctx.beginPath();
  ctx.arc(m, m, ir - 1, 0, TAU);
  ctx.clip();
  ctx.drawImage(tint([196, 100, 0]), dx + r * 0.04, dy + r * 0.05, dw, dh);
  ctx.drawImage(tint([255, 232, 130]), dx, dy, dw, dh);
  ctx.restore();
  ctx.save();                                                                        // shine
  ctx.beginPath();
  ctx.arc(m, m, r - 2, 0, TAU);
  ctx.clip();
  fillEllipse(ctx, [255, 255, 255, 100], m - r * 0.38, m - r * 0.48, r * 0.42, r * 0.2);
  ctx.restore();
  coinCache.set(r, c);
  return c;
}

const shopIconCache = new Map();
/** A little shop with a striped roof and a coin sign. */
function makeShopIcon(size) {
  let c = shopIconCache.get(size);
  if (c) return c;
  const pen = new Pen(size, size);
  const s = size, o = [0, 0, 0], lw = Math.max(1.5, s * 0.035);
  const ctx = pen.ctx;
  pen.polyOutline([255, 238, 206], rectPts(0.2 * s, 0.42 * s, 0.8 * s, 0.9 * s), o, lw);          // building
  pen.polyOutline([96, 168, 255], rectPts(0.28 * s, 0.56 * s, 0.48 * s, 0.76 * s), o, lw * 0.8);  // window
  pen.poly([200, 230, 255], rectPts(0.3 * s, 0.58 * s, 0.37 * s, 0.65 * s));
  pen.polyOutline([166, 98, 52], rectPts(0.56 * s, 0.56 * s, 0.72 * s, 0.9 * s), o, lw * 0.8);   // door
  pen.circle([255, 214, 70], 0.68 * s, 0.74 * s, s * 0.018);
  const n = 4, x0 = 0.1 * s, x1 = 0.9 * s, top = 0.29 * s, bot = 0.45 * s, sw = (x1 - x0) / n;
  const stripe = k => {
    const xa = x0 + k * sw, xb = xa + sw;
    ctx.beginPath();
    ctx.moveTo(xa, top);
    ctx.lineTo(xb, top);
    ctx.lineTo(xb, bot);
    ctx.arc((xa + xb) / 2, bot, sw / 2, 0, PI);
    ctx.closePath();
  };
  ctx.strokeStyle = "#000";
  ctx.lineWidth = lw * 2;
  ctx.lineJoin = "round";
  for (let k = 0; k < n; k++) { stripe(k); ctx.stroke(); }
  for (let k = 0; k < n; k++) {
    stripe(k);
    ctx.fillStyle = k % 2 ? "#fff" : paint([240, 58, 70]);
    ctx.fill();
  }
  pen.polyOutline([240, 58, 70], rectPts(0.07 * s, 0.22 * s, 0.93 * s, 0.3 * s), o, lw);         // roof bar
  const coin = makeCoin(Math.max(4, Math.round(s * 0.13)));
  ctx.drawImage(coin, s * 0.5 - coin.width / 2, s * 0.12 - coin.height / 2);
  c = pen.finish();
  shopIconCache.set(size, c);
  return c;
}

const COIN_PILL_W = 176, COIN_PILL_H = 70;
let coinPillPanel = null;
/** The coin counter: coin + how many coins you have. */
function drawCoinPill(ctx, x, y, coins, pop = 9, sc = 1) {
  const w = COIN_PILL_W, h = COIN_PILL_H;
  if (!coinPillPanel) coinPillPanel = makePanel(w, h, 24);
  const b = pop < 0.4 ? Math.sin(pop / 0.4 * PI) : 0;
  ctx.save();
  ctx.translate(x + w * sc / 2, y + h * sc / 2);
  ctx.scale(sc * (1 + 0.07 * b), sc * (1 + 0.07 * b));
  ctx.translate(-w / 2, -h / 2);
  ctx.drawImage(coinPillPanel, 0, 0);
  drawCentered(ctx, makeCoin(24), 40, h / 2, 1 + 0.3 * b);
  const txt = fancyText(String(coins), "title", 42, [255, 246, 160], [255, 168, 28], { outline: [70, 34, 0], outlinePx: 3, shadow: [0, 3], shadowAlpha: 90 });
  const ts = Math.min(1, (w - 86) / txt.width);
  ctx.drawImage(txt, 74, h / 2 - txt.height * ts / 2, txt.width * ts, txt.height * ts);
  ctx.restore();
}

function makeMagnet() {
  const pen = new Pen(86, 86);
  const o = [40, 6, 14];
  const u = [[25, 22], [23, 46], [43, 68], [63, 46], [61, 22]];
  pen.tube(o, u, [20, 20, 20, 20, 20], 5);
  pen.tube([226, 38, 52], u, [20, 20, 20, 20, 20]);
  pen.tube([255, 120, 120], u.map(([x, y]) => [x - 2, y - 3]), [5, 5, 5, 5, 5]);
  for (const x of [15, 51]) {                                      // silver tips
    pen.polyOutline([206, 212, 226], rectPts(x, 8, x + 20, 26), o, 2);
    pen.poly([246, 248, 255], rectPts(x + 3, 11, x + 8, 23));
  }
  for (const [x, y, d] of [[10, 4, -1], [76, 4, 1]]) {            // little sparks
    strokePolyline(pen.ctx, [255, 220, 60], [[x, y + 14], [x + 4 * d, y + 8], [x, y + 6], [x + 5 * d, y]], 2.4);
  }
  return pen.finish();
}

function makeClock() {
  const pen = new Pen(86, 92);
  const o = [10, 20, 60];
  pen.polyOutline([206, 212, 226], rectPts(36, 4, 50, 16), o, 2);          // top button
  pen.polyOutline([206, 212, 226], [[62, 16], [70, 12], [74, 20], [66, 24]], o, 1.6);
  pen.circle(o, 43, 52, 36);
  pen.shadedCircle(43, 52, 33.5, [24, 90, 220], [130, 200, 255], -0.4, -0.5, 14);
  pen.circle(o, 43, 52, 26);
  pen.circle([255, 255, 255], 43, 52, 24);
  for (let k = 0; k < 12; k++) {                                         // ticks
    const a = k / 12 * TAU, r1 = k % 3 === 0 ? 17 : 20;
    pen.line(o, [43 + Math.cos(a) * r1, 52 + Math.sin(a) * r1], [43 + Math.cos(a) * 22, 52 + Math.sin(a) * 22], k % 3 === 0 ? 2.4 : 1.4);
  }
  pen.line(o, [43, 52], [43, 36], 3);
  pen.line([230, 40, 60], [43, 52], [55, 58], 2.4);
  pen.circle(o, 43, 52, 3.4);
  pen.ellipse([255, 255, 255, 140], 31, 36, 7, 4);
  return pen.finish();
}

/** The apple, dipped in gold. */
function makeGoldenApple(apple) {
  const w = apple.width, h = apple.height;
  const sil = makeCanvas(w, h);
  const sc = sil.getContext("2d");
  sc.fillStyle = paint([255, 196, 30]);
  sc.fillRect(0, 0, w, h);
  sc.globalCompositeOperation = "destination-in";
  sc.drawImage(apple, 0, 0);
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.drawImage(apple, 0, 0);
  ctx.globalCompositeOperation = "color";
  ctx.drawImage(sil, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,226,120,0.35)";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  fillPoly(ctx, [255, 255, 240], starPoints(60, 40, 9, 3, 0.3, 4));
  return c;
}

const clipCache = new Map();
/** A clipboard with ticks (the MISSIONS button). */
function makeClipboardIcon(size) {
  let c = clipCache.get(size);
  if (c) return c;
  const pen = new Pen(size, size);
  const s = size, o = [0, 0, 0], lw = Math.max(1.5, s * 0.035);
  pen.polyOutline([196, 124, 62], rectPts(0.17 * s, 0.12 * s, 0.83 * s, 0.93 * s), o, lw);
  pen.polyOutline([255, 255, 255], rectPts(0.25 * s, 0.22 * s, 0.75 * s, 0.86 * s), o, lw * 0.8);
  pen.polyOutline([210, 216, 230], rectPts(0.37 * s, 0.06 * s, 0.63 * s, 0.2 * s), o, lw);
  for (let k = 0; k < 3; k++) {
    const y = 0.36 * s + k * 0.17 * s;
    if (k < 2) {
      strokePolyline(pen.ctx, [0, 0, 0], [[0.3 * s, y], [0.35 * s, y + 0.05 * s], [0.43 * s, y - 0.05 * s]], s * 0.075);
      strokePolyline(pen.ctx, [60, 200, 90], [[0.3 * s, y], [0.35 * s, y + 0.05 * s], [0.43 * s, y - 0.05 * s]], s * 0.04);
    } else {
      pen.polyOutline([255, 255, 255], rectPts(0.3 * s, y - 0.04 * s, 0.4 * s, y + 0.06 * s), o, lw * 0.6);
    }
    pen.line([150, 160, 190], [0.48 * s, y + 0.01 * s], [0.69 * s, y + 0.01 * s], s * 0.04);
  }
  c = pen.finish();
  clipCache.set(size, c);
  return c;
}

function drawTrophy(ctx, x, y, r) {
  const cup = [[x - r, y - r], [x + r, y - r], [x + r * 0.8, y + r * 0.1], [x + r * 0.25, y + r * 0.45], [x + r * 0.25, y + r * 0.75],
               [x + r * 0.6, y + r * 0.95], [x - r * 0.6, y + r * 0.95], [x - r * 0.25, y + r * 0.75], [x - r * 0.25, y + r * 0.45],
               [x - r * 0.8, y + r * 0.1]];
  for (const d of [-1, 1]) {
    ctx.strokeStyle = "#000";
    ctx.lineWidth = r * 0.42;
    ctx.beginPath();
    ctx.arc(x + d * r * 0.95, y - r * 0.45, r * 0.38, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = paint([255, 200, 40]);
    ctx.lineWidth = r * 0.2;
    ctx.stroke();
  }
  ctx.lineJoin = "round";
  pathPoly(ctx, cup);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = r * 0.22;
  ctx.stroke();
  ctx.fillStyle = linearGradient(ctx, 0, y - r, 0, y + r, [[0, [255, 240, 140]], [1, [240, 150, 20]]]);
  ctx.fill();
  fillPoly(ctx, [255, 255, 255], starPoints(x, y - r * 0.4, r * 0.32, r * 0.14, 0, 5));
}

/** The red "!" bubble on a button. */
function drawAlertBadge(ctx, b, t) {
  const k = 1 + 0.12 * Math.sin(t * 6);
  const bx = b.cx + 38, by = b.cy - 38;
  fillCircle(ctx, [0, 0, 0], bx, by, 15 * k);
  fillCircle(ctx, [240, 50, 62], bx, by, 12 * k);
  const ex = fancyText("!", "title", 22, [255, 255, 255], [255, 255, 255], { outlinePx: 0, shadow: [0, 0], shadowAlpha: 0 });
  drawCentered(ctx, ex, bx, by, k);
}

function makeBomb() {
  const pen = new Pen(100, 120);
  pen.circle([8, 8, 14], 50, 74, 38);
  pen.shadedCircle(50, 74, 36, [12, 12, 22], [112, 120, 152], -0.45, -0.55, 22);
  pen.ellipse([176, 186, 214], 36, 56, 8, 12.5);
  pen.ellipse([236, 240, 252], 34, 52, 3.6, 6);
  pen.polyOutline([128, 134, 150], [[35, 42], [65, 42], [61, 31], [39, 31]], [8, 8, 14], 2);
  pen.poly([176, 182, 198], [[38, 33], [62, 33], [63, 36], [37, 36]]);
  const rope = [[52, 32], [57, 22], [56, 13], [63, 6]];
  pen.tube([46, 26, 10], rope, [8, 8, 8, 7.5], 3.5);
  pen.tube([170, 118, 56], rope, [8, 8, 8, 7.5]);
  for (const p of [[55, 27], [57, 21], [57, 15], [60, 10]]) {
    pen.line([96, 60, 26], [p[0] - 3.5, p[1] - 1.5], [p[0] + 3.5, p[1] + 1.5], 1.6);
  }
  return pen.finish();
}

function shieldPolygon(cx, cy, w, h) {
  return [[cx - w / 2, cy - h / 2 + 8], [cx, cy - h / 2], [cx + w / 2, cy - h / 2 + 8], [cx + w / 2, cy + h * 0.05],
          [cx + w * 0.38, cy + h * 0.30], [cx, cy + h / 2], [cx - w * 0.38, cy + h * 0.30], [cx - w / 2, cy + h * 0.05]];
}

function makeShieldItem() {
  const pen = new Pen(84, 100);
  const cx = 42, cy = 50;
  pen.polyOutline([255, 206, 72], shieldPolygon(cx, cy, 72, 88), [20, 36, 110], 2.4);
  pen.poly([255, 240, 160], shieldPolygon(cx - 1.5, cy - 2, 64, 78));
  pen.poly([226, 150, 30], shieldPolygon(cx, cy + 1, 62, 76));
  for (let i = 0; i < 9; i++) {
    const t = i / 8, k = 1 - i * 0.045;
    pen.poly(lerpColor([38, 84, 226], [138, 196, 255], Math.pow(t, 0.9)), shieldPolygon(cx - 0.5 * t, cy - 2 - 5 * t, 56 * k, 70 * k));
  }
  pen.polyOutline([255, 255, 255], starPoints(cx, cy + 1, 15, 6.5), [20, 36, 110], 1.6);
  pen.poly([210, 232, 255], [[cx - 22, cy - 28], [cx - 8, cy - 32], [cx - 24, cy - 8]]);
  return pen.finish();
}

/** The shield bubble: a light-blue ring filled with see-through orange. */
function makeBubble(d = 300) {
  const r = d / 2;
  const c = makeCanvas(d, d);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 29; i >= 0; i--) {
    const t = i / 29;
    const a = lerp(120, 28, Math.pow(t, 0.8));
    g.addColorStop(clamp(1 - 0.97 * t, 0, 1), `rgba(255,172,72,${a / 255})`);
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, TAU);
  ctx.fill();
  strokeCircle(ctx, [80, 170, 255, 110], r, r, r - 4.5, 7);
  strokeCircle(ctx, [60, 150, 255, 240], r, r, r - 8, 6);
  strokeCircle(ctx, [190, 232, 255, 255], r, r, r - 8, 2);
  const arc = [];
  for (let a = 200; a < 262; a += 4) arc.push([r + Math.cos(a * PI / 180) * (r - 20), r + Math.sin(a * PI / 180) * (r - 20)]);
  strokePolyline(ctx, [255, 255, 255, 215], arc, 6);
  fillCircle(ctx, [255, 255, 255, 215], r + Math.cos(276 * PI / 180) * (r - 20), r + Math.sin(276 * PI / 180) * (r - 20), 4);
  return c;
}

function makeCloud(w, h, light, shade) {
  const pen = new Pen(w, h);
  const blobs = [[0.18, 0.64, 0.20], [0.36, 0.46, 0.28], [0.58, 0.40, 0.32], [0.78, 0.54, 0.24], [0.90, 0.68, 0.16]];
  for (const [fx, fy, fr] of blobs) pen.circle(shade, fx * w, (fy + 0.07) * h, fr * h);
  pen.poly(shade, rectPts(0.12 * w, 0.70 * h, 0.95 * w, 0.88 * h));
  for (const [fx, fy, fr] of blobs) pen.circle(light, fx * w, fy * h, fr * h);
  pen.poly(light, rectPts(0.12 * w, 0.68 * h, 0.95 * w, 0.80 * h));
  pen.poly(light, rectPts(0.28 * w, 0.50 * h, 0.82 * w, 0.70 * h));
  return pen.finish();
}


// =============================================================================
//  BACKGROUND WORLDS  (the home screen + one for each level)
// =============================================================================
const THEMES = {
  home: {
    sky: [[0, [22, 20, 80]], [0.36, [96, 48, 132]], [0.66, [232, 104, 108]], [0.90, [255, 176, 108]], [1, [255, 214, 140]]],
    sun: [430, 470, 118, [255, 232, 170], [255, 140, 70]], moon: null, stars: 70,
    volcano: [[58, 34, 84], 940, 250, false],
    far: [[104, 60, 138], [156, 100, 176]], mid: [[74, 44, 112], [120, 78, 152]], near: [[44, 28, 78], [92, 62, 122]],
    trees: [[22, 14, 44], "palm"], ground: [[70, 46, 90], [26, 18, 46]], grass: [[128, 90, 148], [82, 58, 104]],
    fg: [18, 10, 34], cloud: [[255, 188, 150], [214, 120, 140]], critter: "ptero", embers: 6, fireflies: true, smoke: true,
  },
  1: {
    sky: [[0, [64, 142, 240]], [0.55, [140, 204, 252]], [1, [226, 246, 255]]],
    sun: [1040, 150, 56, [255, 248, 190], [255, 236, 130]], moon: null, stars: 0, volcano: null,
    far: [[142, 178, 218], [190, 214, 240]], mid: [[98, 178, 112], [152, 216, 152]], near: [[58, 148, 78], [112, 192, 112]],
    trees: [[28, 104, 62], "palm"], ground: [[112, 202, 84], [98, 66, 40]], grass: [[156, 230, 104], [84, 170, 66]],
    fg: [38, 120, 52], cloud: [[255, 255, 255], [206, 224, 244]], critter: "birds", embers: 0, fireflies: false, smoke: false,
  },
  2: {
    sky: [[0, [56, 36, 108]], [0.42, [190, 70, 122]], [0.76, [255, 138, 82]], [1, [255, 208, 124]]],
    sun: [900, 470, 96, [255, 228, 156], [255, 160, 80]], moon: null, stars: 40, volcano: null,
    far: [[150, 84, 140], [204, 124, 164]], mid: [[120, 58, 114], [172, 92, 132]], near: [[82, 42, 88], [132, 72, 112]],
    trees: [[46, 24, 62], "palm"], ground: [[196, 112, 72], [94, 52, 52]], grass: [[238, 152, 86], [162, 88, 68]],
    fg: [54, 28, 62], cloud: [[255, 176, 150], [222, 114, 134]], critter: "ptero", embers: 0, fireflies: false, smoke: false,
  },
  3: {
    sky: [[0, [6, 8, 26]], [0.55, [28, 22, 72]], [0.86, [98, 38, 82]], [1, [176, 64, 60]]],
    sun: null, moon: [190, 130, 46], stars: 110, volcano: [[52, 36, 72], 900, 230, true],
    far: [[42, 34, 86], [76, 62, 124]], mid: [[30, 24, 66], [58, 46, 102]], near: [[20, 16, 46], [46, 36, 80]],
    trees: [[10, 8, 24], "dead"], ground: [[64, 42, 54], [24, 16, 30]], grass: [[92, 62, 72], [52, 36, 50]],
    fg: [8, 6, 18], cloud: null, critter: null, embers: 14, fireflies: false, smoke: true, lavaGround: true,
  },
};

const RIDGES = [   // baseY, harmonics [how many bumps, how tall], jagged?, scroll speed in pixels per second
  [455, [[2, 80], [3, 46], [5, 24]], true, 5],
  [520, [[1, 36], [2, 22], [3, 12]], false, 12],
  [585, [[1, 24], [2, 14], [4, 8]], false, 24],
];

function ridgeY(x, baseY, harmonics, phases, jagged) {
  let y = baseY;
  harmonics.forEach(([k, amp], i) => {
    if (jagged) y -= amp * (1 - Math.abs(Math.sin(PI * k * x / W + phases[i])));   // sharp mountain peaks
    else y -= amp * Math.sin(TAU * k * x / W + phases[i]);                           // soft rolling hills
  });
  return y;
}

function drawPalm(pen, x, y, s, color, lean, rng) {
  const h = 150 * s;
  const trunk = [[x, y + 6], [x + lean * 0.3 * h, y - h * 0.4], [x + lean * 0.7 * h, y - h * 0.75], [x + lean * h, y - h]];
  pen.tube(color, trunk, [14 * s, 11 * s, 9 * s, 8 * s]);
  const [cx, cy] = trunk[3];
  for (let k = 0; k < 8; k++) {
    const ang = (-170 + k * (160 / 7)) * PI / 180;
    const length = (72 + rng.uniform(-10, 10)) * s;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const mid = [cx + dx * length * 0.55, cy + dy * length * 0.55 - 8 * s];
    const tip = [cx + dx * length, cy + dy * length + 26 * s];
    pen.tube(color, [[cx, cy], mid, tip], [7 * s, 12 * s, 1.5 * s]);
  }
}

function drawDeadTree(pen, x, y, s, color, rng) {
  const branch = (px, py, ang, length, width, depth) => {
    const ex = px + Math.cos(ang) * length, ey = py + Math.sin(ang) * length;
    const mx = (px + ex) / 2 + rng.uniform(-6, 6) * s;
    const my = (py + ey) / 2 + rng.uniform(-6, 6) * s;
    pen.tube(color, [[px, py], [mx, my], [ex, ey]], [width, width * 0.75, width * 0.55]);
    if (depth > 0) {
      for (const da of [-0.55, 0.5]) branch(ex, ey, ang + da + rng.uniform(-0.2, 0.2), length * 0.68, width * 0.55, depth - 1);
    }
  };
  branch(x, y + 4, -PI / 2 + rng.uniform(-0.15, 0.15), 70 * s, 10 * s, 3);
}

/** One strip of mountains or hills.  Its left and right edges match, so it can scroll forever. */
function makeLayer(color, rim, ridge, seed, trees) {
  const [baseY, harmonics, jagged] = ridge;
  const rng = makeRng(seed);
  const phases = harmonics.map(() => rng.uniform(0, TAU));
  let minY = Infinity;
  for (let x = 0; x < W; x += 8) minY = Math.min(minY, ridgeY(x, baseY, harmonics, phases, jagged));
  const top = Math.floor(Math.max(minY - 230, 0));
  const h = GROUND_TOP + 30 - top;
  const pen = new Pen(W, h);
  const pts = [];
  for (let x = 0; x < W + 8; x += 8) pts.push([x, ridgeY(x, baseY, harmonics, phases, jagged) - top]);
  pen.poly(color, pts.concat([[W + 8, h], [0, h]]));
  strokePolyline(pen.ctx, rim, pts.map(([x, y]) => [x, y + 1]), 3);
  if (trees) {
    const [tcolor, kind] = trees;
    const positions = kind === "palm" ? [70, 300, 560, 800, 1060, 1210] : [120, 420, 760, 1000, 1180];
    for (let x of positions) {
      x += rng.uniform(-30, 30);
      const gy = ridgeY(x, baseY, harmonics, phases, jagged) - top;
      const s = rng.uniform(0.8, 1.25);
      const lean = rng.uniform(-0.25, 0.25);
      for (const dx of [-W, 0, W]) {          // draw copies at both edges so the strip tiles perfectly
        if (kind === "palm") drawPalm(pen, x + dx, gy, s, tcolor, lean, makeRng(Math.floor(x) + seed));
        else drawDeadTree(pen, x + dx, gy, s, tcolor, makeRng(Math.floor(x) + seed));
      }
    }
  }
  return [pen.finish(), top];
}

function makeVolcano(ctx, color, vx, topY, erupting) {
  const baseY = GROUND_TOP;
  const pts = [[vx - 460, baseY + 10], [vx - 300, baseY - 70], [vx - 170, topY + 110], [vx - 95, topY + 20], [vx - 60, topY],
               [vx + 60, topY], [vx + 95, topY + 20], [vx + 180, topY + 115], [vx + 310, baseY - 70], [vx + 470, baseY + 10]];
  fillPoly(ctx, color, catmull(pts, 6));
  fillEllipse(ctx, lerpColor(color, [255, 120, 40], erupting ? 0.85 : 0.25), vx, topY + 1, 62, 8);
  if (erupting) {
    const streams = [
      [[vx - 50, topY + 6], [vx - 86, topY + 56], [vx - 130, topY + 112], [vx - 182, topY + 176], [vx - 236, topY + 230]],
      [[vx + 54, topY + 6], [vx + 92, topY + 62], [vx + 142, topY + 128], [vx + 200, topY + 192], [vx + 250, topY + 238]],
    ];
    for (const line of streams) {
      fillPoly(ctx, [226, 80, 24], tubePolygon(line, [14, 15, 12, 9, 5], 8));
      fillPoly(ctx, [255, 190, 70], tubePolygon(line, [6, 7, 5, 3.5, 2], 8));
    }
  }
}

function makeSky(th) {
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, H, th.sky);
  ctx.fillRect(0, 0, W, H);
  if (th.sun) {
    const [sx, sy, sr, core, glow] = th.sun;
    addGlow(ctx, sx, sy, sr * 3.4, glow, 2.2);
    fillCircle(ctx, lerpColor(core, glow, 0.35), sx, sy, sr + 5);
    fillCircle(ctx, core, sx, sy, sr);
  }
  if (th.moon) {
    const [mx, my, mr] = th.moon;
    addGlow(ctx, mx, my, mr * 4.2, [110, 130, 220], 2.0);
    fillCircle(ctx, [226, 232, 250], mx, my, mr);
    for (const [dx, dy, cr] of [[-14, -10, 9], [12, 6, 12], [-6, 18, 6], [16, -18, 5]]) {
      fillCircle(ctx, [196, 204, 232], mx + dx, my + dy, cr);
    }
  }
  if (th.volcano) {
    const [color, vx, topY, erupting] = th.volcano;
    makeVolcano(ctx, color, vx, topY, erupting);
  }
  return c;
}

function makeGround(th, rng) {
  const gh = H - GROUND_TOP + 12;
  const c = makeCanvas(W, gh);
  const ctx = c.getContext("2d");
  const [topC, botC] = th.ground;
  const edgeY = x => 8 + 4 * Math.sin(x / 90) + 3 * Math.sin(x / 37 + 1);
  const edge = [];
  for (let x = 0; x < W + 10; x += 10) edge.push([x, edgeY(x)]);
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, gh, [[0, topC], [1, botC]]);
  pathPoly(ctx, edge.concat([[W, gh], [0, gh]]));
  ctx.fill();
  strokePolyline(ctx, lerpColor(topC, [255, 255, 255], 0.22), edge, 5);
  const [light, dark] = th.grass;
  for (let x = 0; x < W; x += 5) {
    const ey = edgeY(x);
    const hh = rng.uniform(6, 18);
    const col = rng.random() < 0.55 ? light : dark;
    fillPoly(ctx, col, [[x - 3, ey + 4], [x + rng.uniform(-4, 4), ey - hh], [x + 3, ey + 4]]);
  }
  for (let i = 0; i < 170; i++) {           // little pebbles
    const x = rng.uniform(0, W), y = rng.uniform(34, gh - 4);
    let col = lerpColor(topC, botC, rng.uniform(0.3, 1.0));
    col = lerpColor(col, rng.random() < 0.5 ? [0, 0, 0] : [255, 255, 255], 0.14);
    const r = rng.uniform(2, 6);
    fillEllipse(ctx, col, x + r, y + r / 2, r, r / 2);
  }
  for (let i = 0; i < 7; i++) {             // bigger stones
    const x = rng.uniform(0, W), y = rng.uniform(46, gh - 14), r = rng.uniform(7, 15);
    fillEllipse(ctx, lerpColor(botC, [150, 150, 160], 0.35), x + 1.1 * r, y + 0.6 * r, 1.1 * r, 0.6 * r);
    fillEllipse(ctx, lerpColor(botC, [210, 210, 220], 0.35), x + 2 + 0.75 * r, y + 1 + 0.3 * r, 0.75 * r, 0.3 * r);
  }
  if (th.lavaGround) {                      // glowing lava cracks (level 3)
    for (let i = 0; i < 11; i++) {
      let x = rng.uniform(0, W), y = rng.uniform(34, gh - 18);
      const direction = rng.choice([-1, 1]);
      const pts = [[x, y]];
      for (let j = 0; j < 6; j++) {
        x += direction * rng.uniform(10, 30);
        y = clamp(y + rng.uniform(-5, 7), 30, gh - 8);
        pts.push([x, y]);
      }
      strokePolyline(ctx, [255, 110, 30], pts, 4);
      strokePolyline(ctx, [255, 214, 90], pts, 2);
    }
  }
  return c;
}

function makeForeground(th, rng) {
  const h = 90;
  const pen = new Pen(W, h);
  for (let i = 0; i < 150; i++) {
    const x = rng.uniform(-10, W + 10);
    const bh = rng.uniform(14, 46);
    const lean = rng.uniform(-9, 9);
    const shade = lerpColor(th.fg, [255, 255, 255], rng.uniform(0, 0.12));
    pen.poly(shade, [[x - 4, h + 2], [x + lean, h - bh], [x + 5, h + 2]]);
  }
  return [pen.finish(), H - h];
}

/** Darkens the corners of the screen a little, so the middle stands out. */
function makeVignette() {
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.translate(W / 2, H / 2);
  ctx.scale(W * 0.78, H * 0.82);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  const inner = 0.22 / 0.78;
  g.addColorStop(0, "rgba(0,0,0,0)");
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;                                // 0 = outer edge, 1 = inner
    const pos = lerp(1, inner, t);
    const a = 120 * Math.pow(1 - t, 1.6);
    g.addColorStop(pos, `rgba(0,0,0,${a / 255})`);
  }
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  return c;
}

/** A complete background: sky, drifting clouds, scrolling hills, ground and glowing details. */
class World {
  constructor(key) {
    const th = THEMES[key];
    this.th = th;
    const seed = key === "home" ? 7 : key * 11;
    const rng = makeRng(seed);
    this.sky = makeSky(th);
    this.layers = RIDGES.map((ridge, i) => {
      const colors = [th.far, th.mid, th.near][i];
      const [surf, top] = makeLayer(colors[0], colors[1], ridge, seed + i, i === 2 ? th.trees : null);
      return [surf, top, ridge[3]];
    });
    this.ground = makeGround(th, rng);
    [this.fg, this.fgY] = makeForeground(th, rng);
    this.clouds = [];
    if (th.cloud) {
      const [light, shade] = th.cloud;
      const sprites = [makeCloud(260, 120, light, shade), makeCloud(200, 96, light, shade), makeCloud(330, 140, light, shade)];
      for (let i = 0; i < 6; i++) {
        this.clouds.push({ x: rng.uniform(-100, W), y: rng.uniform(30, 250), spr: sprites[i % 3], v: rng.uniform(8, 22) });
      }
    }
    this.stars = [];
    for (let i = 0; i < th.stars; i++) {
      this.stars.push([rng.uniform(0, W), rng.uniform(0, 330), rng.uniform(0, 6.3), rng.choice([1, 1, 2])]);
    }
    this.critters = [];
    if (th.critter === "birds") {
      for (let i = 0; i < 4; i++) {
        this.critters.push({ x: rng.uniform(0, W), y: rng.uniform(90, 260), v: rng.uniform(40, 70), ph: rng.uniform(0, 6), s: rng.uniform(0.8, 1.3) });
      }
    } else if (th.critter === "ptero") {
      for (let i = 0; i < 2; i++) {
        this.critters.push({ x: rng.uniform(0, W), y: rng.uniform(110, 240), v: rng.uniform(50, 80), ph: rng.uniform(0, 6), s: rng.uniform(0.9, 1.3) });
      }
    }
    this.parts = [];
    this.fireflies = [];
    if (th.fireflies) {
      for (let i = 0; i < 26; i++) this.fireflies.push([rng.uniform(0, W), rng.uniform(380, 630), rng.uniform(0, 6.3), rng.uniform(0.4, 1.0)]);
    }
    this.t = 0;
    this.rng = makeRng(seed + 99);
  }

  // ---- animation ----
  update(dt) {
    this.t += dt;
    const rng = this.rng;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 40) c.x = -c.spr.width - 20;
    }
    for (const c of this.critters) {
      c.x += c.v * dt;
      if (c.x > W + 100) {
        c.x = -100;
        c.y = rng.uniform(90, 260);
      }
    }
    const th = this.th;
    if (th.volcano) {
      const vx = th.volcano[1], top = th.volcano[2];
      if (th.embers && rng.random() < th.embers * dt) {
        this.parts.push({ k: "ember", x: vx + rng.uniform(-40, 40), y: top, vx: rng.uniform(-50, 50),
                          vy: rng.uniform(-170, -80), age: 0, life: rng.uniform(2.0, 3.6) });
      }
      if (th.smoke && rng.random() < 3.2 * dt) {
        this.parts.push({ k: "smoke", x: vx + rng.uniform(-30, 30), y: top - 6, vx: rng.uniform(8, 26),
                          vy: rng.uniform(-44, -26), age: 0, life: rng.uniform(5.0, 8.0) });
      }
    }
    if (th.lavaGround && rng.random() < 5 * dt) {
      this.parts.push({ k: "ember", x: rng.uniform(0, W), y: GROUND_TOP + rng.uniform(10, 60), vx: rng.uniform(-20, 20),
                        vy: rng.uniform(-90, -40), age: 0, life: rng.uniform(1.0, 2.0) });
    }
    for (const p of this.parts) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter(p => p.age < p.life);
  }

  draw(ctx) {
    const t = this.t;
    ctx.drawImage(this.sky, 0, 0);
    for (const [x, y, ph, size] of this.stars) {
      const b = 0.55 + 0.45 * Math.sin(t * 2.2 + ph);
      fillCircle(ctx, [Math.round(120 + 135 * b), Math.round(130 + 125 * b), Math.round(160 + 95 * b)], x, y, size);
    }
    for (const c of this.clouds) ctx.drawImage(c.spr, Math.round(c.x), Math.round(c.y));
    for (const c of this.critters) {
      if (this.th.critter === "birds") this._bird(ctx, c);
      else this._ptero(ctx, c);
    }
    for (const p of this.parts) {                    // smoke floats behind the hills
      if (p.k === "smoke") {
        const u = p.age / p.life;
        const size = Math.floor((50 + u * 120) / 8) * 8;
        drawShadow(ctx, softShadow(size, size, 90), p.x - size / 2, p.y - size / 2, 1 - u);
      }
    }
    if (this.th.volcano) {
      const vx = this.th.volcano[1], top = this.th.volcano[2];
      const flick = 1 + 0.12 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23);
      const strength = this.th.volcano[3] ? 1.0 : 0.45;
      addGlow(ctx, vx, top, 150 * flick, [255, 110, 40], 1.8, strength);
    }
    this.layers.forEach(([layer, top, speed], i) => {
      const off = Math.floor(t * speed) % W;
      ctx.drawImage(layer, -off, top);
      ctx.drawImage(layer, W - off, top);
      if (i === 1) this._emberPass(ctx);
    });
    ctx.drawImage(this.ground, 0, GROUND_TOP - 8);
    for (const f of this.fireflies) {
      const fx = f[0] + Math.sin(t * 0.6 * f[3] + f[2]) * 40;
      const fy = f[1] + Math.cos(t * 0.5 * f[3] + f[2] * 2) * 26;
      const b = Math.max(0, Math.sin(t * 1.6 * f[3] + f[2]));
      if (b > 0.05) addGlow(ctx, fx, fy, 14, [190, 255, 70], 1.4, b);
    }
  }

  _emberPass(ctx) {
    for (const p of this.parts) {
      if (p.k === "ember") addGlow(ctx, p.x, p.y, 10, [255, 150, 50], 1.2, 1 - p.age / p.life);
    }
  }

  drawForeground(ctx) { ctx.drawImage(this.fg, 0, this.fgY); }

  _bird(ctx, c) {
    const s = c.s;
    const flap = Math.sin(this.t * 8 + c.ph);
    const x = c.x, y = c.y + Math.sin(this.t * 1.3 + c.ph) * 8;
    const pts = [[x - 16 * s, y - 6 * s * flap - 2 * s], [x - 7 * s, y - 4 * s * flap - 7 * s], [x, y],
                 [x + 7 * s, y - 4 * s * flap - 7 * s], [x + 16 * s, y - 6 * s * flap - 2 * s]];
    strokePolyline(ctx, [44, 66, 96], pts, 3);
  }

  _ptero(ctx, c) {
    const s = c.s;
    const flap = Math.sin(this.t * 5 + c.ph);
    const x = c.x, y = c.y + Math.sin(this.t * 1.1 + c.ph) * 10;
    const col = lerpColor(this.th.near[0], [0, 0, 0], 0.3);
    fillPoly(ctx, col, [[x + 8 * s, y - 3 * s], [x - 46 * s, y - 36 * s * flap - 4 * s], [x - 20 * s, y + 4 * s], [x - 6 * s, y + 8 * s]]);
    fillPoly(ctx, col, [[x - 20 * s, y], [x + 20 * s, y - 5 * s], [x + 24 * s, y + 5 * s], [x - 16 * s, y + 8 * s]]);
    fillPoly(ctx, col, [[x + 18 * s, y - 6 * s], [x + 46 * s, y - 1 * s], [x + 20 * s, y + 3 * s]]);
    fillPoly(ctx, col, [[x + 16 * s, y - 5 * s], [x + 6 * s, y - 16 * s], [x + 8 * s, y - 2 * s]]);
    fillPoly(ctx, col, [[x - 16 * s, y + 4 * s], [x - 34 * s, y + 10 * s], [x - 14 * s, y + 8 * s]]);
  }
}


// =============================================================================
//  PANELS, BUTTONS AND ICONS
// =============================================================================
/** A glossy rounded rectangle (white fading to light blue) with a black border. */
function makePanel(w, h, radius = 22, top = [255, 255, 255], bottom = [188, 220, 255], border = [0, 0, 0], bw = 4, rim = [96, 156, 255]) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  roundRectPath(ctx, 0, 0, w, h, radius);
  ctx.fillStyle = paint(border);
  ctx.fill();
  const ir = Math.max(radius - bw, 2);
  roundRectPath(ctx, bw, bw, w - 2 * bw, h - 2 * bw, ir);
  ctx.fillStyle = linearGradient(ctx, 0, bw, 0, h - bw, [[0, top], [1, bottom]]);
  ctx.fill();
  roundRectPath(ctx, bw + 1.5, bw + 1.5, w - 2 * bw - 3, h - 2 * bw - 3, Math.max(ir - 1.5, 2));
  ctx.strokeStyle = paint(rim);
  ctx.lineWidth = 3;
  ctx.stroke();
  roundRectPath(ctx, bw + 6, bw + 5, w - 2 * bw - 12, (h - 2 * bw) * 0.40, Math.max(radius - bw - 4, 2));
  ctx.fillStyle = "rgba(255,255,255,0.47)";
  ctx.fill();
  return c;
}

function makePlayIcon(size, fill = [40, 120, 255], shine = [130, 190, 255]) {
  const pen = new Pen(size, size);
  const tri = [[0.22 * size, 0.10 * size], [0.92 * size, 0.5 * size], [0.22 * size, 0.90 * size]];
  pen.polyOutline(fill, tri, [0, 0, 0], 0.08 * size);
  if (shine) pen.poly(shine, [[0.30 * size, 0.24 * size], [0.70 * size, 0.46 * size], [0.30 * size, 0.46 * size]]);
  return pen.finish();
}

function makeRestartIcon(size) {
  const pen = new Pen(size, size);
  const c = size / 2, r = size * 0.30;
  const pts = [];
  for (let a = -40; a < 250; a += 10) pts.push([c + Math.cos(a * PI / 180) * r, c + Math.sin(a * PI / 180) * r]);
  for (const p of pts) pen.circle([0, 0, 0], p[0], p[1], size * 0.13);
  const end = pts[pts.length - 1];
  const head = [[end[0] - size * 0.20, end[1] - size * 0.10], [end[0] + size * 0.16, end[1] - size * 0.04], [end[0] - size * 0.02, end[1] + size * 0.22]];
  pen.polyOutline([40, 120, 255], head, [0, 0, 0], 0.06 * size);
  for (const p of pts) pen.circle([40, 120, 255], p[0], p[1], size * 0.085);
  return pen.finish();
}

/** Golden light rays (used behind the LEVEL banner). */
function makeRays(size = 480) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  const cc = size / 2, n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = i * TAU / n, a1 = a0 + PI / n;
    fillPoly(ctx, [255, 214, 110], [[cc, cc], [cc + Math.cos(a0) * cc * 1.5, cc + Math.sin(a0) * cc * 1.5],
                                    [cc + Math.cos(a1) * cc * 1.5, cc + Math.sin(a1) * cc * 1.5]]);
  }
  ctx.globalCompositeOperation = "multiply";       // fade the rays out toward the edge
  ctx.drawImage(glowSprite(size / 2, [255, 255, 255], 1.0), 0, 0);
  ctx.globalCompositeOperation = "source-over";
  return c;
}

/** The little flame on a bomb's rope. */
function drawFlame(ctx, tx, ty, fl, glowR, full) {
  addGlow(ctx, tx, ty - 8, glowR, [255, 150, 50], 1.6);
  fillPoly(ctx, [255, 120, 20], [[tx, ty - fl], [tx + 6, ty - fl * 0.35], [tx + 5, ty], [tx - 5, ty], [tx - 6, ty - fl * 0.35]]);
  const m = full ? 0.78 : 0.7;
  fillPoly(ctx, [255, 205, 60], [[tx, ty - fl * m], [tx + 3.6, ty - fl * 0.3], [tx + 3, ty], [tx - 3, ty], [tx - 3.6, ty - fl * 0.3]]);
  if (full) {
    fillPoly(ctx, [255, 255, 220], [[tx, ty - fl * 0.45], [tx + 1.8, ty - fl * 0.15], [tx + 1.5, ty], [tx - 1.5, ty], [tx - 1.8, ty - fl * 0.15]]);
  }
}


// =============================================================================
//  GAME OBJECTS
// =============================================================================
const RADIUS = { golden: 34, magnet: 34, clock: 34, apple: 32, banana: 34, grapes: 34, peach: 32, strawberry: 34, watermelon: 36, bomb: 30, shield: 34, coin: 28 };   // how big each thing is for hits
const FRUITS = ["apple", "banana", "grapes"];
const FRUIT_COLORS = { apple: [[255, 70, 70], [255, 150, 150]], banana: [[255, 224, 60], [255, 246, 160]],
                       grapes: [[176, 96, 230], [222, 170, 255]], peach: [[255, 150, 96], [255, 214, 160]],
  strawberry: [[236, 44, 70], [255, 160, 170]], watermelon: [[255, 80, 110], [140, 228, 120]],
  golden: [[255, 214, 60], [255, 250, 190]] };
const CONFETTI = [[255, 90, 90], [255, 214, 60], [90, 200, 255], [120, 230, 120], [210, 120, 255], [255, 150, 60]];

/** Builds every picture once, when the game starts. */
class Assets {
  constructor(skin = "dino") {
    this.skin = skin;
    this.sprites = {};
    this.worlds = {};
  }

  /** Makes the pictures a few at a time, pausing after each step so the loading bar can move. */
  *buildSteps() {
    this.sprites = { apple: makeApple(), banana: makeBanana(), grapes: makeGrapes(), bomb: makeBomb(), shield: makeShieldItem() };
    yield;
    Object.assign(this.sprites, { peach: makePeach(), strawberry: makeStrawberry(), watermelon: makeWatermelon() });
    this.setArt = {};
    for (const id in FRUIT_SETS) this.setArt[id] = makeFruitSetArt(this.sprites, FRUIT_SETS[id].fruits);
    for (const r of [28, 24, 18, 15]) makeCoin(r);
    Object.assign(this.sprites, { magnet: makeMagnet(), clock: makeClock(), golden: makeGoldenApple(this.sprites.apple) });
    yield;
    this.bubble = makeBubble(300);
    this.vignette = makeVignette();
    this.rays = makeRays();
    yield;
    for (const key of ["home", 1, 2, 3]) {
      this.worlds[key] = new World(key);
      yield;
    }
    for (let i = 0; i < 120; i++) {          // draw the dinosaur's idle and run animation now, so the game never stutters
      renderDino(i / 24 + 0.001, false, 0, false, 0, false, false, this.skin);
      if (i % 6 === 5) yield;
    }
    for (let i = 0; i < 24; i++) {
      renderDino(0, true, i / 24 * TAU + 0.01, false, 0, false, false, this.skin);
      if (i % 6 === 5) yield;
    }
    for (const sk of SKINS) {                 // the little animated dinos in the SKINS window
      for (let k = 0; k < 40; k++) {
        renderDino(k / 8 + 0.001, false, 0, false, 0, false, false, sk.id);
        if (k % 10 === 9) yield;
      }
    }
  }
}

/** One falling thing: a fruit, a bomb or a shield. */
class Item {
  constructor(kind, x, level) {
    const cfg = LEVELS[level];
    this.kind = kind;
    this.baseX = x;
    this.x = x;
    this.y = -70;
    this.vy = rand(cfg.speed[0], cfg.speed[1]);
    this.vx = 0;
    this.amp = 0;
    this.freq = rand(1.6, 2.8);
    this.phase = rand(0, 6.28);
    if (cfg.wobble) {                        // level 3: things drift and zig-zag, so they are harder to catch
      this.vx = choice([-1, 1]) * rand(40, 150);
      this.amp = rand(30, 80);
    }
    this.angle = rand(0, 360);
    this.spin = rand(-70, 70);
    this.age = 0;
    this.radius = RADIUS[kind];
    this.isFruit = !!FRUIT_COLORS[kind];
  }

  update(dt) {
    this.age += dt;
    this.y += this.vy * dt;
    this.baseX += this.vx * dt;
    if (this.baseX < 70) {
      this.baseX = 70;
      this.vx = Math.abs(this.vx);
    } else if (this.baseX > W - 70) {
      this.baseX = W - 70;
      this.vx = -Math.abs(this.vx);
    }
    this.x = clamp(this.baseX + Math.sin(this.age * this.freq + this.phase) * this.amp, 40, W - 40);
    this.angle += this.spin * dt;
  }
}

class Particle {
  constructor(kind, x, y, vx, vy, life, size, color, opts = {}) {
    this.kind = kind;
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.age = 0; this.size = size; this.color = color;
    this.gravity = opts.gravity || 0;
    this.drag = opts.drag || 0;
    this.spin = opts.spin || 0;
    this.angle = rand(0, 6.28);
  }
}

/** Sparkles, explosions, splashes and confetti. */
class Effects {
  constructor() { this.items = []; }

  add(kind, x, y, vx, vy, life, size, color, opts) {
    this.items.push(new Particle(kind, x, y, vx, vy, life, size, color, opts));
    if (this.items.length > 700) this.items.splice(0, 100);
  }

  clear() { this.items = []; }

  sparkle(x, y, colors, n = 14, speed = 300) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), sp = rand(0.35, 1.0) * speed;
      this.add("glow", x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.4, 0.8), rand(14, 24), choice(colors), { drag: 2.5 });
    }
    for (let i = 0; i < Math.max(Math.floor(n / 2), 3); i++) {
      const a = rand(0, 6.28), sp = rand(0.3, 1.0) * speed;
      this.add("star", x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, rand(0.5, 0.9), rand(9, 16),
               choice([[255, 244, 150], [255, 255, 255]]), { gravity: 260, drag: 1.5, spin: rand(-6, 6) });
    }
  }

  splash(x, y, color) {
    for (let i = 0; i < 12; i++) {
      this.add("dot", x, y, rand(-190, 190), rand(-300, -90), rand(0.45, 0.85), rand(4, 9), color, { gravity: 900 });
    }
  }

  ring(x, y, color, size, life = 0.5) { this.add("ring", x, y, 0, 0, life, size, color); }

  explosion(x, y, big = true) {
    const scale = big ? 1.0 : 0.55;
    for (let i = 0; i < Math.floor(30 * scale) + 6; i++) {
      const a = rand(0, 6.28), sp = rand(0.2, 1.0) * 560 * scale;
      this.add("glow", x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.5, 1.1), rand(26, 48) * scale,
               choice([[255, 150, 40], [255, 210, 80], [255, 90, 30], [255, 255, 200]]), { drag: 2.2 });
    }
    for (let i = 0; i < Math.floor(20 * scale) + 4; i++) {
      const a = rand(0, 6.28), sp = rand(0.3, 1.0) * 620 * scale;
      this.add("dot", x, y, Math.cos(a) * sp, Math.sin(a) * sp - 160, rand(0.6, 1.1), rand(4, 9),
               choice([[40, 40, 50], [90, 90, 100], [255, 170, 60]]), { gravity: 800 });
    }
    for (let i = 0; i < Math.floor(9 * scale) + 3; i++) {
      this.add("smoke", x + rand(-30, 30), y + rand(-20, 20), rand(-50, 50), rand(-110, -30), rand(1.0, 1.7),
               rand(60, 110) * scale, [60, 60, 70]);
    }
    this.ring(x, y, [255, 200, 100], 280 * scale, 0.55);
    this.ring(x, y, [255, 255, 255], 170 * scale, 0.35);
  }

  confetti(x, y, n = 60, speed = 520, up = true) {
    for (let i = 0; i < n; i++) {
      const a = up ? rand(-PI, 0) : rand(0, 6.28), sp = rand(0.3, 1.0) * speed;
      this.add("confetti", x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(1.8, 3.0), rand(9, 15),
               choice(CONFETTI), { gravity: 520, drag: 0.7, spin: rand(-9, 9) });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.vy += p.gravity * dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
    this.items = this.items.filter(p => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.items) {
      const u = p.age / p.life;
      if (p.kind === "glow") {
        addGlow(ctx, p.x, p.y, Math.max(p.size * (1 - u * 0.5), 4), p.color, 1.3, 1 - u);
      } else if (p.kind === "dot") {
        fillCircle(ctx, p.color, p.x, p.y, Math.max(p.size * (1 - u * 0.6), 1));
      } else if (p.kind === "star") {
        const s = p.size * (1 - u * 0.6);
        fillPoly(ctx, p.color, starPoints(p.x, p.y, s, s * 0.45, p.angle));
      } else if (p.kind === "confetti") {
        const s = p.size * (1 - Math.max(0, (u - 0.8) / 0.2));
        const w = s, h = s * 0.6 * Math.abs(Math.cos(p.angle * 0.9)) + 1;
        const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
        fillPoly(ctx, p.color, [[-w, -h], [w, -h], [w, h], [-w, h]].map(([dx, dy]) => [p.x + dx * ca - dy * sa, p.y + dx * sa + dy * ca]));
      } else if (p.kind === "smoke") {
        const size = Math.floor(p.size * (0.5 + u) / 8) * 8 + 8;
        drawShadow(ctx, softShadow(size, size, 120), p.x - size / 2, p.y - size / 2, 1 - u);
      } else if (p.kind === "dust") {
        ctx.globalAlpha = (1 - u) * 0.75;
        fillCircle(ctx, p.color, p.x, p.y, p.size * (0.6 + u));
        ctx.globalAlpha = 1;
      } else if (p.kind === "ring") {
        const r = p.size * easeOut(u);
        if (r > 4) {
          const k = 1 - u;
          const lw = Math.max(10 * k, 2);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = k;
          strokeCircle(ctx, p.color, p.x, p.y, r - lw / 2, lw);
          ctx.restore();
        }
      }
    }
  }
}

const FLOAT_STYLES = {
  gold: { size: 54, top: [255, 250, 170], bottom: [255, 170, 30], outline: [0, 0, 0] },
  combo: { size: 64, top: [255, 240, 130], bottom: [255, 70, 140], outline: [50, 0, 30] },
  close: { size: 44, top: [200, 255, 255], bottom: [40, 170, 255], outline: [0, 20, 60] },
  power: { size: 50, top: [230, 255, 190], bottom: [60, 200, 90], outline: [0, 50, 10] },
};

/** A '+1' that floats up and fades away. */
class FloatText {
  constructor(text, x, y, coin = false, style = "gold") {
    this.text = text; this.x = x; this.y = y;
    this.coin = coin;
    this.style = style;                    // gold / combo / close / power
    this.age = 0;
    this.life = style === "gold" ? 0.9 : 1.3;
  }
}


// =============================================================================
//  THE DINOSAUR CHARACTER  (position, dragging, animation state)
// =============================================================================
const HIT_CIRCLES = [[98, 100 + DINO_PAD, 46], [164, 38 + DINO_PAD, 32], [84, 138 + DINO_PAD, 26], [40, 104 + DINO_PAD, 20]];
const DEAD_OFF = (DINO_FOOT - DINO_PAD) - DINO_H / 2;   // where the flipped-over dinosaur sits   // body, head, legs, tail (in the dino picture)

// Keyboard: which move keys are held down right now (WASD + arrow keys).
const KEYS_DOWN = new Set();
const KEY_SPEED = 720;                     // how fast the dinosaur moves with the keyboard (pixels per second)
const JOY_SPEED = 720;                     // top speed with the on-screen joystick (phones and tablets)
const JOY_R = 120;                         // size of the joystick ring
const JOY_HOME = [180, 540];               // where the joystick waits when no finger is down
const keyHeld = (...names) => names.some(n => KEYS_DOWN.has(n));

class Dino {
  constructor() { this.reset(); }

  reset() {
    this.x = DINO_START_X + DINO_W / 2;     // centre of the picture
    this.y = STAND_Y;                       // feet
    this.facing = 1;
    this.held = false;
    this.stick = null;                      // joystick direction [x, y], each from -1 to 1
    this.grab = [0, 0];
    this.speed = 0;
    this.vxs = 0;
    this.phase = 0;
    this.blink = 0;
    this.blinkTimer = rand(1.0, 3.0);
    this.chomp = 0;
    this.anticipate = 0;
    this.squashT = 99;
    this.state = "alive";                   // alive / dead / cheer
    this.deadT = 0;
    this.cheerT = 0;
  }

  airborne() { return this.y < STAND_Y - 8; }

  /** Where the dinosaur can be touched, in screen coordinates. */
  circles() {
    const left = this.x - DINO_W / 2, top = this.y - DINO_FOOT;
    return HIT_CIRCLES.map(([cx, cy, r]) => [left + (this.facing < 0 ? DINO_W - cx : cx), top + cy, r]);
  }

  tryGrab(pos) {
    if (this.state !== "alive") return false;
    for (const [cx, cy, r] of this.circles()) {
      if (Math.hypot(pos[0] - cx, pos[1] - cy) < r + 16) {
        this.held = true;
        this.grab = [pos[0] - this.x, pos[1] - this.y];
        return true;
      }
    }
    return false;
  }

  eat() {
    this.chomp = 0.32;
    this.squashT = 0;
  }

  die() {
    this.state = "dead";
    this.deadT = 0;
    this.held = false;
  }

  cheer() {
    this.state = "cheer";
    this.cheerT = 0;
    this.held = false;
  }

  update(dt, mouse) {
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 0.13;
      this.blinkTimer = rand(2.0, 4.5);
    }
    if (this.blink > 0) this.blink -= dt;
    this.chomp = Math.max(0, this.chomp - dt);
    this.squashT += dt;
    if (this.state === "alive") {
      const ox = this.x, oy = this.y;
      // keyboard: W/A/S/D or the arrow keys move the dinosaur
      let kx = (keyHeld("d", "arrowright") ? 1 : 0) - (keyHeld("a", "arrowleft") ? 1 : 0);
      let ky = (keyHeld("s", "arrowdown") ? 1 : 0) - (keyHeld("w", "arrowup") ? 1 : 0);
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);       // diagonal moves are not faster
        this.held = false;                    // the keyboard takes over from the mouse
        this.x = clamp(this.x + (kx / len) * KEY_SPEED * dt, 70, W - 70);
        this.y = clamp(this.y + (ky / len) * KEY_SPEED * dt, 190, H - 8);
      }
      // joystick: push a little to go slowly, push far to go fast
      if (this.stick && kx === 0 && ky === 0) {
        this.x = clamp(this.x + this.stick[0] * JOY_SPEED * dt, 70, W - 70);
        this.y = clamp(this.y + this.stick[1] * JOY_SPEED * dt, 190, H - 8);
      }
      if (this.held) {
        const tx = clamp(mouse[0] - this.grab[0], 70, W - 70);
        const ty = clamp(mouse[1] - this.grab[1], 190, H - 8);
        const k = 1 - Math.exp(-dt * 30);
        this.x += (tx - this.x) * k;
        this.y += (ty - this.y) * k;
      }
      const vx = (this.x - ox) / Math.max(dt, 1e-4);
      const vy = (this.y - oy) / Math.max(dt, 1e-4);
      this.speed += (Math.hypot(vx, vy * 0.6) - this.speed) * Math.min(1, dt * 10);
      this.vxs += (vx - this.vxs) * Math.min(1, dt * 8);
      if (Math.abs(this.vxs) > 70) this.facing = this.vxs > 0 ? 1 : -1;
      this.phase += this.speed * dt * 0.06;
    } else if (this.state === "dead") {
      this.deadT += dt;
    } else {
      this.cheerT += dt;
    }
  }

  draw(ctx, t, scale = 1, skin = "dino") {
    const alive = this.state === "alive";
    const run = alive && !this.airborne() && this.speed > 45;
    const dangle = this.state === "dead" || (alive && this.airborne());
    let mouth = this.anticipate;
    if (this.chomp > 0) mouth = Math.max(mouth, Math.sin((1 - this.chomp / 0.32) * PI));
    if (this.state === "cheer") mouth = 0.7;
    const img = renderDino(t, run, this.phase, this.blink > 0, mouth, this.state === "dead", dangle, skin);
    let sx = 1, sy = 1, hop = 0;
    if (alive && this.squashT < 0.6) {
      const s = Math.exp(-9 * this.squashT) * Math.sin(this.squashT * 28) * 0.13;
      sx = 1 + s * 0.9;
      sy = 1 - s;
    } else if (this.state === "dead") {
      const p = clamp(this.deadT / 0.5, 0, 1);
      sy = Math.cos(p * PI);                    // 1 -> -1 : the dino flips over onto its back
      hop = Math.sin(p * PI) * 80 * scale;
      if (p >= 1) {
        const b = this.deadT - 0.5;
        hop = Math.abs(Math.sin(b * 9)) * 18 * Math.exp(-b * 4) * scale;
      }
    } else if (this.state === "cheer") {
      hop = Math.abs(Math.sin(this.cheerT * 7)) * 28 * scale;
    }
    const w = Math.max(DINO_W * scale * sx, 2);
    const h = Math.max(DINO_H * scale * Math.max(Math.abs(sy), 0.04), 2);
    const top = this.state === "dead"
      ? this.y - DEAD_OFF * scale - hop - h / 2
      : this.y - DINO_FOOT * scale * Math.max(Math.abs(sy), 0.04) - hop;
    ctx.save();
    ctx.translate(this.x, top + h / 2);
    ctx.scale(this.facing < 0 ? -1 : 1, sy < 0 ? -1 : 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}


// =============================================================================
//  BUTTONS
// =============================================================================
const CLICK_STEPS_TIME = 0.55;   // seconds the click animation lasts before the button does its job

// Colour themes for the big rectangle buttons.
const BTN_BLUE = { top: [255, 255, 255], bottom: [174, 212, 255], rim: [96, 156, 255], text: [[112, 186, 255], [16, 66, 214]], outline: [0, 0, 0] };
const BTN_GREEN = { top: [200, 255, 170], bottom: [44, 190, 80], rim: [160, 245, 150], text: [[255, 255, 255], [226, 255, 226]], outline: [8, 64, 24] };
const BTN_ORANGE = { top: [255, 238, 150], bottom: [255, 146, 36], rim: [255, 214, 130], text: [[255, 255, 255], [255, 240, 222]], outline: [112, 40, 0] };

function makeHomeIcon(size) {
  const pen = new Pen(size, size);
  const s = size;
  const house = [[0.5 * s, 0.1 * s], [0.93 * s, 0.5 * s], [0.8 * s, 0.5 * s], [0.8 * s, 0.9 * s], [0.2 * s, 0.9 * s],
                 [0.2 * s, 0.5 * s], [0.07 * s, 0.5 * s]];
  pen.polyOutline([255, 255, 255], house, [0, 0, 0], 0.07 * s);
  pen.polyOutline([255, 150, 40], [[0.41 * s, 0.9 * s], [0.41 * s, 0.6 * s], [0.59 * s, 0.6 * s], [0.59 * s, 0.9 * s]], [0, 0, 0], 0.04 * s);
  return pen.finish();
}

function makeButtonSurface(w, h, label, size, icon, theme = BTN_BLUE) {
  const panel = makePanel(w, h, Math.floor(h * 0.30), theme.top, theme.bottom, [0, 0, 0], 5, theme.rim);
  const ctx = panel.getContext("2d");
  const gap = 14;
  let iconS = null;
  if (icon === "play") iconS = makePlayIcon(Math.floor(h * 0.56));
  else if (icon === "restart") iconS = makeRestartIcon(Math.floor(h * 0.56));
  else if (icon === "resume") iconS = makePlayIcon(Math.floor(h * 0.56), [255, 255, 255], null);
  else if (icon === "home") iconS = makeHomeIcon(Math.floor(h * 0.6));
  const iconW = iconS ? iconS.width + gap : 0;
  let text;
  while (true) {                            // make the text smaller until icon + text fit inside the button
    text = fancyText(label, "title", size, theme.text[0], theme.text[1], { outline: theme.outline, outlinePx: 4, shadow: [0, 3], shadowAlpha: 70 });
    if (text.width + iconW <= w - 90 || size <= 24) break;
    size -= 4;
  }
  let x = Math.floor((w - (text.width + iconW)) / 2);
  if (iconS) {
    ctx.drawImage(iconS, x, Math.floor((h - iconS.height) / 2) - 2);
    x += iconW;
  }
  ctx.drawImage(text, x, Math.floor((h - text.height) / 2) - 3);
  return panel;
}

/** A glossy button: breathes, glows when the mouse is over it, squashes and springs back when clicked. */
class Button {
  constructor(cx, cy, w, h, label, size, icon, onPress = null, onDone = null, theme = BTN_BLUE, delay = CLICK_STEPS_TIME) {
    this.cx = cx; this.cy = cy; this.w = w; this.h = h;
    this.base = makeButtonSurface(w, h, label, size, icon, theme);
    this.delay = delay;                    // seconds of click animation before onDone runs
    this.frame = makeCanvas(w, h);         // re-used every frame for the shiny streak
    this.streak = makeCanvas(w, h);
    this.onPress = onPress;
    this.onDone = onDone;
    this.visible = false;
    this.hover = 0;
    this.pressT = null;
    this.appearT = 1;
    this.t = rand(0, 6);
  }

  show() {
    this.visible = true;
    this.pressT = null;
    this.appearT = 0;
  }

  hide() {
    this.visible = false;
    this.pressT = null;
  }

  busy() { return this.pressT !== null; }

  contains(pos) { return Math.abs(pos[0] - this.cx) <= this.w / 2 && Math.abs(pos[1] - this.cy) <= this.h / 2; }

  click(pos) {
    if (this.visible && !this.busy() && this.appearT > 0.6 && this.contains(pos)) {
      this.pressT = 0;
      if (this.onPress) this.onPress(this);
      return true;
    }
    return false;
  }

  scale() {
    let s = 1 + 0.02 * Math.sin(this.t * 3) + 0.07 * this.hover;
    if (this.appearT < 1) s *= easeOutBack(this.appearT, 2.2);
    if (this.pressT !== null) {
      const p = this.pressT;
      if (p < 0.1) {
        s *= 1 - 0.14 * easeOut(p / 0.1);                                  // pushed in
      } else {
        const q = p - 0.1;
        s *= 1 - 0.14 * Math.exp(-7 * q) * Math.cos(14 * q);               // springs back with a wobble
      }
    }
    return s;
  }

  update(dt, mouse) {
    this.t += dt;
    if (this.appearT < 1) this.appearT = Math.min(1, this.appearT + dt / 0.5);
    const target = (this.visible && !this.busy() && this.contains(mouse)) ? 1 : 0;
    this.hover += (target - this.hover) * Math.min(1, dt * 14);
    if (this.pressT !== null) {
      this.pressT += dt;
      if (this.pressT >= this.delay) {
        this.pressT = null;
        if (this.onDone) this.onDone();
      }
    }
  }

  draw(ctx) {
    if (!this.visible) return;
    const s = this.scale();
    if (s <= 0.03) return;
    const w = Math.max(this.w * s, 2), h = Math.max(this.h * s, 2);
    let img = this.base;
    const sweep = mod(this.t * 0.6, 2.2);   // a shiny streak sweeps across now and then
    if (sweep < 1) {
      const sx = lerp(-this.w * 0.3, this.w * 1.1, sweep);
      const st = this.streak.getContext("2d");
      st.clearRect(0, 0, this.w, this.h);
      fillPoly(st, [255, 255, 255, 130], [[sx + this.w * 0.10, 0], [sx + this.w * 0.24, 0], [sx + this.w * 0.14, this.h], [sx, this.h]]);
      st.globalCompositeOperation = "destination-in";   // keep the streak inside the button
      st.drawImage(this.base, 0, 0);
      st.globalCompositeOperation = "source-over";
      const fr = this.frame.getContext("2d");
      fr.clearRect(0, 0, this.w, this.h);
      fr.drawImage(this.base, 0, 0);
      fr.drawImage(this.streak, 0, 0);
      img = this.frame;
    }
    const shadow = softShadow(Math.floor(w * 0.92 / 8) * 8, Math.floor(h * 0.55 / 8) * 8, 150);
    ctx.drawImage(shadow, this.cx - shadow.width / 2, this.cy + h * 0.28);
    if (this.hover > 0.03) {
      addGlow(ctx, this.cx, this.cy, Math.max(w, h) * 0.75, [120, 190, 255], 1.6, 0.55 * this.hover);
    }
    ctx.drawImage(img, this.cx - w / 2, this.cy - h / 2, w, h);
    if (this.pressT !== null && this.pressT < 0.25) {    // flashes brighter when pressed
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.25;
      ctx.drawImage(img, this.cx - w / 2, this.cy - h / 2, w, h);
      ctx.restore();
    }
  }
}

/** Big text that pops onto the screen ('LEVEL 2', 'GAME OVER', 'YOU WIN!'). */
class Banner {
  constructor(text, sub, top, bottom, hold = null, rays = true, cy = 300) {
    this.text = text; this.sub = sub; this.top = top; this.bottom = bottom;
    this.hold = hold; this.rays = rays; this.t = 0; this.cy = cy;
  }
}

const GOLD = [[255, 246, 160], [255, 168, 28]];
const RED = [[255, 160, 150], [226, 38, 60]];
const LEVEL_TIPS = { 1: "Catch the fruit - dodge the bombs!", 2: "The fruit falls faster!", 3: "Tricky fruit - and SHIELDS appear!" };

function drawBar(ctx, x, y, w, h, frac, c1, c2, ticks = []) {
  roundRectPath(ctx, x - 3, y - 3, w + 6, h + 6, h / 2 + 3);
  ctx.fillStyle = "#000";
  ctx.fill();
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = paint([30, 46, 100]);
  ctx.fill();
  let fw = w * clamp(frac, 0, 1);
  if (fw > 0) {
    fw = Math.max(fw, h);
    roundRectPath(ctx, x, y, fw, h, h / 2);
    ctx.fillStyle = paint(c2);
    ctx.fill();
    roundRectPath(ctx, x, y, fw, h * 0.62, h / 2);
    ctx.fillStyle = paint(c1);
    ctx.fill();
    roundRectPath(ctx, x + h * 0.4, y + h * 0.14, Math.max(fw - h * 0.8, 1), Math.max(h * 0.22, 1), 3);
    ctx.fillStyle = paint(lerpColor(c1, [255, 255, 255], 0.55));
    ctx.fill();
  }
  for (const tk of ticks) {
    const tx = x + Math.floor(w * tk);
    drawLine(ctx, [255, 255, 255], [tx, y - 1], [tx, y + h], 2);
  }
}


// =============================================================================
//  FULL SCREEN  (the browser's own full screen mode)
// =============================================================================
function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

function setFullscreen(on) {
  try {
    if (on && !isFullscreen()) {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        const p = req.call(el);
        if (p && p.catch) p.catch(() => {});
      }
    } else if (!on && isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        const p = exit.call(document);
        if (p && p.catch) p.catch(() => {});
      }
    }
  } catch (e) { /* some phones (iPhone) do not allow full screen for web pages - that's OK */ }
}


// =============================================================================
//  OCTAGON BUTTONS, THE SKINS WINDOW AND THE PAUSE MENU
// =============================================================================
const OCT_BLUE = { name: "blue", top: [255, 255, 255], bottom: [174, 212, 255], rim: [96, 156, 255] };
const OCT_RED = { name: "red", top: [255, 164, 152], bottom: [222, 36, 58], rim: [255, 204, 194] };
const WIN_FILL = [62, 36, 112];          // window colour (the purple of the home screen sky)

function octagonPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = PI / 8 + i * PI / 4;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

const octCache = new Map();
/** A glossy octagon with a black outline (same style as the other buttons). */
function makeOctagon(r, theme) {
  const key = r + "|" + theme.name;
  let c = octCache.get(key);
  if (c) return c;
  const size = Math.ceil(r * 2 + 4), m = size / 2;
  c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.lineJoin = "round";
  fillPoly(ctx, [0, 0, 0], octagonPoints(m, m, r));
  ctx.fillStyle = linearGradient(ctx, 0, m - r, 0, m + r, [[0, theme.top], [1, theme.bottom]]);
  pathPoly(ctx, octagonPoints(m, m, r - 5));
  ctx.fill();
  ctx.strokeStyle = paint(theme.rim);
  ctx.lineWidth = 3;
  pathPoly(ctx, octagonPoints(m, m, r - 6.5));
  ctx.stroke();
  ctx.save();
  pathPoly(ctx, octagonPoints(m, m, r - 9));
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(0, 0, size, m - r * 0.12);
  ctx.restore();
  octCache.set(key, c);
  return c;
}

function blueFill(ctx, y0, y1) {
  return linearGradient(ctx, 0, y0, 0, y1, [[0, [112, 186, 255]], [1, [16, 66, 214]]]);
}

function arrowIcon(dir) {
  return (ctx, x, y, r) => {
    const s = r * 0.4;
    const pts = [[x - s * 0.55 * dir, y - s], [x + s * 0.85 * dir, y], [x - s * 0.55 * dir, y + s]];
    ctx.lineJoin = "round";
    pathPoly(ctx, pts);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = r * 0.17;
    ctx.stroke();
    ctx.fillStyle = blueFill(ctx, y - s, y + s);
    ctx.fill();
  };
}

function pauseIcon(ctx, x, y, r) {
  const bw = r * 0.24, bh = r * 0.86, gap = r * 0.18;
  for (const dx of [-1, 1]) {
    const bx = x + dx * (gap / 2 + bw / 2) - bw / 2;
    roundRectPath(ctx, bx, y - bh / 2, bw, bh, bw * 0.3);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = r * 0.13;
    ctx.stroke();
    ctx.fillStyle = blueFill(ctx, y - bh / 2, y + bh / 2);
    ctx.fill();
  }
}

function closeIcon(ctx, x, y, r) {
  const s = r * 0.34;
  for (const [w, col] of [[r * 0.44, "#000"], [r * 0.25, "#fff"]]) {
    drawLine(ctx, col, [x - s, y - s], [x + s, y + s], w);
    drawLine(ctx, col, [x - s, y + s], [x + s, y - s], w);
  }
}

/** A small octagon button: glows when the mouse is over it and springs when pressed. */
class OctButton {
  constructor(cx, cy, r, icon, onPress, theme = OCT_BLUE) {
    this.cx = cx; this.cy = cy; this.r = r;
    this.icon = icon;
    this.onPress = onPress;
    this.theme = theme;
    this.visible = true;
    this.enabled = true;
    this.hover = 0;
    this.pressT = null;
  }

  contains(pos) { return Math.hypot(pos[0] - this.cx, pos[1] - this.cy) <= this.r + 4; }

  click(pos) {
    if (!this.visible || !this.enabled || !this.contains(pos)) return false;
    this.pressT = 0;
    if (this.onPress) this.onPress(this);
    return true;
  }

  update(dt, mouse) {
    const target = this.visible && this.enabled && this.contains(mouse) ? 1 : 0;
    this.hover += (target - this.hover) * Math.min(1, dt * 14);
    if (this.pressT !== null) {
      this.pressT += dt;
      if (this.pressT > 0.6) this.pressT = null;
    }
  }

  scale() {
    let s = 1 + 0.09 * this.hover;
    if (this.pressT !== null) {
      const p = this.pressT;
      s *= p < 0.08 ? 1 - 0.18 * easeOut(p / 0.08) : 1 - 0.18 * Math.exp(-8 * (p - 0.08)) * Math.cos(16 * (p - 0.08));
    }
    return s;
  }

  draw(ctx) {
    if (!this.visible) return;
    const s = this.scale();
    if (!this.enabled) ctx.globalAlpha = 0.4;
    const sw = Math.floor(this.r * 1.8 / 8) * 8;
    ctx.drawImage(softShadow(sw, Math.floor(sw * 0.3 / 4) * 4 + 4, 140), this.cx - sw / 2, this.cy + this.r * 0.66 * s);
    if (this.hover > 0.03) addGlow(ctx, this.cx, this.cy, this.r * 2.2 * s, [120, 190, 255], 1.6, 0.6 * this.hover);
    drawCentered(ctx, makeOctagon(this.r, this.theme), this.cx, this.cy, s);
    this.icon(ctx, this.cx, this.cy, this.r * s);
    ctx.globalAlpha = 1;
  }
}

const panelCache = new Map();
/** A big rounded window in the home-screen purple, with a black outline. */
function makeWindowPanel(w, h) {
  const key = w + "x" + h;
  let c = panelCache.get(key);
  if (c) return c;
  c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  roundRectPath(ctx, 0, 0, w, h, 34);
  ctx.fillStyle = "#000";
  ctx.fill();
  roundRectPath(ctx, 6, 6, w - 12, h - 12, 29);
  ctx.fillStyle = paint(WIN_FILL);
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, 6, 6, w - 12, h - 12, 29);
  ctx.clip();
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, 150, [[0, [255, 255, 255, 46]], [1, [255, 255, 255, 0]]]);
  ctx.fillRect(0, 0, w, 150);
  const rng = makeRng(w + h);
  for (let i = 0; i < 30; i++) {           // faint twinkles
    fillPoly(ctx, [255, 236, 170, 46], starPoints(rng.uniform(20, w - 20), rng.uniform(20, h - 20), rng.uniform(3, 7), rng.uniform(1.2, 2.5), 0, 4));
  }
  ctx.restore();
  roundRectPath(ctx, 9.5, 9.5, w - 19, h - 19, 26);
  ctx.strokeStyle = paint([156, 110, 226]);
  ctx.lineWidth = 4;
  ctx.stroke();
  panelCache.set(key, c);
  return c;
}

const cardCache = new Map();
/** The colourful card behind each skin. */
function makeSkinCard(skin, w, h) {
  const ckey = skin.id + "|" + h;
  let c = cardCache.get(ckey);
  if (c) return c;
  c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  roundRectPath(ctx, 0, 0, w, h, 24);
  ctx.fillStyle = "#000";
  ctx.fill();
  roundRectPath(ctx, 4, 4, w - 8, h - 8, 20);
  ctx.fillStyle = linearGradient(ctx, 0, 4, 0, h - 4, [[0, skin.card[0]], [1, skin.card[1]]]);
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, 4, 4, w - 8, h - 8, 20);
  ctx.clip();
  const cx = w / 2, cy = h * 0.55;
  for (let i = 0; i < 12; i++) {           // light rays
    const a0 = i * TAU / 12, a1 = a0 + TAU / 24;
    fillPoly(ctx, [255, 255, 255, 36], [[cx, cy], [cx + Math.cos(a0) * h, cy + Math.sin(a0) * h], [cx + Math.cos(a1) * h, cy + Math.sin(a1) * h]]);
  }
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.72);
  g.addColorStop(0, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(0, 0, w, h * 0.17);
  ctx.restore();
  roundRectPath(ctx, 6.5, 6.5, w - 13, h - 13, 18);
  ctx.strokeStyle = paint(lerpColor(skin.card[0], [255, 255, 255], 0.55));
  ctx.lineWidth = 3;
  ctx.stroke();
  fillEllipse(ctx, [0, 0, 0, 60], w / 2, h - 32, 76, 14);     // little stage under the dinosaur
  fillEllipse(ctx, [255, 255, 255, 80], w / 2, h - 35, 66, 9);
  cardCache.set(ckey, c);
  return c;
}

const nameCache = new Map();
/** The name button under a card.  on = equipped (green). */
function makeNameBox(name, w, h, on, special = false) {
  const key = name + "|" + on + "|" + special;
  let c = nameCache.get(key);
  if (c) return c;
  c = on ? makePanel(w, h, 18, [180, 255, 150], [30, 172, 66], [0, 0, 0], 4, [214, 255, 200])
     : special ? makePanel(w, h, 18, [255, 156, 238], [136, 46, 218], [0, 0, 0], 4, [255, 210, 252])
     : makePanel(w, h, 18, [255, 255, 255], [186, 218, 255], [0, 0, 0], 4, [96, 156, 255]);
  const ctx = c.getContext("2d");
  let size = 34, img;
  while (true) {
    img = special ? fancyText(name, "title", size, [255, 252, 196], [255, 186, 36], { outline: [70, 10, 70], outlinePx: 3, shadow: [0, 2], shadowAlpha: 80 })
        : on ? fancyText(name, "title", size, [255, 255, 255], [226, 255, 226], { outline: [8, 70, 24], outlinePx: 3, shadow: [0, 2], shadowAlpha: 70 })
             : fancyText(name, "title", size, [112, 186, 255], [16, 66, 214], { outlinePx: 3, shadow: [0, 2], shadowAlpha: 60 });
    if (img.width <= w - 22 || size <= 18) break;
    size -= 2;
  }
  ctx.drawImage(img, Math.round((w - img.width) / 2), Math.round((h - img.height) / 2) - 1);
  nameCache.set(key, c);
  return c;
}

function drawCheckBadge(ctx, x, y, r) {
  fillCircle(ctx, [0, 0, 0], x, y, r + 3);
  fillCircle(ctx, [52, 196, 84], x, y, r);
  fillCircle(ctx, [150, 240, 150], x - r * 0.2, y - r * 0.35, r * 0.4);
  ctx.lineJoin = "round";
  strokePolyline(ctx, [0, 0, 0], [[x - r * 0.48, y + r * 0.02], [x - r * 0.12, y + r * 0.4], [x + r * 0.5, y - r * 0.35]], r * 0.46);
  strokePolyline(ctx, [255, 255, 255], [[x - r * 0.48, y + r * 0.02], [x - r * 0.12, y + r * 0.4], [x + r * 0.5, y - r * 0.35]], r * 0.26);
}

const priceCache = new Map();
/** The price under a SHOP item: 20 (coin). Red when you do not have enough coins. */
function makePriceBox(price, w, h, can) {
  const key = price + "|" + w + "|" + can;
  let c = priceCache.get(key);
  if (c) return c;
  c = can ? makePanel(w, h, 16, [255, 255, 255], [186, 218, 255], [0, 0, 0], 4, [96, 156, 255])
          : makePanel(w, h, 16, [255, 238, 238], [255, 172, 172], [0, 0, 0], 4, [255, 132, 132]);
  const ctx = c.getContext("2d");
  const txt = fancyText(String(price), "title", 32, can ? [112, 186, 255] : [255, 120, 120], can ? [16, 66, 214] : [196, 18, 40],
                        { outlinePx: 3, shadow: [0, 2], shadowAlpha: 60 });
  const coin = makeCoin(15);
  const total = txt.width + 6 + coin.width;
  const x0 = Math.round((w - total) / 2);
  ctx.drawImage(txt, x0, Math.round((h - txt.height) / 2) - 1);
  ctx.drawImage(coin, x0 + txt.width + 6, Math.round((h - coin.height) / 2));
  priceCache.set(key, c);
  return c;
}

/** The card background (with glows for the equipped / special ones). */
function drawCardBase(ctx, it, x, y, w, h, on, t, baseY) {
  ctx.drawImage(softShadow(184, 36, 130), x + 8, baseY + h - 22);
  if (it.special) addGlow(ctx, x + w / 2, y + h / 2, 176 + 14 * Math.sin(t * 3), [150, 100, 20], 1.5, 0.9);
  if (on) addGlow(ctx, x + w / 2, y + h / 2, 180, [50, 140, 60], 1.6, 0.9);
  ctx.drawImage(makeSkinCard(it, w, h), x, y);
  if (it.special) {                        // shiny gold frame
    roundRectPath(ctx, x - 2, y - 2, w + 4, h + 4, 25);
    ctx.strokeStyle = paint(lerpColor([255, 190, 40], [255, 255, 200], 0.5 + 0.5 * Math.sin(t * 4)));
    ctx.lineWidth = 4;
    ctx.stroke();
    for (const [fx, fy, ph] of [[0.1, 0.06, 0], [0.92, 0.2, 2], [0.12, 0.7, 4]]) {
      const k = 0.5 + 0.5 * Math.sin(t * 3 + ph);
      fillPoly(ctx, [255, 250, 200], starPoints(x + fx * w, y + fy * h, 9 * k + 3, 2.4 * k + 1, t * 0.6 + ph, 4));
    }
  }
  if (on) {
    roundRectPath(ctx, x - 3, y - 3, w + 6, h + 6, 26);
    ctx.strokeStyle = paint([110, 255, 130]);
    ctx.lineWidth = 5;
    ctx.stroke();
  }
}

/** The dinosaur (or the fruits) standing on a card. */
function drawItemArt(ctx, it, x, y, w, h, t, i, hop, assets) {
  if (it.kind === "skin") {
    const tq = Math.floor((t + i * 0.37) * 8) / 8 + 0.001;
    const blink = mod(t * 0.8 + i * 1.3, 4) < 0.14;
    const img = renderDino(tq, false, 0, blink, 0, false, false, it.id);
    const sc = h < 270 ? 0.84 : 0.9;
    const feet = y + h - 34 - hop;
    ctx.drawImage(img, x + w / 2 - DINO_W * sc / 2 - 5, feet - DINO_FOOT * sc, DINO_W * sc, DINO_H * sc);
  } else {
    const art = assets.setArt[it.id];
    const sc = (w - 16) / art.width;
    drawCentered(ctx, art, x + w / 2, y + h * 0.54 + Math.sin(t * 2.2 + i) * 4 - hop, sc);
  }
}

/** A name box; special names glow. */
function drawNameBox(ctx, it, cx, cy, w, h, on, sc, t) {
  const box = makeNameBox(it.name, w, h, on, it.special);
  if (it.special) addGlow(ctx, cx, cy, 120 + 10 * Math.sin(t * 4), [170, 60, 160], 1.4, 0.75 + 0.25 * Math.sin(t * 4));
  drawCentered(ctx, box, cx, cy, sc);
  if (it.special) {                        // a shimmer that pulses over the name
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.18 + 0.18 * Math.sin(t * 4);
    drawCentered(ctx, box, cx, cy, sc);
    ctx.restore();
  }
}

/** A window with a row of cards that scroll left and right (used for SKINS and SHOP). */
class CardWindow {
  constructor(game, title, cardH, extraH) {
    this.game = game;
    this.title = title;
    this.isOpen = false;
    this.closing = false;
    this.anim = 0;
    this.t = 0;
    this.w = 1080;
    this.h = 580;
    this.cx = W / 2;
    this.cy = H / 2 + 10;
    this.left = this.cx - this.w / 2;
    this.top = this.cy - this.h / 2;
    this.cardW = 200;
    this.cardH = cardH;
    this.gap = 26;                         // space between the cards
    this.step = this.cardW + this.gap;
    this.viewX = this.left + 100;          // the part of the window where cards are shown
    this.viewW = this.w - 200;
    this.cardsY = this.top + 104;
    this.nameY = this.cardsY + this.cardH + 14;
    this.nameH = 56;
    this.rowsBottom = this.nameY + this.nameH + extraH;
    this.hint = "";
    this.items = [];
    this.contentW = 0;
    this.maxScroll = 0;
    this.offset = 0;
    this.scroll = 0;
    this.target = 0;
    this.drag = null;
    this.wheelSnap = 0;
    this.state = new Map();                // per card: hover, pop, shake, position, disappearing
    this.toastText = null;
    this.toastGood = true;
    this.toastT = 0;
    const midY = this.cardsY + (this.rowsBottom - this.cardsY) / 2;
    this.leftBtn = new OctButton(this.left + 50, midY, 34, arrowIcon(-1), () => this.nudge(-1));
    this.rightBtn = new OctButton(this.left + this.w - 50, midY, 34, arrowIcon(1), () => this.nudge(1));
    this.closeBtn = new OctButton(this.left + this.w - 46, this.top + 46, 30, closeIcon, () => this.close(), OCT_RED);
    this.panel = makeWindowPanel(this.w, this.h);
    this.fx = new Effects();
  }

  // ---- filled in by the SKINS and SHOP windows ----
  buildItems() { return []; }
  focusIndex() { return 0; }
  tap(i) {}
  drawCard(ctx, i, x) {}
  drawHeader(ctx) {}
  drawEmpty(ctx) {}

  st(it) {
    const k = it.kind + ":" + it.id;
    let s = this.state.get(k);
    if (!s) {
      s = { hov: 0, pop: 9, shake: 9, x: null, gone: null };
      this.state.set(k, s);
    }
    return s;
  }

  slotX(i) { return this.viewX + this.offset + i * this.step; }

  refresh() {
    this.items = this.buildItems();
    this.contentW = Math.max(0, this.items.length * this.step - this.gap);
    this.maxScroll = Math.max(0, this.contentW - this.viewW);
    this.offset = this.contentW < this.viewW ? (this.viewW - this.contentW) / 2 : 0;   // few cards: centre them
    this.target = clamp(this.target, 0, this.maxScroll);
    this.items.forEach((it, i) => {
      const s = this.st(it);
      if (s.x === null) s.x = this.slotX(i);
    });
  }

  open() {
    this.isOpen = true;
    this.closing = false;
    this.anim = 0;
    this.drag = null;
    this.toastText = null;
    this.fx.clear();
    this.state.clear();
    this.refresh();
    const i = Math.max(0, this.focusIndex());
    this.target = this.scroll = clamp(i * this.step - (this.viewW - this.cardW) / 2, 0, this.maxScroll);
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.drag = null;
    this.game.audio.play("click");
  }

  ready() { return this.isOpen && !this.closing && this.anim > 0.75; }

  snap() { this.target = clamp(Math.round(this.target / this.step) * this.step, 0, this.maxScroll); }

  nudge(dir) {
    this.game.audio.play("click");
    const at = Math.round(this.target / this.step);
    this.target = clamp((at + dir) * this.step, 0, this.maxScroll);
  }

  wheel(d) {
    if (!this.ready() || this.maxScroll <= 0) return;
    this.target = clamp(this.target + d, 0, this.maxScroll);
    this.wheelSnap = 0.25;
  }

  toast(text, good = true) {
    this.toastText = text;
    this.toastGood = good;
    this.toastT = 0;
  }

  bringIntoView(i) {
    const L = this.offset + i * this.step;
    if (L < this.target) this.target = clamp(L, 0, this.maxScroll);
    else if (L + this.cardW > this.target + this.viewW) this.target = clamp(L + this.cardW - this.viewW, 0, this.maxScroll);
  }

  cardCenterX(i) { return this.st(this.items[i]).x - this.scroll + this.cardW / 2; }

  cardAt(pos) {
    const [x, y] = pos;
    if (x < this.viewX - 8 || x > this.viewX + this.viewW + 8 || y < this.cardsY - 10 || y > this.rowsBottom + 6) return -1;
    for (let i = 0; i < this.items.length; i++) {
      const s = this.st(this.items[i]);
      const cx = s.x - this.scroll;
      if (s.gone === null && x >= cx && x <= cx + this.cardW) return i;
    }
    return -1;
  }

  insidePanel(pos) {
    return pos[0] >= this.left && pos[0] <= this.left + this.w && pos[1] >= this.top && pos[1] <= this.top + this.h;
  }

  wantsPointer(pos) {
    if (!this.ready()) return false;
    return [this.closeBtn, this.leftBtn, this.rightBtn].some(b => b.visible && b.enabled && b.contains(pos)) || this.cardAt(pos) >= 0;
  }

  pointerDown(pos) {
    if (!this.ready()) return;
    for (const b of [this.closeBtn, this.leftBtn, this.rightBtn]) {
      if (b.click(pos)) return;
    }
    if (!this.insidePanel(pos)) {          // a click outside the window closes it
      this.close();
      return;
    }
    this.drag = { x0: pos[0], s0: this.target, moved: false, idx: this.cardAt(pos) };
  }

  pointerMove(pos) {
    const d = this.drag;
    if (!d) return;
    const dx = pos[0] - d.x0;
    if (Math.abs(dx) > 10 && this.maxScroll > 0) d.moved = true;
    if (d.moved) {                          // drag / swipe the cards
      let tgt = d.s0 - dx;
      if (tgt < 0) tgt *= 0.35;
      else if (tgt > this.maxScroll) tgt = this.maxScroll + (tgt - this.maxScroll) * 0.35;
      this.target = tgt;
      this.scroll = tgt;
    }
  }

  pointerUp(pos) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (!d.moved) {
      if (d.idx >= 0 && this.cardAt(pos) === d.idx) this.tap(d.idx);
    } else {
      this.snap();
    }
  }

  update(dt, mouse) {
    this.t += dt;
    if (this.closing) {
      this.anim -= dt / 0.18;
      if (this.anim <= 0) {
        this.anim = 0;
        this.isOpen = false;
        this.closing = false;
      }
    } else {
      this.anim = Math.min(1, this.anim + dt / 0.35);
    }
    if (this.wheelSnap > 0) {
      this.wheelSnap -= dt;
      if (this.wheelSnap <= 0) this.snap();
    }
    if (!this.drag) this.scroll += (this.target - this.scroll) * Math.min(1, dt * 12);
    const m = this.ready() ? mouse : [-999, -999];
    this.leftBtn.visible = this.rightBtn.visible = this.maxScroll > 0;
    this.leftBtn.enabled = this.target > 1;
    this.rightBtn.enabled = this.target < this.maxScroll - 1;
    for (const b of [this.closeBtn, this.leftBtn, this.rightBtn]) b.update(dt, m);
    const over = this.drag && this.drag.moved ? -1 : this.cardAt(m);
    let removed = false;
    this.items.forEach((it, i) => {
      const s = this.st(it);
      s.hov += ((i === over ? 1 : 0) - s.hov) * Math.min(1, dt * 12);
      s.pop += dt;
      s.shake += dt;
      s.x += (this.slotX(i) - s.x) * Math.min(1, dt * 10);      // cards slide into their places
      if (s.gone !== null) {
        s.gone += dt;
        if (s.gone > 0.32) removed = true;
      }
    });
    if (removed) this.refresh();
    if (this.toastText) {
      this.toastT += dt;
      if (this.toastT > 2.8) this.toastText = null;
    }
    this.fx.update(dt);
  }

  draw(ctx) {
    if (!this.isOpen) return;
    const k = this.closing ? this.anim : clamp(this.anim / 0.6, 0, 1);
    ctx.fillStyle = `rgba(10,4,30,${0.62 * k})`;
    ctx.fillRect(0, 0, W, H);
    const s = this.closing ? lerp(0.5, 1, easeInOut(this.anim)) : Math.max(easeOutBack(this.anim, 1.9), 0.01);
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(s, s);
    ctx.translate(-this.cx, -this.cy);
    ctx.drawImage(softShadow(this.w, 80, 150), this.left, this.top + this.h - 34);
    ctx.drawImage(this.panel, this.left, this.top);
    const title = fancyText(this.title, "title", 66, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 5, shadow: [0, 5], shadowAlpha: 140 });
    drawCentered(ctx, title, this.cx, this.top + 56);
    this.drawHeader(ctx);
    if (!this.items.length) this.drawEmpty(ctx);

    // ---- the cards (only the part inside the window is drawn) ----
    const clipTop = this.cardsY - 26, clipBottom = this.rowsBottom + 14;
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.viewX - 8, clipTop, this.viewW + 16, clipBottom - clipTop);
    ctx.clip();
    for (let i = 0; i < this.items.length; i++) {
      const st = this.st(this.items[i]);
      const x = st.x - this.scroll;
      if (x > this.viewX + this.viewW + 8 || x + this.cardW < this.viewX - 8) continue;
      if (st.gone !== null) {                // bought: the card shrinks away
        const g = 1 - easeInOut(Math.min(st.gone / 0.3, 1));
        const cy = (this.cardsY + this.rowsBottom) / 2;
        ctx.save();
        ctx.translate(x + this.cardW / 2, cy);
        ctx.scale(Math.max(g, 0.01), Math.max(g, 0.01));
        ctx.translate(-(x + this.cardW / 2), -cy);
        this.drawCard(ctx, i, x);
        ctx.restore();
      } else {
        this.drawCard(ctx, i, x);
      }
    }
    ctx.restore();

    let hintY = this.rowsBottom + 40;
    if (this.maxScroll > 0) {
      // soft fade at an edge when there are more cards that way
      const fadeL = clamp(this.scroll / 40, 0, 1), fadeR = clamp((this.maxScroll - this.scroll) / 40, 0, 1);
      const fw = 22;
      if (fadeL > 0.02) {
        ctx.fillStyle = linearGradient(ctx, this.viewX, 0, this.viewX + fw, 0, [[0, [...WIN_FILL, 255 * fadeL]], [1, [...WIN_FILL, 0]]]);
        ctx.fillRect(this.viewX, clipTop, fw, clipBottom - clipTop);
      }
      if (fadeR > 0.02) {
        const x0 = this.viewX + this.viewW - fw;
        ctx.fillStyle = linearGradient(ctx, x0, 0, x0 + fw, 0, [[0, [...WIN_FILL, 0]], [1, [...WIN_FILL, 255 * fadeR]]]);
        ctx.fillRect(x0, clipTop, fw, clipBottom - clipTop);
      }
      // scroll bar
      const by = this.rowsBottom + 30;
      roundRectPath(ctx, this.viewX - 2, by - 8, this.viewW + 4, 16, 8);
      ctx.fillStyle = "#000";
      ctx.fill();
      roundRectPath(ctx, this.viewX, by - 6, this.viewW, 12, 6);
      ctx.fillStyle = paint([34, 18, 66]);
      ctx.fill();
      const tw = this.viewW * this.viewW / this.contentW;
      const tx = this.viewX + (this.viewW - tw) * clamp(this.scroll / Math.max(this.maxScroll, 1), 0, 1);
      roundRectPath(ctx, tx, by - 6, tw, 12, 6);
      ctx.fillStyle = blueFill(ctx, by - 6, by + 6);
      ctx.fill();
      roundRectPath(ctx, tx + 5, by - 4, tw - 10, 3, 1.5);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fill();
      hintY = by + 34;
    }

    if (this.toastText) {                    // a short message ("UNLOCKED!", "NOT ENOUGH COINS")
      const col = this.toastGood ? [[200, 255, 180], [96, 226, 110]] : [[255, 196, 196], [255, 86, 100]];
      const img = fancyText(this.toastText, "ui", 24, col[0], col[1], { outline: [20, 10, 40], outlinePx: 3, shadow: [0, 2], shadowAlpha: 100 });
      drawCentered(ctx, img, this.cx, hintY, easeOutBack(Math.min(this.toastT / 0.25, 1), 2.2) || 0.01);
    } else if (this.hint) {
      const hint = fancyText(this.hint, "ui", 18, [255, 255, 255], [220, 230, 255],
                             { outline: [14, 20, 60], outlinePx: 2, shadow: [0, 2], shadowAlpha: 80 });
      drawCentered(ctx, hint, this.cx, hintY);
    }
    for (const b of [this.leftBtn, this.rightBtn, this.closeBtn]) b.draw(ctx);
    this.fx.draw(ctx);
    ctx.restore();
  }
}

/** SKINS: every dinosaur you have + fruit sets you bought.  Tap a name to equip it. */
class SkinsWindow extends CardWindow {
  constructor(game) {
    super(game, "SKINS", 286, 0);
    this.hint = "TAP A NAME TO EQUIP   •   USE THE ARROWS TO SEE MORE";
  }

  buildItems() {
    const g = this.game;
    const list = SKINS.filter(sk => !sk.shop || g.owns(sk.id)).map(sk => itemInfo("skin", sk.id));
    for (const id in FRUIT_SETS) {
      if (id !== "classic" && g.owns(id)) list.push(itemInfo("fruits", id));
    }
    return list;
  }

  focusIndex() { return this.items.findIndex(it => it.kind === "skin" && it.id === this.game.skin); }

  isOn(it) { return it.kind === "skin" ? this.game.skin === it.id : this.game.save.fruits === it.id; }

  tap(i) {
    const g = this.game;
    const it = this.items[i];
    this.st(it).pop = 0;
    this.bringIntoView(i);
    this.fx.sparkle(this.cardCenterX(i), this.nameY + this.nameH / 2, [[120, 255, 140], [255, 255, 255], [255, 236, 120]], 18, 340);
    if (it.kind === "skin") {
      if (it.id !== g.skin) g.setSkin(it.id);
      else g.audio.play("click");
    } else if (g.save.fruits === it.id) {            // tap an equipped fruit set again = back to the classic fruits
      g.setFruitSet("classic");
      this.toast("CLASSIC FRUITS ARE BACK");
    } else {
      g.setFruitSet(it.id);
      this.toast(`${it.name} EQUIPPED!   TAP AGAIN FOR CLASSIC FRUITS`);
    }
  }

  drawCard(ctx, i, x) {
    const it = this.items[i];
    const s = this.st(it);
    const on = this.isOn(it);
    const lift = s.hov * 6;
    const hop = s.pop < 0.5 ? Math.sin(s.pop / 0.5 * PI) * 14 : 0;      // jumps when you choose it
    const y = this.cardsY - lift;
    drawCardBase(ctx, it, x, y, this.cardW, this.cardH, on, this.t, this.cardsY);
    drawItemArt(ctx, it, x, y, this.cardW, this.cardH, this.t, i, hop, this.game.assets);
    if (on) drawCheckBadge(ctx, x + this.cardW - 26, y + 26, 15);
    const ns = 1 + 0.05 * s.hov + (s.pop < 0.35 ? Math.sin(s.pop / 0.35 * PI) * 0.12 : 0);
    drawNameBox(ctx, it, x + this.cardW / 2, this.nameY + this.nameH / 2 - lift * 0.5, this.cardW, this.nameH, on, ns, this.t);
  }
}

/** SHOP: buy skins and fruit sets with coins.  Bought things move to SKINS. */
class ShopWindow extends CardWindow {
  constructor(game) {
    super(game, "SHOP", 250, 62);
    this.hint = "TAP AN ITEM TO BUY IT   •   BOUGHT ITEMS GO TO SKINS";
  }

  buildItems() {
    return SHOP_ITEMS.filter(si => !this.game.owns(si.id)).map(si => Object.assign(itemInfo(si.kind, si.id), { price: si.price }));
  }

  tap(i) {
    const g = this.game;
    const it = this.items[i];
    const s = this.st(it);
    const cx = this.cardCenterX(i);
    if (g.buyItem(it)) {
      s.gone = 0;
      g.audio.play("levelup");
      this.fx.confetti(cx, this.cardsY + this.cardH / 2, 60, 560, false);
      this.fx.sparkle(cx, this.cardsY + this.cardH / 2, [[255, 236, 120], [255, 255, 255]], 24, 420);
      this.toast(`${it.name} UNLOCKED!   FIND IT IN SKINS`);
    } else {
      s.shake = 0;
      g.audio.play("thud");
      this.toast(`NOT ENOUGH COINS!   YOU NEED ${it.price - g.save.coins} MORE`, false);
    }
  }

  drawHeader(ctx) {
    drawCoinPill(ctx, this.left + 34, this.top + 22, this.game.save.coins, this.game.coinPop);
  }

  drawEmpty(ctx) {
    const a = fancyText("YOU BOUGHT EVERYTHING!", "title", 64, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 5, shadow: [0, 5], shadowAlpha: 140 });
    drawCentered(ctx, a, this.cx, this.cy - 20, 1 + 0.03 * Math.sin(this.t * 3));
    const b = fancyText("EQUIP YOUR NEW STUFF IN SKINS", "ui", 28, [255, 255, 255], [214, 230, 255], { outline: [14, 20, 60], outlinePx: 3, shadow: [0, 2], shadowAlpha: 100 });
    drawCentered(ctx, b, this.cx, this.cy + 50);
  }

  drawCard(ctx, i, x) {
    const g = this.game;
    const it = this.items[i];
    const s = this.st(it);
    const lift = s.hov * 6;
    const shake = s.shake < 0.45 ? Math.sin(s.shake * 50) * 8 * (1 - s.shake / 0.45) : 0;   // "no!" wiggle
    const x2 = x + shake;
    const y = this.cardsY - lift;
    drawCardBase(ctx, it, x2, y, this.cardW, this.cardH, false, this.t, this.cardsY);
    drawItemArt(ctx, it, x2, y, this.cardW, this.cardH, this.t, i, 0, g.assets);
    const tag = fancyText(it.kind === "skin" ? "NEW SKIN" : "FRUIT SET", "ui", 17, [255, 255, 255], [236, 240, 255],
                          { outline: [20, 10, 40], outlinePx: 2, shadow: [0, 2], shadowAlpha: 90 });
    drawCentered(ctx, tag, x2 + this.cardW / 2, y + 24);
    const ns = 1 + 0.05 * s.hov;
    drawNameBox(ctx, it, x2 + this.cardW / 2, this.nameY + this.nameH / 2 - lift * 0.5, this.cardW, this.nameH, false, ns, this.t);
    const can = g.save.coins >= it.price;
    const pb = makePriceBox(it.price, this.cardW - 40, 48, can);
    drawCentered(ctx, pb, x2 + this.cardW / 2, this.nameY + this.nameH + 8 + 24 - lift * 0.3, 1 + 0.07 * s.hov);
  }
}


function gearIcon(ctx, x, y, r) {
  const pts = [];
  const teeth = 8, n = teeth * 8;
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU + PI / teeth / 2;
    const tooth = Math.floor(k / 4) % 2 === 0;
    const R = (tooth ? 0.6 : 0.45) * r;
    pts.push([x + Math.cos(a) * R, y + Math.sin(a) * R]);
  }
  ctx.lineJoin = "round";
  pathPoly(ctx, pts);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = r * 0.12;
  ctx.stroke();
  ctx.fillStyle = blueFill(ctx, y - r * 0.6, y + r * 0.6);
  ctx.fill();
  fillCircle(ctx, [0, 0, 0], x, y, r * 0.24);
  fillCircle(ctx, [255, 255, 255], x, y, r * 0.17);
}

/** A speaker.  More sound waves = louder.  At 0 % it gets a red line through it. */
function speakerIcon(ctx, x, y, r, v) {
  const s = r * 0.5;
  const ox = x - s * 0.35;
  const body = [[ox - s, y - s * 0.4], [ox - s * 0.42, y - s * 0.4], [ox + s * 0.15, y - s * 0.95],
                [ox + s * 0.15, y + s * 0.95], [ox - s * 0.42, y + s * 0.4], [ox - s, y + s * 0.4]];
  ctx.lineJoin = "round";
  pathPoly(ctx, body);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = r * 0.13;
  ctx.stroke();
  ctx.fillStyle = blueFill(ctx, y - s, y + s);
  ctx.fill();
  const waves = v <= 0 ? 0 : v < 0.34 ? 1 : v < 0.67 ? 2 : 3;
  for (let k = 0; k < waves; k++) {
    const rr = s * (0.6 + 0.42 * k);
    for (const [w, col] of [[r * 0.17, "#000"], [r * 0.08, paint([60, 140, 255])]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(ox + s * 0.1, y, rr, -0.75, 0.75);
      ctx.stroke();
    }
  }
  if (v <= 0) {
    drawLine(ctx, "#000", [x - s * 1.15, y - s * 1.05], [x + s * 1.05, y + s * 1.05], r * 0.26);
    drawLine(ctx, [240, 46, 60], [x - s * 1.15, y - s * 1.05], [x + s * 1.05, y + s * 1.05], r * 0.14);
  }
}

/** SETTINGS: a small window with the two volume sliders. */
class SettingsWindow {
  constructor(game) {
    this.game = game;
    this.isOpen = false;
    this.closing = false;
    this.anim = 0;
    this.w = 660;
    this.h = 410;
    this.cx = W / 2;
    this.cy = H / 2 + 10;
    this.left = this.cx - this.w / 2;
    this.top = this.cy - this.h / 2;
    this.panel = makeWindowPanel(this.w, this.h);
    this.closeBtn = new OctButton(this.left + this.w - 46, this.top + 46, 30, closeIcon, () => this.close(), OCT_RED);
    this.barX = this.left + 168;
    this.barW = 330;
    this.rows = [
      { key: "volHome", label: "HOME MUSIC", y: this.top + 180, last: 1 },
      { key: "volGame", label: "GAME ARENA", y: this.top + 320, last: 1 },
    ];
    for (const row of this.rows) {
      row.btn = new OctButton(this.left + 92, row.y, 36, (ctx, x, y, r) => speakerIcon(ctx, x, y, r, this.game.save[row.key]),
                              () => this.toggleMute(row));
      row.knob = 0;                        // grows while you drag
    }
    this.drag = null;
  }

  open() {
    this.isOpen = true;
    this.closing = false;
    this.anim = 0;
    this.drag = null;
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.drag = null;
    this.game.audio.play("click", "home");
  }

  ready() { return this.isOpen && !this.closing && this.anim > 0.75; }

  /** Tap the speaker: mute, tap again: back to the volume it had. */
  toggleMute(row) {
    const v = this.game.save[row.key];
    if (v > 0) {
      row.last = v;
      this.game.setVolume(row.key, 0);
    } else {
      this.game.setVolume(row.key, row.last || 1);
      this.preview(row);
    }
  }

  preview(row) {
    if (row.key === "volGame") this.game.audio.play("coin", "game");       // hear how loud the game will be
  }

  onBar(row, pos) {
    return pos[0] >= this.barX - 26 && pos[0] <= this.barX + this.barW + 26 && Math.abs(pos[1] - row.y) <= 30;
  }

  setFrom(row, pos) {
    const v = clamp(Math.round((pos[0] - this.barX) / this.barW * 100) / 100, 0, 1);
    this.game.setVolume(row.key, v);
  }

  insidePanel(pos) {
    return pos[0] >= this.left && pos[0] <= this.left + this.w && pos[1] >= this.top && pos[1] <= this.top + this.h;
  }

  wantsPointer(pos) {
    if (!this.ready()) return false;
    return this.closeBtn.contains(pos) || this.rows.some(r => r.btn.contains(pos) || this.onBar(r, pos));
  }

  pointerDown(pos) {
    if (!this.ready()) return;
    if (this.closeBtn.click(pos)) return;
    for (const row of this.rows) {
      if (row.btn.click(pos)) return;
      if (this.onBar(row, pos)) {
        this.drag = row;
        row.before = this.game.save[row.key];
        this.setFrom(row, pos);
        return;
      }
    }
    if (!this.insidePanel(pos)) this.close();
  }

  pointerMove(pos) {
    if (this.drag) this.setFrom(this.drag, pos);
  }

  pointerUp(pos) {
    const row = this.drag;
    if (!row) return;
    const v = this.game.save[row.key];
    if (v > 0) row.last = v;                 // remember it for the speaker button (mute / unmute)
    else if (row.before > 0) row.last = row.before;
    this.preview(row);
    this.drag = null;
  }

  wheel(d) {}

  update(dt, mouse) {
    if (this.closing) {
      this.anim -= dt / 0.18;
      if (this.anim <= 0) {
        this.anim = 0;
        this.isOpen = false;
        this.closing = false;
      }
    } else {
      this.anim = Math.min(1, this.anim + dt / 0.35);
    }
    const m = this.ready() ? mouse : [-999, -999];
    this.closeBtn.update(dt, m);
    for (const row of this.rows) {
      row.btn.update(dt, m);
      const target = this.drag === row ? 1 : this.onBar(row, m) ? 0.5 : 0;
      row.knob += (target - row.knob) * Math.min(1, dt * 14);
    }
  }

  drawSlider(ctx, row) {
    const v = this.game.save[row.key];
    const x = this.barX, w = this.barW, y = row.y;
    const label = fancyText(row.label, "title", 28, [255, 246, 160], [255, 168, 28], { outline: [20, 10, 40], outlinePx: 3, shadow: [0, 3], shadowAlpha: 120 });
    ctx.drawImage(label, x - 4, y - 66);
    roundRectPath(ctx, x - 4, y - 15, w + 8, 30, 15);                // track
    ctx.fillStyle = "#000";
    ctx.fill();
    roundRectPath(ctx, x, y - 11, w, 22, 11);
    ctx.fillStyle = paint([34, 18, 66]);
    ctx.fill();
    if (v > 0) {                                                       // the filled part = the volume
      const fw = Math.max(22, w * v);
      roundRectPath(ctx, x, y - 11, fw, 22, 11);
      ctx.fillStyle = linearGradient(ctx, 0, y - 11, 0, y + 11, [[0, [140, 230, 255]], [1, [30, 110, 230]]]);
      ctx.fill();
      roundRectPath(ctx, x + 8, y - 8, Math.max(fw - 16, 2), 5, 2.5);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fill();
    }
    const kx = x + w * v, kr = 19 * (1 + 0.15 * row.knob);            // the knob you drag
    if (row.knob > 0.05) addGlow(ctx, kx, y, kr * 2.4, [120, 190, 255], 1.6, 0.6 * row.knob);
    fillCircle(ctx, [0, 0, 0], kx, y, kr + 4);
    ctx.fillStyle = linearGradient(ctx, 0, y - kr, 0, y + kr, [[0, [255, 255, 255]], [1, [174, 212, 255]]]);
    ctx.beginPath();
    ctx.arc(kx, y, kr, 0, TAU);
    ctx.fill();
    strokeCircle(ctx, [96, 156, 255], kx, y, kr - 2.5, 2.5);
    const pct = Math.round(v * 100);
    const col = pct === 0 ? [[255, 150, 150], [214, 30, 50]] : [[112, 186, 255], [16, 66, 214]];
    const txt = fancyText(`${pct}%`, "title", 36, col[0], col[1], { outline: [255, 255, 255], outlinePx: 3, shadow: [0, 3], shadowAlpha: 110 });
    ctx.drawImage(txt, x + w + 30, y - txt.height / 2);
  }

  draw(ctx) {
    if (!this.isOpen) return;
    const k = this.closing ? this.anim : clamp(this.anim / 0.6, 0, 1);
    ctx.fillStyle = `rgba(10,4,30,${0.62 * k})`;
    ctx.fillRect(0, 0, W, H);
    const s = this.closing ? lerp(0.5, 1, easeInOut(this.anim)) : Math.max(easeOutBack(this.anim, 1.9), 0.01);
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(s, s);
    ctx.translate(-this.cx, -this.cy);
    ctx.drawImage(softShadow(this.w, 70, 150), this.left, this.top + this.h - 30);
    ctx.drawImage(this.panel, this.left, this.top);
    const title = fancyText("SETTINGS", "title", 60, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 5, shadow: [0, 5], shadowAlpha: 140 });
    drawCentered(ctx, title, this.cx, this.top + 56);
    for (const row of this.rows) {
      this.drawSlider(ctx, row);
      row.btn.draw(ctx);
    }
    this.closeBtn.draw(ctx);
    ctx.restore();
  }
}


/** MISSIONS: 3 goals with progress bars.  Finished ones can be claimed for coins. */
class MissionsWindow {
  constructor(game) {
    this.game = game;
    this.isOpen = false;
    this.closing = false;
    this.anim = 0;
    this.t = 0;
    this.w = 880;
    this.h = 520;
    this.cx = W / 2;
    this.cy = H / 2 + 10;
    this.left = this.cx - this.w / 2;
    this.top = this.cy - this.h / 2;
    this.panel = makeWindowPanel(this.w, this.h);
    this.closeBtn = new OctButton(this.left + this.w - 46, this.top + 46, 30, closeIcon, () => this.close(), OCT_RED);
    this.rowW = 760;
    this.rowH = 104;
    this.rowX = this.left + (this.w - this.rowW) / 2;
    this.rowsY = [this.top + 158, this.top + 278, this.top + 398];
    this.btnW = 176;
    this.btnH = 64;
    this.rowPop = [9, 9, 9];
    this.hover = [0, 0, 0];
    this.strips = {};
    this.fx = new Effects();
  }

  open() {
    this.isOpen = true;
    this.closing = false;
    this.anim = 0;
    this.fx.clear();
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.game.audio.play("click", "home");
  }

  ready() { return this.isOpen && !this.closing && this.anim > 0.75; }

  btnCenter(i) { return [this.rowX + this.rowW - this.btnW / 2 - 20, this.rowsY[i]]; }

  onBtn(i, pos) {
    const [bx, by] = this.btnCenter(i);
    return Math.abs(pos[0] - bx) <= this.btnW / 2 && Math.abs(pos[1] - by) <= this.btnH / 2;
  }

  insidePanel(pos) {
    return pos[0] >= this.left && pos[0] <= this.left + this.w && pos[1] >= this.top && pos[1] <= this.top + this.h;
  }

  wantsPointer(pos) {
    if (!this.ready()) return false;
    const slots = this.game.save.missions.slots;
    return this.closeBtn.contains(pos) || slots.some((sl, i) => missionDone(sl) && this.onBtn(i, pos));
  }

  pointerDown(pos) {
    if (!this.ready()) return;
    if (this.closeBtn.click(pos)) return;
    const slots = this.game.save.missions.slots;
    for (let i = 0; i < 3; i++) {
      if (this.onBtn(i, pos)) {
        if (missionDone(slots[i])) this.claim(i);
        else this.game.audio.play("thud", "home");
        return;
      }
    }
    if (!this.insidePanel(pos)) this.close();
  }

  pointerMove(pos) {}
  pointerUp(pos) {}
  wheel(d) {}

  claim(i) {
    const g = this.game;
    const ms = g.save.missions;
    const reward = missionReward(ms.slots[i]);
    g.save.coins += reward;
    g.coinPop = 0;
    const n = ms.next++;
    ms.slots[i] = { i: n % MISSION_POOL.length, r: Math.floor(n / MISSION_POOL.length), p: 0 };
    writeSave(g.save);
    g.audio.play("levelup", "home");
    const [bx, by] = this.btnCenter(i);
    this.fx.sparkle(bx, by, [[255, 226, 90], [255, 255, 255], [120, 255, 140]], 26, 420);
    this.fx.confetti(bx, by, 40, 480, true);
    this.rowPop[i] = 0;
  }

  update(dt, mouse) {
    this.t += dt;
    if (this.closing) {
      this.anim -= dt / 0.18;
      if (this.anim <= 0) {
        this.anim = 0;
        this.isOpen = false;
        this.closing = false;
      }
    } else {
      this.anim = Math.min(1, this.anim + dt / 0.35);
    }
    const m = this.ready() ? mouse : [-999, -999];
    this.closeBtn.update(dt, m);
    for (let i = 0; i < 3; i++) {
      this.rowPop[i] += dt;
      this.hover[i] += ((this.onBtn(i, m) ? 1 : 0) - this.hover[i]) * Math.min(1, dt * 14);
    }
    this.fx.update(dt);
  }

  strip(done) {
    if (!this.strips[done]) {
      this.strips[done] = done ? makePanel(this.rowW, this.rowH, 22, [236, 255, 226], [150, 236, 140], [0, 0, 0], 4, [120, 220, 110])
                               : makePanel(this.rowW, this.rowH, 22, [255, 255, 255], [196, 222, 255], [0, 0, 0], 4, [96, 156, 255]);
    }
    return this.strips[done];
  }

  drawStatIcon(ctx, stat, x, y) {
    const a = this.game.assets;
    fillCircle(ctx, [0, 0, 0], x, y, 36);
    fillCircle(ctx, [255, 255, 255], x, y, 32.5);
    const spr = { fruit: a.sprites[this.game.fruitList()[0]], golden: a.sprites.golden, close: a.sprites.bomb,
                  power: a.sprites.magnet }[stat];
    if (spr) drawCentered(ctx, spr, x, y + (stat === "close" ? 8 : 2), 48 / Math.max(spr.width, spr.height));
    else if (stat === "coin") drawCentered(ctx, makeCoin(24), x, y);
    else if (stat === "points") drawTrophy(ctx, x, y + 2, 17);
    else {
      const txt = stat === "combo" ? "x3" : "LV";
      const img = fancyText(txt, "title", 30, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 3, shadow: [0, 2], shadowAlpha: 80 });
      drawCentered(ctx, img, x, y);
    }
  }

  drawRow(ctx, i) {
    const slot = this.game.save.missions.slots[i];
    const def = MISSION_POOL[slot.i];
    const goal = missionGoal(slot);
    const done = missionDone(slot);
    const p = this.rowPop[i];
    const slide = p < 0.45 ? (1 - easeOut(p / 0.45)) * 90 : 0;           // a new mission slides in
    const x = this.rowX + slide, y = this.rowsY[i];
    ctx.drawImage(softShadow(this.rowW - 20, 34, 110), x + 10, y + this.rowH / 2 - 14);
    if (done) addGlow(ctx, x + this.rowW / 2, y, 300, [40, 110, 40], 1.6, 0.5 + 0.2 * Math.sin(this.t * 4));
    ctx.drawImage(this.strip(done), x, y - this.rowH / 2);
    this.drawStatIcon(ctx, def.stat, x + 58, y);
    const text = fancyText(missionText(slot), "ui", 26, [44, 66, 140], [20, 36, 100], { outline: [255, 255, 255], outlinePx: 2, shadow: [0, 2], shadowAlpha: 40 });
    ctx.drawImage(text, x + 110, y - 38);
    const bw = 340;
    drawBar(ctx, x + 112, y + 12, bw, 20, slot.p / goal, done ? [140, 240, 120] : [120, 200, 255], done ? [40, 170, 70] : [30, 110, 230]);
    const shown = def.max ? Math.min(slot.p, goal) : Math.min(Math.floor(slot.p), goal);
    const prog = fancyText(`${shown} / ${goal}`, "ui", 15, [255, 255, 255], [255, 255, 255], { outline: [10, 20, 60], outlinePx: 2, shadow: [0, 0], shadowAlpha: 0 });
    drawCentered(ctx, prog, x + 112 + bw / 2, y + 22);
    // the reward / CLAIM button
    const [bx, by] = this.btnCenter(i);
    const reward = missionReward(slot);
    const sc = done ? 1 + 0.05 * Math.sin(this.t * 5) + 0.06 * this.hover[i] : 1;
    const key = reward + "|" + done;
    this.boxes = this.boxes || new Map();
    let box = this.boxes.get(key);
    if (!box) {
    box = done ? makePanel(this.btnW, this.btnH, 18, BTN_GREEN.top, BTN_GREEN.bottom, [0, 0, 0], 4, BTN_GREEN.rim)
               : makePanel(this.btnW, this.btnH, 18, [240, 240, 248], [200, 206, 222], [0, 0, 0], 4, [170, 178, 200]);
    const bctx = box.getContext("2d");
    const label = done ? fancyText(`CLAIM +${reward}`, "title", 24, [255, 255, 255], [226, 255, 226], { outline: [8, 64, 24], outlinePx: 3, shadow: [0, 2], shadowAlpha: 70 })
                       : fancyText(`+${reward}`, "title", 30, [150, 158, 186], [110, 118, 150], { outline: [255, 255, 255], outlinePx: 2, shadow: [0, 0], shadowAlpha: 0 });
    const coin = makeCoin(14);
    const tw = label.width + 6 + coin.width;
    const x0 = (this.btnW - tw) / 2;
    bctx.drawImage(label, x0, (this.btnH - label.height) / 2 - 1);
    bctx.drawImage(coin, x0 + label.width + 6, (this.btnH - coin.height) / 2);
    this.boxes.set(key, box);
    }
    drawCentered(ctx, box, bx + slide, by, sc);
  }

  draw(ctx) {
    if (!this.isOpen) return;
    const k = this.closing ? this.anim : clamp(this.anim / 0.6, 0, 1);
    ctx.fillStyle = `rgba(10,4,30,${0.62 * k})`;
    ctx.fillRect(0, 0, W, H);
    const s = this.closing ? lerp(0.5, 1, easeInOut(this.anim)) : Math.max(easeOutBack(this.anim, 1.9), 0.01);
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(s, s);
    ctx.translate(-this.cx, -this.cy);
    ctx.drawImage(softShadow(this.w, 70, 150), this.left, this.top + this.h - 30);
    ctx.drawImage(this.panel, this.left, this.top);
    const title = fancyText("MISSIONS", "title", 60, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 5, shadow: [0, 5], shadowAlpha: 140 });
    drawCentered(ctx, title, this.cx, this.top + 56);
    drawCoinPill(ctx, this.left + 34, this.top + 24, this.game.save.coins, this.game.coinPop, 0.85);
    for (let i = 0; i < 3; i++) this.drawRow(ctx, i);
    const hint = fancyText("FINISH A MISSION, CLAIM THE COINS, AND A NEW ONE APPEARS!", "ui", 17, [255, 255, 255], [220, 230, 255],
                           { outline: [14, 20, 60], outlinePx: 2, shadow: [0, 2], shadowAlpha: 80 });
    drawCentered(ctx, hint, this.cx, this.top + this.h - 30);
    this.closeBtn.draw(ctx);
    this.fx.draw(ctx);
    ctx.restore();
  }
}


// =============================================================================
//  THE GAME
// =============================================================================
class Game {
  constructor(canvas, audio, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.fadeBuf = makeCanvas(W, H);
    this.fadeCtx = this.fadeBuf.getContext("2d");
    this.t = 0;
    this.joy = null;                       // the finger joystick (null = no finger down)
    this.mouse = [W / 2, H / 2];
    this.cursor = null;
    this.wantFullscreen = false;
    this.audio = audio;      // sounds and pictures are made on the loading screen (see main)
    this.assets = assets;
    this.fx = new Effects();
    this.dino = new Dino();
    this.homeDino = new Dino();
    this.homeDino.x = 250;
    this.homeDino.y = STAND_Y + 12;
    this.scene = "home";
    this.world = assets.worlds.home;
    this.prevWorld = null;
    this.mix = 1;
    this.trans = null;
    this.banner = null;
    this.floatTexts = [];
    this.shake = 0;
    this.flash = 0;
    this.dim = 0;
    this.resetPlayState();
    this.playBtn = new Button(W / 2, 410, 340, 118, "PLAY", 78, "play", b => this.onPlayPress(b), () => this.onPlayDone());
    this.restartBtn = new Button(W / 2, 470, 400, 110, "RESTART", 62, "restart", b => this.onButtonPress(b), () => this.onRestartDone());
    this.winBtn = new Button(W / 2, 440, 660, 110, "START FROM LEVEL 1", 54, "restart", b => this.onButtonPress(b), () => this.onRestartDone());
    // pause menu
    this.resumeBtn = new Button(W / 2, 392, 480, 100, "RESUME GAME", 54, "resume", b => this.onButtonPress(b), () => this.resumeGame(), BTN_GREEN, 0.28);
    this.homeBtn = new Button(W / 2, 510, 480, 100, "GO BACK HOME", 54, "home", b => this.onButtonPress(b), () => this.onHomeDone(), BTN_ORANGE, 0.28);
    this.paused = false;
    this.pauseT = 0;
    this.pausePanel = makeWindowPanel(620, 440);
    this.pauseBtn = new OctButton(W - 70, H - 72, 44, pauseIcon, () => this.pauseGame());
    // skins
    this.skin = assets.skin || loadSkin();
    this.skinsBtn = new OctButton(82, 84, 50, (ctx, x, y, r) => this.drawSkinIcon(ctx, x, y, r), () => this.openSkins());
    this.skinsWin = new SkinsWindow(this);
    // coins, things you bought, fruit sets
    this.save = loadSave();
    if (SKIN_BY_ID[this.skin].shop && !this.owns(this.skin)) this.skin = "dino";
    this.coinPop = 9;
    this.shopBtn = new OctButton(82, 242, 50, (ctx, x, y, r) => drawCentered(ctx, makeShopIcon(Math.round(r * 1.3)), x, y + r * 0.04), () => this.openShop());
    this.shopWin = new ShopWindow(this);
    // settings (volume) and the "return home" button on the game over screen
    this.settingsBtn = new OctButton(W - 74, 58, 42, gearIcon, () => this.openSettings());
    this.settingsWin = new SettingsWindow(this);
    this.deadHomeBtn = new Button(W / 2, 592, 420, 96, "RETURN HOME", 52, "home", b => this.onButtonPress(b), () => this.onHomeDone(), BTN_ORANGE);
    this.audio.setVolumes(this.save.volHome, this.save.volGame);
    this.audio.setMusic(true);
    // AI edition: missions
    this.missionsBtn = new OctButton(82, 400, 50, (ctx, x, y, r) => drawCentered(ctx, makeClipboardIcon(Math.round(r * 1.25)), x, y + r * 0.02),
                                     () => this.openMissions());
    this.missionsWin = new MissionsWindow(this);
    this.missionToasts = [];
    this.playBtn.show();
  }

  // ---------------------------------------------------------------- state
  resetPlayState() {
    this.score = 0;
    this.level = 1;
    this.items = [];
    this.shieldT = 0;
    this.shieldAge = 0;
    this.spawnTimer = 1.8;
    this.bombGrace = 3.0;
    this.coinTimer = 4.0;
    this.points = 0;                       // SCORE (fruits x combo, close calls, power-ups)
    this.combo = 0;
    this.comboT = 0;
    this.comboPop = 9;
    this.powerTimer = rand(7, 10);
    this.magnetT = 0;
    this.slowT = 0;
    this.hitStop = 0;
    this.newBest = false;
    this.foodPop = 99;
    this.levelPulse = 99;
    this.deadT = 0;
    this.winT = 0;
    this.gameOverShown = false;
    this.faintPlayed = false;
    this.floatTexts = [];
  }

  buttons() { return [this.playBtn, this.restartBtn, this.winBtn, this.resumeBtn, this.homeBtn, this.deadHomeBtn]; }

  octButtons() { return [this.skinsBtn, this.shopBtn, this.missionsBtn, this.settingsBtn, this.pauseBtn]; }

  activeWin() {
    for (const w of [this.skinsWin, this.shopWin, this.settingsWin, this.missionsWin]) {
      if (w.isOpen) return w;
    }
    return null;
  }

  openMissions() {
    this.audio.play("click");
    this.missionsWin.open();
  }

  /** Counts something for the missions (fruit caught, coins, level reached...). */
  track(stat, v = 1) {
    let changed = false;
    for (const slot of this.save.missions.slots) {
      const def = MISSION_POOL[slot.i];
      if (def.stat !== stat || missionDone(slot)) continue;
      slot.p = def.max ? Math.max(slot.p, v) : slot.p + v;
      changed = true;
      if (missionDone(slot)) {
        this.missionToasts.push({ text: missionText(slot), t: 0 });
        this.audio.play("shield");
      }
    }
    if (changed) writeSave(this.save);
  }

  canClaimMission() { return this.save.missions.slots.some(missionDone); }

  addCoins(n) {
    this.save.coins += n;
    writeSave(this.save);
    this.coinPop = 0;
    this.track("coin", n);
  }

  openSettings() {
    this.audio.play("click");
    this.settingsWin.open();
  }

  setVolume(key, v) {
    this.save[key] = v;
    writeSave(this.save);
    this.audio.setVolumes(this.save.volHome, this.save.volGame);
  }

  // ---------------------------------------------------------------- coins, shop and fruit sets
  owns(id) { return this.save.owned.includes(id); }

  fruitList() { return FRUIT_SETS[this.save.fruits].fruits; }

  setFruitSet(id) {
    this.save.fruits = id;
    writeSave(this.save);
    this.audio.play("shield");
  }

  /** Pays for a SHOP item.  Returns false when there are not enough coins. */
  buyItem(it) {
    if (this.owns(it.id) || this.save.coins < it.price) return false;
    this.save.coins -= it.price;
    this.save.owned.push(it.id);
    writeSave(this.save);
    this.coinPop = 0;
    return true;
  }

  canBuySomething() { return SHOP_ITEMS.some(si => !this.owns(si.id) && this.save.coins >= si.price); }

  openShop() {
    this.audio.play("click");
    this.shopWin.open();
  }

  getCoin(it) {
    this.save.coins += 1;
    writeSave(this.save);
    this.coinPop = 0;
    this.track("coin", 1);
    this.audio.play("coin");
    this.fx.sparkle(it.x, it.y, [[255, 226, 90], [255, 255, 200]], 14, 300);
    this.say(new FloatText("+1", it.x - 12, it.y - 30, true));
  }

  setWorld(key, instant = false) {
    const next = this.assets.worlds[key];
    if (next === this.world) return;
    if (instant) {
      this.world = next;
      this.prevWorld = null;
      this.mix = 1;
    } else {
      this.prevWorld = this.world;
      this.world = next;
      this.mix = 0;
    }
  }

  // ---------------------------------------------------------------- transitions
  startTransition(kind, centerOut, centerIn, action, durOut, durIn) {
    this.trans = { kind, stage: "out", t: 0, durOut, durIn, cOut: centerOut, cIn: centerIn, action };
  }

  updateTransition(dt) {
    const tr = this.trans;
    if (!tr) return;
    tr.t += dt;
    if (tr.stage === "out" && tr.t >= tr.durOut) {
      tr.action();                          // the screen is fully covered: switch scenes now
      tr.stage = "in";
      tr.t = 0;
    } else if (tr.stage === "in" && tr.t >= tr.durIn) {
      this.trans = null;
    }
  }

  drawTransition(ctx) {
    const tr = this.trans;
    if (!tr) return;
    let cover, center;
    if (tr.stage === "out") {
      cover = easeInOut(tr.t / tr.durOut);
      center = tr.cOut;
    } else {
      cover = 1 - easeInOut(tr.t / tr.durIn);
      center = tr.cIn;
    }
    if (tr.kind === "fade") {
      ctx.fillStyle = `rgba(0,0,0,${cover})`;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const maxR = Math.hypot(W, H);
    const r = maxR * (1 - cover);
    if (r <= 0.5) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, H);
    } else if (r < maxR) {
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(center[0], center[1], r, 0, TAU);
      ctx.fill("evenodd");
      strokeCircle(ctx, [255, 255, 255], center[0], center[1], r - 3, 6);
      strokeCircle(ctx, [120, 190, 255], center[0], center[1], r + 4, 4);
    }
  }

  // ---------------------------------------------------------------- button actions
  onButtonPress(btn) {
    this.audio.play("click");
    this.fx.sparkle(btn.cx, btn.cy, [[120, 190, 255], [255, 255, 255]], 10, 260);
  }

  onPlayPress(btn) {
    this.audio.play("click");
    this.fx.ring(btn.cx, btn.cy, [140, 200, 255], 300, 0.6);
    this.fx.ring(btn.cx, btn.cy, [255, 255, 255], 200, 0.4);
    this.fx.sparkle(btn.cx, btn.cy, [[255, 230, 120], [120, 200, 255], [255, 255, 255]], 26, 520);
    // full screen when you press PLAY (browsers only allow this right when the player clicks)
    setFullscreen(true);
    this.wantFullscreen = true;
  }

  onPlayDone() {
    this.audio.play("whoosh");
    this.startTransition("iris", [this.playBtn.cx, this.playBtn.cy], [DINO_START_X + DINO_W / 2, STAND_Y - 80],
                         () => this.beginGame(), 0.55, 0.85);
  }

  onRestartDone() {
    this.audio.play("whoosh");
    this.startTransition("fade", null, null, () => this.beginGame(), 0.3, 0.5);
  }

  /** Runs while the screen is covered: switches to the play scene. */
  beginGame() {
    this.resetPlayState();
    this.dino.reset();
    this.fx.clear();
    this.dim = 0;
    this.restartBtn.hide();
    this.winBtn.hide();
    this.deadHomeBtn.hide();
    this.playBtn.hide();
    this.scene = "play";
    this.setWorld(1, true);
    this.banner = new Banner("LEVEL 1", null, GOLD[0], GOLD[1], 2.2);
    this.track("level", 1);
  }

  // ---------------------------------------------------------------- skins
  setSkin(id) {
    this.skin = id;
    saveSkin(id);
    this.audio.play("shield");
    this.homeDino.squashT = 0;
  }

  openSkins() {
    this.audio.play("click");
    this.skinsWin.open();
  }

  /** The head of the equipped skin, inside the octagon on the home screen. */
  drawSkinIcon(ctx, x, y, r) {
    const img = renderDino(0.001, false, 0, false, 0, false, false, this.skin);
    const sx = 120, sy = 2, sw = 80, sh = 98;
    const sc = r * 1.62 / sh;
    ctx.save();
    pathPoly(ctx, octagonPoints(x, y, r - 6));
    ctx.clip();
    ctx.drawImage(img, sx, sy, sw, sh, x - sw * sc / 2 - r * 0.04, y - sh * sc / 2 + r * 0.08, sw * sc, sh * sc);
    ctx.restore();
  }

  drawSkinsLabel(ctx) {
    for (const [b, text] of [[this.skinsBtn, "SKINS"], [this.shopBtn, "SHOP"], [this.missionsBtn, "MISSIONS"], [this.settingsBtn, "SETTINGS"]]) {
      const label = fancyText(text, "title", 26, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 3, shadow: [0, 3], shadowAlpha: 120 });
      drawCentered(ctx, label, b.cx, b.cy + b.r + 20, 1 + 0.06 * b.hover);
    }
    if (this.canBuySomething()) drawAlertBadge(ctx, this.shopBtn, this.t);      // red "!" = you can buy something
    if (this.canClaimMission()) drawAlertBadge(ctx, this.missionsBtn, this.t);  // red "!" = a mission is done
    const b = this.settingsBtn;           // coins sit left of the settings button
    drawCoinPill(ctx, b.cx - b.r - 18 - COIN_PILL_W * 0.9, b.cy - COIN_PILL_H * 0.9 / 2, this.save.coins, this.coinPop, 0.9);
  }

  // ---------------------------------------------------------------- pause
  pauseGame() {
    if (this.scene !== "play" || this.paused || this.trans) return;
    this.paused = true;
    this.pauseT = 0;
    this.dino.held = false;               // let go of the dinosaur
    this.stopJoystick();
    this.resumeBtn.show();
    this.homeBtn.show();
    this.audio.play("click");
  }

  resumeGame() {
    if (!this.paused) return;
    this.paused = false;
    this.resumeBtn.hide();
    this.homeBtn.hide();
  }

  togglePause() {
    if (!this.paused) this.pauseGame();
    else if (!this.trans && !this.homeBtn.busy()) this.resumeGame();
  }

  onEscape() {
    if (this.activeWin()) this.activeWin().close();
    else this.togglePause();
  }

  onHomeDone() {
    this.audio.play("whoosh");
    this.startTransition("fade", null, null, () => this.goHome(), 0.2, 0.4);
  }

  /** Runs while the screen is covered: back to the home screen. */
  goHome() {
    this.paused = false;
    for (const b of [this.resumeBtn, this.homeBtn, this.restartBtn, this.winBtn, this.deadHomeBtn]) b.hide();
    this.resetPlayState();
    this.dino.reset();
    this.fx.clear();
    this.banner = null;
    this.dim = 0;
    this.shake = 0;
    this.flash = 0;
    this.scene = "home";
    this.setWorld("home", true);
    this.playBtn.show();
  }

  drawPauseMenu(ctx) {
    ctx.fillStyle = "rgba(10,4,30,0.6)";
    ctx.fillRect(0, 0, W, H);
    const s = Math.max(easeOutBack(this.pauseT / 0.32, 1.8), 0.01);
    const cx = W / 2, cy = 384;
    const p = this.pausePanel;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);
    ctx.drawImage(softShadow(p.width, 70, 150), cx - p.width / 2, cy + p.height / 2 - 34);
    ctx.drawImage(p, cx - p.width / 2, cy - p.height / 2);
    const title = fancyText("PAUSED", "title", 86, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 6, shadow: [0, 6], shadowAlpha: 140 });
    drawCentered(ctx, title, cx, cy - 150);
    const info = fancyText(`LEVEL ${this.level}   •   ${this.score} FOOD   •   ${this.points} POINTS`, "ui", 24, [255, 255, 255], [214, 230, 255],
                           { outline: [14, 20, 60], outlinePx: 3, shadow: [0, 2], shadowAlpha: 100 });
    drawCentered(ctx, info, cx, cy - 86);
    ctx.restore();
    this.resumeBtn.draw(ctx);
    this.homeBtn.draw(ctx);
  }

  // ---------------------------------------------------------------- input
  // ---------------------------------------------------------------- joystick
  startJoystick(pos, id) {
    this.joy = { id, base: pos, knob: pos };
    this.dino.stick = null;
  }

  moveJoystick(pos) {
    const [bx, by] = this.joy.base;
    const dx = pos[0] - bx, dy = pos[1] - by;
    const dist = Math.hypot(dx, dy);
    const k = dist > JOY_R ? JOY_R / dist : 1;           // the bubble stays inside the ring
    this.joy.knob = [bx + dx * k, by + dy * k];
    const power = clamp((dist - 12) / (JOY_R * 0.6), 0, 1);  // tiny wobbles are ignored
    this.dino.stick = power > 0 ? [dx / dist * power, dy / dist * power] : null;
  }

  stopJoystick() {
    this.joy = null;
    this.dino.stick = null;
  }

  drawJoystick(ctx, base, knob, alpha) {
    const [bx, by] = base, [kx, ky] = knob;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();                                      // the big faint ring
    ctx.arc(bx, by, JOY_R, 0, PI * 2);
    ctx.fillStyle = "rgba(90,190,255,0.14)";
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(90,190,255,0.55)";
    ctx.stroke();
    ctx.beginPath();                                      // the blue bubble
    ctx.arc(kx, ky, 62, 0, PI * 2);
    ctx.fillStyle = "rgba(40,140,230,0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,70,130,0.9)";
    ctx.stroke();
    ctx.fillStyle = "rgba(10,55,110,0.75)";               // four arrows
    ctx.translate(kx, ky);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(18, -28);
      ctx.lineTo(8, -28);
      ctx.lineTo(8, -12);
      ctx.lineTo(-8, -12);
      ctx.lineTo(-8, -28);
      ctx.lineTo(-18, -28);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(PI / 2);
    }
    ctx.restore();
  }

  pointerDown(pos, isTouch, id) {
    this.mouse = pos;
    if (this.trans) return;
    const win = this.activeWin();
    if (win) {                              // a window is on top: nothing else can be clicked
      win.pointerDown(pos);
      return;
    }
    if (this.paused) {                      // paused: only the two menu buttons work
      for (const b of [this.resumeBtn, this.homeBtn]) {
        if (b.click(pos)) return;
      }
      return;
    }
    if (this.buttons().some(b => b.busy())) return;   // a button is already doing its job
    for (const b of this.buttons()) {
      if (b.click(pos)) return;
    }
    if (this.scene === "home" && !this.playBtn.busy() &&
        (this.skinsBtn.click(pos) || this.shopBtn.click(pos) || this.settingsBtn.click(pos) || this.missionsBtn.click(pos))) return;
    if (this.scene === "play") {
      if (this.pauseBtn.click(pos)) return;
      let started = false;
      if (isTouch) {                        // finger: the joystick appears where you touch
        if (this.dino.state === "alive" && !this.joy) {
          this.startJoystick(pos, id);
          started = true;
        }
      } else {
        started = this.dino.tryGrab(pos);   // mouse: drag the dinosaur like before
      }
      if (started && !this.save.tutorial) {     // first move: the tutorial is done
        this.save.tutorial = true;
        writeSave(this.save);
      }
    }
  }

  pointerMove(pos, id) {
    this.mouse = pos;
    if (this.joy && this.joy.id === id) this.moveJoystick(pos);
    const win = this.activeWin();
    if (win) win.pointerMove(pos);
  }

  wheel(d) {
    const win = this.activeWin();
    if (win) win.wheel(d);
  }

  pointerUp(isTouch, pos, id) {
    if (this.joy && this.joy.id === id) this.stopJoystick();
    const win = this.activeWin();
    if (pos && win) win.pointerUp(pos);
    this.dino.held = false;
    if (isTouch) this.mouse = [-999, -999];   // a finger left the screen: nothing is "hovered" any more
    if (this.wantFullscreen) {
      this.wantFullscreen = false;
      setFullscreen(true);                    // phones only allow full screen when the finger is lifted
    }
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    if (this.paused) {                      // everything is frozen except the pause menu
      this.pauseT += dt;
      const m = this.trans ? [-999, -999] : this.mouse;
      this.resumeBtn.update(dt, m);
      this.homeBtn.update(dt, m);
      this.updateTransition(dt);
      this.updateCursor();
      return;
    }
    this.t += dt;
    this.world.update(dt);
    if (this.prevWorld) {
      this.prevWorld.update(dt);
      this.mix += dt / 1.4;
      if (this.mix >= 1) {
        this.prevWorld = null;
        this.mix = 1;
      }
    }
    this.shake = Math.max(0, this.shake - 45 * dt);
    this.flash = Math.max(0, this.flash - 2.2 * dt);
    this.coinPop += dt;
    const m = (this.trans || this.activeWin()) ? [-999, -999] : this.mouse;
    this.skinsBtn.visible = this.shopBtn.visible = this.settingsBtn.visible = this.missionsBtn.visible = this.scene === "home";
    this.audio.bus = this.scene === "home" ? "home" : "game";      // which volume the sounds use
    this.audio.setMusic(this.scene === "home");
    this.pauseBtn.visible = this.scene === "play";
    for (const b of this.buttons()) b.update(dt, m);
    for (const b of this.octButtons()) b.update(dt, m);
    for (const w of [this.skinsWin, this.shopWin, this.settingsWin, this.missionsWin]) {
      if (w.isOpen) w.update(dt, this.trans ? [-999, -999] : this.mouse);
    }
    this.updateTransition(dt);
    if (this.scene === "home") this.homeDino.update(dt, this.mouse);
    else this.updatePlay(dt);
    this.fx.update(dt);
    this.updateCursor();
  }

  updateCursor() {
    let kind = "default";
    if (this.trans) {
      // nothing
    } else if (this.activeWin()) {
      if (this.activeWin().wantsPointer(this.mouse)) kind = "pointer";
    } else if (this.paused) {
      if ([this.resumeBtn, this.homeBtn].some(b => b.visible && !b.busy() && b.contains(this.mouse))) kind = "pointer";
    } else {
      if (this.buttons().some(b => b.visible && !b.busy() && b.contains(this.mouse)) ||
          this.octButtons().some(b => b.visible && b.contains(this.mouse))) {
        kind = "pointer";
      } else if (this.scene === "play" && this.dino.held) {
        kind = "grabbing";
      } else if (this.scene === "play" && this.dino.state === "alive" &&
                 this.dino.circles().some(([cx, cy, r]) => Math.hypot(this.mouse[0] - cx, this.mouse[1] - cy) < r + 16)) {
        kind = "grab";
      }
    }
    if (kind !== this.cursor) {
      this.cursor = kind;
      this.canvas.style.cursor = kind;
    }
  }

  spawnPair() {
    const xs = [];
    while (xs.length < 2) {
      const x = randInt(70, W - 70);
      if (xs.every(o => Math.abs(x - o) > 150)) xs.push(x);
    }
    for (const x of xs) this.items.push(new Item(choice(this.fruitList()), x, this.level));
  }

  removeItem(it) {
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
  }

  updatePlay(dt) {
    const d = this.dino;
    const cfg = LEVELS[this.level];
    if (this.hitStop > 0) {                 // freeze-frame right after getting hit
      this.hitStop -= dt;
      dt *= 0.1;
    }
    if (d.state !== "alive" && this.joy) this.stopJoystick();
    d.update(dt, this.mouse);
    this.foodPop += dt;
    this.levelPulse += dt;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.hold !== null && this.banner.t > this.banner.hold) this.banner = null;
    }
    for (const ft of this.floatTexts) {
      ft.age += dt;
      ft.y -= 80 * dt;
    }
    this.floatTexts = this.floatTexts.filter(f => f.age < f.life);
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    this.comboPop += dt;
    if (this.magnetT > 0) this.magnetT -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    for (const mt of this.missionToasts) mt.t += dt;
    this.missionToasts = this.missionToasts.filter(mt => mt.t < 3);

    // ---- spawning (only while playing) ----
    if (this.scene === "play") {
      this.spawnTimer -= dt;
      this.bombGrace -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnPair();
        this.spawnTimer += cfg.spawnEvery;
      }
      if (this.bombGrace <= 0 && Math.random() < cfg.bombRate * dt) {
        this.items.push(new Item("bomb", randInt(70, W - 70), this.level));
      }
      if (this.level === 3 && this.shieldT <= 0 && Math.random() < SHIELD_RATE * dt &&
          !this.items.some(i => i.kind === "shield")) {
        this.items.push(new Item("shield", randInt(100, W - 100), this.level));
      }
      this.coinTimer -= dt;                 // coins fall on every level
      if (this.coinTimer <= 0) {
        this.items.push(new Item("coin", randInt(90, W - 90), this.level));
        this.coinTimer = rand(COIN_EVERY[0], COIN_EVERY[1]);
      }
      this.powerTimer -= dt;                // power-ups
      if (this.powerTimer <= 0) {
        this.items.push(new Item(choice(["magnet", "clock", "golden", "golden"]), randInt(100, W - 100), this.level));
        this.powerTimer = rand(POWER_EVERY[0], POWER_EVERY[1]);
      }
    }

    // ---- dust behind the running dinosaur ----
    if (d.state === "alive" && !d.airborne() && d.speed > 60 && Math.random() < 34 * dt) {
      this.fx.add("dust", d.x - d.facing * rand(10, 50), d.y - rand(0, 8), -d.facing * rand(10, 70), -rand(10, 50),
                  rand(0.4, 0.7), rand(6, 13), [244, 236, 214], { drag: 2 });
    }

    // ---- shield timer ----
    if (this.shieldT > 0) {
      this.shieldT -= dt;
      this.shieldAge += dt;
      if (this.shieldT <= 0) this.fx.sparkle(d.x, d.y - 82, [[120, 190, 255], [255, 190, 100]], 16, 300);
    }

    // ---- the dinosaur looks hungry when a fruit is close to its head ----
    d.anticipate = 0;
    if (this.scene === "play") {
      const head = d.circles()[1];
      for (const it of this.items) {
        if (it.isFruit && Math.hypot(it.x - head[0], it.y - head[1]) < 190 && it.y < head[1] + 40) {
          d.anticipate = 0.55;
          break;
        }
      }
    }

    // ---- move everything and see what happened ----
    for (const it of this.items.slice()) {
      if (!this.items.includes(it)) continue;   // it was removed earlier in this same loop (win / game over)
      it.update(this.slowT > 0 ? dt * 0.45 : dt);           // slow-motion clock: everything falls slower
      if (this.magnetT > 0 && it.kind !== "bomb" && this.scene === "play") this.pull(it, dt);
      if (it.kind === "bomb" && Math.random() < 40 * dt) {
        this.fx.add("glow", it.x + 13, it.y - 68, rand(-70, 70), rand(-150, -50), 0.4, 9, [255, 200, 90], { gravity: 240 });
      }
      if (it.y >= FLOOR_Y) {
        this.land(it);
        this.removeItem(it);
        continue;
      }
      if (this.scene !== "play") continue;
      if (it.kind === "bomb" && this.shieldT > 0) {
        const bx = d.x, by = d.y - 82;
        if (Math.hypot(it.x - bx, it.y - by) < it.radius + 138) {
          this.fx.explosion(it.x, it.y, false);
          this.fx.ring(bx, by, [120, 190, 255], 200, 0.4);
          this.audio.play("puff");
          this.shake = Math.max(this.shake, 7);
          this.removeItem(it);
          continue;
        }
      }
      for (const [cx, cy, r] of d.circles()) {
        if (Math.hypot(it.x - cx, it.y - cy) < it.radius + r) {
          this.removeItem(it);
          if (it.kind === "bomb") this.kill(it);
          else if (it.kind === "shield") this.getShield(it);
          else if (it.kind === "coin") this.getCoin(it);
          else if (it.kind === "magnet" || it.kind === "clock") this.getPower(it);
          else this.eat(it);
          break;
        }
      }
      // close call: a bomb that only just misses the dinosaur
      if (it.kind === "bomb" && !it.near && this.items.includes(it)) {
        for (const [cx, cy, r] of d.circles()) {
          if (Math.hypot(it.x - cx, it.y - cy) < it.radius + r + 42) {
            it.near = true;
            break;
          }
        }
      }
    }

    // ---- scene specific ----
    if (this.scene === "dead") {
      this.deadT += dt;
      this.dim += (0.5 - this.dim) * Math.min(1, dt * 3);
      if (this.deadT > 0.55 && !this.faintPlayed) {
        this.faintPlayed = true;
        this.audio.play("faint");
      }
      if (this.deadT > 1.3 && !this.gameOverShown) {
        this.gameOverShown = true;
        this.banner = new Banner("GAME OVER", this.runSummary(), RED[0], RED[1], null, false, 235);
        if (this.newBest) {
          this.fx.confetti(W / 2, 300, 120, 820);
          this.audio.play("levelup");
        }
        this.restartBtn.show();
        this.deadHomeBtn.cy = 592;
        this.deadHomeBtn.show();
      }
    } else if (this.scene === "win") {
      this.winT += dt;
      this.dim += (0.25 - this.dim) * Math.min(1, dt * 3);
      if (Math.random() < 40 * dt) {
        this.fx.add("confetti", rand(0, W), -20, rand(-60, 60), rand(120, 260), 5.0, rand(9, 15), choice(CONFETTI),
                    { gravity: 60, drag: 0.3, spin: rand(-9, 9) });
      }
      if (this.winT > 1.6 && !this.winBtn.visible && !this.winBtn.busy()) {
        this.winBtn.show();
        this.deadHomeBtn.cy = 562;
        this.deadHomeBtn.show();
      }
    }
  }

  /** A thing reached the ground. */
  land(it) {
    if (it.kind === "bomb") {
      this.fx.explosion(it.x, FLOOR_Y, false);
      this.audio.play("puff");
      if (it.near && this.scene === "play") this.closeCall();
    } else if (it.kind === "magnet" || it.kind === "clock") {
      this.fx.sparkle(it.x, FLOOR_Y - 10, [[255, 255, 255]], 8, 200);
    } else if (it.kind === "shield") {
      this.fx.sparkle(it.x, FLOOR_Y - 10, [[120, 190, 255]], 8, 200);
    } else if (it.kind === "coin") {
      this.fx.sparkle(it.x, FLOOR_Y - 10, [[255, 226, 90]], 6, 160);
    } else {
      this.fx.splash(it.x, FLOOR_Y - 8, FRUIT_COLORS[it.kind][0]);
    }
  }

  eat(it) {
    const golden = it.kind === "golden";
    const food = golden ? 3 : 1;
    this.score += food;
    this.combo += 1;
    this.comboT = COMBO_TIME;
    const before = comboMult(this.combo - 1), mult = comboMult(this.combo);
    const pts = 10 * food * mult;
    this.points += pts;
    this.dino.eat();
    this.foodPop = 0;
    this.audio.play("pop");
    this.fx.sparkle(it.x, it.y, FRUIT_COLORS[it.kind], 14, 320);
    this.say(new FloatText(`+${pts}`, it.x, it.y - 30));
    const head = this.dino.circles()[1];
    if (mult > before) {                    // the combo got bigger
      this.comboPop = 0;
      this.say(new FloatText(`COMBO x${mult}!`, clamp(head[0], 200, W - 200), head[1] - 90, false, "combo"));
      this.fx.ring(head[0], head[1], [255, 120, 180], 200, 0.5);
      this.audio.play("shield");
    }
    if (this.combo % 10 === 0) {            // every 10 in a row = a bonus coin
      this.addCoins(1);
      this.audio.play("coin");
      this.say(new FloatText(`${this.combo} IN A ROW! +1`, clamp(head[0], 220, W - 220), head[1] - 150, true, "power"));
    }
    if (golden) {
      this.addCoins(2);
      this.audio.play("coin");
      this.fx.sparkle(it.x, it.y, [[255, 236, 120], [255, 255, 255]], 26, 440);
      this.say(new FloatText("GOLDEN! +2", clamp(it.x, 200, W - 200), it.y - 80, true, "power"));
      this.track("golden");
    }
    this.track("fruit", food);
    this.track("combo", this.combo);
    this.track("points", this.points);
    const newLevel = this.score >= LEVEL_3_AT ? 3 : this.score >= LEVEL_2_AT ? 2 : 1;
    if (newLevel > this.level) this.levelUp(newLevel);
    if (this.score >= WIN_AT) this.win();
  }

  /** Shows a floating text; big messages stack upward so they never cover each other. */
  say(ft) {
    if (ft.style !== "gold") {
      const busy = this.floatTexts.filter(o => o.style !== "gold" && o.age < 0.7).length;
      ft.y -= busy * 62;
    }
    this.floatTexts.push(ft);
  }

  /** Magnet or slow-motion clock. */
  getPower(it) {
    const head = this.dino.circles()[1];
    if (it.kind === "magnet") this.magnetT = MAGNET_SECONDS;
    else this.slowT = SLOW_SECONDS;
    this.points += 50;
    this.audio.play("shield");
    this.fx.ring(this.dino.x, this.dino.y - 90, it.kind === "magnet" ? [255, 100, 130] : [100, 170, 255], 260, 0.55);
    this.fx.sparkle(it.x, it.y, [[255, 255, 255], [255, 236, 120]], 20, 380);
    this.say(new FloatText(it.kind === "magnet" ? "MAGNET!" : "SLOW MOTION!", clamp(head[0], 200, W - 200), head[1] - 90, false, "power"));
    this.track("power");
    this.track("points", this.points);
  }

  /** The magnet pulls fruit, coins and power-ups toward the dinosaur (not bombs!). */
  pull(it, dt) {
    const tx = this.dino.x, ty = this.dino.y - 90;
    const dx = tx - it.x, dy = ty - it.y, dist = Math.hypot(dx, dy);
    if (dist > 560) return;
    const k = Math.min(1, dt * (2.2 + 4 * (1 - dist / 560)));
    it.baseX += dx * k;
    it.y += dy * k * 0.9;
    it.amp *= 0.9;
    if (Math.random() < 12 * dt) this.fx.add("glow", it.x, it.y, rand(-30, 30), rand(-30, 30), 0.35, 10, [255, 120, 140], { drag: 3 });
  }

  closeCall() {
    this.points += 25;
    const head = this.dino.circles()[1];
    this.say(new FloatText("CLOSE ONE! +25", clamp(head[0], 200, W - 200), head[1] - 120, false, "close"));
    this.audio.play("click");
    this.track("close");
    this.track("points", this.points);
  }

  /** End of a game: save the best score. */
  finishRun() {
    this.track("points", this.points);
    if (this.points > this.save.best) {
      this.save.best = this.points;
      this.newBest = true;
      writeSave(this.save);
    }
    this.combo = 0;
    this.comboT = 0;
    this.magnetT = 0;
    this.slowT = 0;
  }

  runSummary() {
    return this.newBest ? `NEW BEST SCORE: ${this.points}!` : `SCORE ${this.points}   •   BEST ${this.save.best}`;
  }

  levelUp(level) {
    this.level = level;
    this.track("level", level);
    this.levelPulse = 0;
    this.setWorld(level);
    this.banner = new Banner(`LEVEL ${level}`, null, GOLD[0], GOLD[1], 2.2);
    this.flash = 0.7;
    this.audio.play("levelup");
    this.fx.confetti(W / 2, 330, 90, 760);
    this.spawnTimer = Math.max(this.spawnTimer, 1.3);
    this.bombGrace = 2.5;
  }

  getShield(it) {
    this.track("power");
    this.shieldT = SHIELD_SECONDS;
    this.shieldAge = 0;
    this.audio.play("shield");
    this.fx.ring(this.dino.x, this.dino.y - 82, [120, 190, 255], 240, 0.5);
    this.fx.sparkle(it.x, it.y, [[120, 190, 255], [255, 190, 100], [255, 255, 255]], 20, 380);
  }

  kill(it) {
    this.scene = "dead";
    this.deadT = 0;
    this.shieldT = 0;
    this.dino.die();
    this.banner = null;
    this.fx.explosion(it.x, it.y, true);
    this.hitStop = 0.35;
    this.finishRun();
    this.shake = 24;
    this.flash = 0.9;
    this.audio.play("boom");
  }

  win() {
    this.scene = "win";
    this.winT = 0;
    this.shieldT = 0;
    this.dino.cheer();
    for (const it of this.items) this.fx.sparkle(it.x, it.y, [[255, 244, 150], [255, 255, 255]], 8, 240);
    this.items = [];
    this.finishRun();
    this.banner = new Banner("YOU WIN!", this.runSummary(), GOLD[0], GOLD[1], null, true, 235);
    this.flash = 0.6;
    this.audio.play("win");
    this.fx.confetti(W / 2, 420, 120, 820);
  }

  // ---------------------------------------------------------------- drawing: world and things
  drawWorld(ctx) {
    if (!this.prevWorld) {
      this.world.draw(ctx);
    } else {
      this.prevWorld.draw(ctx);
      this.world.draw(this.fadeCtx);
      ctx.globalAlpha = easeInOut(this.mix);
      ctx.drawImage(this.fadeBuf, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  drawDinoShadow(ctx, d, scale = 1) {
    const sy = Math.max(scale > 1 ? STAND_Y + 12 : STAND_Y, d.y);
    const height = sy - d.y;
    const k = clamp(1 - height / 520, 0.35, 1);
    const w = Math.floor(150 * k * scale / 8) * 8;
    const sh = softShadow(w, Math.max(Math.floor(w * 0.22 / 4) * 4, 8), 140);
    drawShadow(ctx, sh, d.x - w / 2, sy - 8, k);
  }

  drawItem(ctx, it) {
    const a = this.assets;
    const r = it.radius;
    // soft drop shadow behind the picture
    const gs = Math.floor(r * 2.3 / 4) * 4;
    ctx.drawImage(softShadow(gs, gs, 70), it.x - gs / 2 + 6, it.y - gs / 2 + 10);
    if (it.kind === "bomb") {
      ctx.drawImage(a.sprites.bomb, it.x - 50, it.y - 74);
      const fl = 17 + 6 * Math.sin(this.t * 31 + it.phase) + 3 * Math.sin(this.t * 47);
      drawFlame(ctx, it.x + 13, it.y - 68, fl, 34 + 4 * Math.sin(this.t * 25), true);
    } else if (it.kind === "shield") {
      addGlow(ctx, it.x, it.y, 62 + 8 * Math.sin(this.t * 6), [60, 130, 255], 1.5);
      drawRotated(ctx, a.sprites.shield, it.x, it.y, Math.sin(it.age * 3.2) * 10);
    } else if (it.kind === "golden") {        // golden apple: glows and twinkles
      addGlow(ctx, it.x, it.y, 70 + 8 * Math.sin(this.t * 6), [170, 130, 20], 1.5);
      drawRotated(ctx, a.sprites.golden, it.x, it.y, it.angle);
      const k = 0.5 + 0.5 * Math.sin(this.t * 8 + it.phase);
      fillPoly(ctx, [255, 255, 220], starPoints(it.x + 26, it.y - 22, 10 * k + 3, 3 * k + 1, this.t, 4));
    } else if (it.kind === "magnet" || it.kind === "clock") {
      addGlow(ctx, it.x, it.y, 66 + 8 * Math.sin(this.t * 6), it.kind === "magnet" ? [170, 40, 60] : [40, 110, 210], 1.5);
      drawRotated(ctx, a.sprites[it.kind], it.x, it.y, Math.sin(it.age * 3) * 14);
    } else if (it.kind === "coin") {          // a spinning gold coin
      addGlow(ctx, it.x, it.y, 56 + 6 * Math.sin(this.t * 7), [150, 110, 20], 1.6);
      const coin = makeCoin(28);
      const spin = Math.cos(it.age * 5 + it.phase);
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.scale(Math.max(Math.abs(spin), 0.14), 1);
      ctx.drawImage(coin, -coin.width / 2, -coin.height / 2);
      ctx.restore();
    } else {
      drawRotated(ctx, a.sprites[it.kind], it.x, it.y, it.angle);
    }
  }

  /** A shadow on the ground that grows as the thing gets close. */
  drawItemGroundShadow(ctx, it) {
    const closeness = clamp(1 - (FLOOR_Y - it.y) / 560, 0, 1);
    const w = Math.floor(lerp(26, 78, closeness) / 6) * 6;
    const hh = Math.max(Math.floor(w * 0.28 / 2) * 2, 6);
    drawShadow(ctx, softShadow(w, hh, 120), it.x - w / 2, FLOOR_Y + 6 - hh / 2, 0.25 + 0.75 * closeness);
  }

  drawBubble(ctx) {
    if (this.shieldT <= 0) return;
    if (this.shieldT < 1.2 && Math.floor(this.shieldT * 8) % 2 === 0) return;   // blinks when about to run out
    const pop = easeOutBack(this.shieldAge / 0.3, 2.0);
    const s = pop * (1 + 0.03 * Math.sin(this.t * 6));
    const size = Math.max(300 * s, 4);
    ctx.drawImage(this.assets.bubble, this.dino.x - size / 2, this.dino.y - 82 - size / 2, size, size);
  }

  drawPlayScene(ctx) {
    this.drawWorld(ctx);
    this.drawDinoShadow(ctx, this.dino);
    for (const it of this.items) this.drawItemGroundShadow(ctx, it);
    for (const it of this.items) this.drawItem(ctx, it);
    if (this.magnetT > 0) {                  // magnet: pink rings pulling in
      const cx = this.dino.x, cy = this.dino.y - 90;
      const fade = Math.min(1, this.magnetT);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 3; k++) {
        const r = 230 - mod(this.t * 170 + k * 77, 200);
        ctx.globalAlpha = clamp(r / 230, 0, 1) * 0.55 * fade;
        strokeCircle(ctx, [255, 90, 130], cx, cy, r, 5);
      }
      ctx.restore();
    }
    this.dino.draw(ctx, this.t, 1, this.skin);
    this.drawBubble(ctx);
    this.fx.draw(ctx);
    this.world.drawForeground(ctx);
    ctx.drawImage(this.assets.vignette, 0, 0);
    if (this.slowT > 0) {                    // slow motion: the world turns a little blue
      const k = Math.min(1, this.slowT, (SLOW_SECONDS - this.slowT) * 4);
      ctx.fillStyle = `rgba(60,110,255,${0.22 * k})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---------------------------------------------------------------- drawing: home screen
  drawHomeScene(ctx) {
    this.drawWorld(ctx);
    const hd = this.homeDino;
    this.drawDinoShadow(ctx, hd, 1.5);
    hd.draw(ctx, this.t, 1.5, this.skin);
    const a = this.assets;
    const decor = [["apple", 340, 330, 0], ["banana", 1090, 300, 1.7], ["grapes", 990, 520, 3.1], ["bomb", 1160, 500, 4.4]];
    for (const [kind, x, y0, ph] of decor) {
      const y = y0 + Math.sin(this.t * 1.6 + ph) * 12;
      if (kind === "bomb") {
        ctx.drawImage(a.sprites.bomb, x - 50, y - 74);
        drawFlame(ctx, x + 13, y - 68, 17 + 6 * Math.sin(this.t * 31), 34, false);
      } else {
        drawRotated(ctx, a.sprites[kind], x, y, Math.sin(this.t + ph) * 14);
      }
    }
    this.world.drawForeground(ctx);
    ctx.drawImage(a.vignette, 0, 0);
  }

  drawHomeUi(ctx) {
    const t = this.t;
    const cx = W / 2;
    const title = fancyText("THE DINO", "title", 170, [150, 214, 255], [24, 80, 226],
                            { outline: [6, 14, 56], outlinePx: 9, shadow: [0, 10], shadowAlpha: 150 });
    const s = 1 + 0.018 * Math.sin(t * 2.2);
    const ty = 156 + Math.sin(t * 1.6) * 6;
    addGlow(ctx, cx, ty, 380, [110, 60, 20], 2.0);
    drawCentered(ctx, title, cx, ty, s);
    const twinkles = [[-390, -60, 26, 0], [400, -30, 20, 1.5], [-330, 70, 16, 3], [350, 80, 24, 4.5], [60, -118, 14, 2.2]];
    for (const [dx, dy, size, ph] of twinkles) {
      const k = 0.5 + 0.5 * Math.sin(t * 3 + ph);
      fillPoly(ctx, [255, 244, 170], starPoints(cx + dx, ty + dy, size * (0.5 + 0.5 * k), size * 0.22 * (0.5 + 0.5 * k), t * 0.5 + ph, 4));
    }
    const sub = fancyText("CATCH THE FRUIT  -  DODGE THE BOMBS", "ui", 30, [255, 255, 255], [214, 232, 255],
                          { outline: [14, 20, 60], outlinePx: 3, shadow: [0, 3], shadowAlpha: 120 });
    drawCentered(ctx, sub, cx, 270);
    if (this.save.best > 0) {                // best score under the PLAY button
      const best = fancyText(`BEST  ${this.save.best}`, "title", 38, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 3, shadow: [0, 3], shadowAlpha: 120 });
      const total = 44 + best.width;
      drawTrophy(ctx, cx - total / 2 + 16, 522, 17);
      ctx.drawImage(best, cx - total / 2 + 44, 522 - best.height / 2);
    }
    if (!IS_TOUCH) {
      const foot = fancyText("F = full screen", "ui", 18, [255, 255, 255], [220, 230, 255],
                             { outline: [14, 20, 60], outlinePx: 2, shadow: [0, 2], shadowAlpha: 100 });
      ctx.drawImage(foot, 24, H - 40);
    }
  }

  // ---------------------------------------------------------------- drawing: HUD
  drawHud(ctx) {
    this.drawFruitCounter(ctx);
    this.drawScorePill(ctx);
    this.drawPowerTimers(ctx);
    this.drawMissionToasts(ctx);
    if (!this.save.tutorial && this.scene === "play" && this.dino.state === "alive" && !this.paused) this.drawTutorial(ctx);
    drawCoinPill(ctx, W - 24 - COIN_PILL_W, 18, this.save.coins, this.coinPop);
  }

  /** SCORE in the top middle, with the combo timer and multiplier. */
  drawScorePill(ctx) {
    const w = 250, h = 80, x = W / 2 - w / 2, y = 18;
    if (!this._spPanel) this._spPanel = makePanel(w, h, 24);
    ctx.drawImage(this._spPanel, x, y);
    const label = fancyText("SCORE", "ui", 15, [130, 148, 196], [100, 118, 170], { outlinePx: 0, shadow: [0, 0], shadowAlpha: 0 });
    ctx.drawImage(label, x + w / 2 - label.width / 2, y + 8);
    const num = fancyText(String(this.points), "title", 38, [112, 186, 255], [16, 66, 214], { outlinePx: 3, shadow: [0, 3], shadowAlpha: 80 });
    drawCentered(ctx, num, x + w / 2, y + 42);
    if (this.combo >= 2 && this.comboT > 0 && this.scene === "play") {
      const mult = comboMult(this.combo);
      drawBar(ctx, x + 34, y + 64, w - 68, 7, this.comboT / COMBO_TIME, [255, 210, 100], [255, 120, 40]);
      const pop = this.comboPop < 0.45 ? Math.sin(this.comboPop / 0.45 * PI) : 0;
      const r = 27 * (1 + 0.3 * pop);
      const bx = x + w + 8, by = y + h / 2;
      if (mult > 1) addGlow(ctx, bx, by, r * 2.4, [150, 40, 90], 1.5, 0.8);
      fillCircle(ctx, [0, 0, 0], bx, by, r + 4);
      ctx.fillStyle = linearGradient(ctx, 0, by - r, 0, by + r, mult > 1 ? [[0, [255, 220, 120]], [1, [255, 70, 140]]] : [[0, [255, 255, 255]], [1, [190, 210, 240]]]);
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.fill();
      const mt = fancyText(`x${mult}`, "title", 30, [255, 255, 255], [255, 240, 240], { outline: [60, 0, 30], outlinePx: 3, shadow: [0, 2], shadowAlpha: 80 });
      drawCentered(ctx, mt, bx, by, 1 + 0.2 * pop);
      const cnt = fancyText(`${this.combo} IN A ROW`, "ui", 16, [255, 255, 255], [255, 230, 240], { outline: [60, 0, 30], outlinePx: 2, shadow: [0, 2], shadowAlpha: 80 });
      drawCentered(ctx, cnt, x + w / 2, y + h + 16);
    }
  }

  /** Little round timers for magnet, slow motion and shield. */
  drawPowerTimers(ctx) {
    const a = this.assets.sprites;
    const list = [];
    if (this.magnetT > 0) list.push([this.magnetT, MAGNET_SECONDS, a.magnet]);
    if (this.slowT > 0) list.push([this.slowT, SLOW_SECONDS, a.clock]);
    if (this.shieldT > 0) list.push([this.shieldT, SHIELD_SECONDS, a.shield]);
    list.forEach(([left, total, spr], i) => {
      if (left < 1.2 && Math.floor(left * 8) % 2 === 0) return;     // blinks when almost over
      const cx = 24 + 30 + i * 70, cy = 18 + 76 + 42;
      fillCircle(ctx, [0, 0, 0], cx, cy, 30);
      fillCircle(ctx, [255, 255, 255], cx, cy, 26);
      drawCentered(ctx, spr, cx, cy, 34 / Math.max(spr.width, spr.height));
      const frac = clamp(left / total, 0, 1);
      ctx.strokeStyle = paint(lerpColor([255, 70, 70], [80, 220, 100], frac));
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, 27.5, -PI / 2, -PI / 2 + TAU * frac);
      ctx.stroke();
    });
  }

  /** "MISSION COMPLETE!" slides down from the top. */
  drawMissionToasts(ctx) {
    const mt = this.missionToasts[0];
    if (!mt) return;
    if (!mt.img) {
      const w = 600, h = 70;
      const c = makePanel(w, h, 22, BTN_GREEN.top, BTN_GREEN.bottom, [0, 0, 0], 4, BTN_GREEN.rim);
      const cctx = c.getContext("2d");
      const a = fancyText("MISSION COMPLETE!", "title", 26, [255, 255, 255], [226, 255, 226], { outline: [8, 64, 24], outlinePx: 3, shadow: [0, 2], shadowAlpha: 70 });
      const b = fancyText(mt.text, "ui", 18, [255, 255, 255], [240, 255, 240], { outline: [8, 64, 24], outlinePx: 2, shadow: [0, 0], shadowAlpha: 0 });
      cctx.drawImage(a, (w - a.width) / 2, 6);
      cctx.drawImage(b, (w - b.width) / 2, 38);
      mt.img = c;
    }
    const inT = easeOutBack(Math.min(mt.t / 0.4, 1), 1.6);
    const outT = mt.t > 2.5 ? easeInOut((mt.t - 2.5) / 0.5) : 0;
    const y = lerp(-60, 150, inT) - outT * 220;
    drawCentered(ctx, mt.img, W / 2, y);
  }

  /** First game ever: a finger shows how to drag the dinosaur. */
  drawTutorial(ctx) {
    const d = this.dino;
    const sx = d.x + 10, sy = d.y - 100;
    const p = mod(this.t * 0.7, 1);
    const m = easeInOut(clamp((p - 0.15) / 0.6, 0, 1));
    if (IS_TOUCH) {                         // phones: show how the joystick works
      const [jx, jy] = JOY_HOME;
      if (this.joy) this.drawJoystick(ctx, this.joy.base, this.joy.knob, 1);
      else this.drawJoystick(ctx, JOY_HOME, [jx + 80 * m, jy - 40 * m], 0.9);
      const tip = fancyText("TOUCH AND SLIDE!", "title", 44, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 4, shadow: [0, 4], shadowAlpha: 120 });
      drawCentered(ctx, tip, jx + 120, jy - 180);
      return;
    }
    const hx = sx + 190 * m, hy = sy - 70 * m;
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 190, sy - 70);
    ctx.stroke();
    ctx.restore();
    if (p < 0.2) strokeCircle(ctx, [255, 255, 255], sx, sy, 14 + p * 120, 4);     // the press
    fillCircle(ctx, [0, 0, 0], hx, hy, 23);
    fillCircle(ctx, [255, 236, 210], hx, hy, 19);
    fillCircle(ctx, [255, 255, 255], hx - 5, hy - 6, 6);
    const txt = fancyText("DRAG THE DINO!", "title", 44, GOLD[0], GOLD[1], { outline: [20, 10, 40], outlinePx: 4, shadow: [0, 4], shadowAlpha: 120 });
    drawCentered(ctx, txt, clamp(d.x + 90, 200, W - 200), clamp(d.y - 260, 150, H - 100), 1 + 0.04 * Math.sin(this.t * 5));
  }

  /** Small counter in the top left: fruit + "12 / 35" (fruits needed for the next level). */
  drawFruitCounter(ctx) {
    const w = 250, h = 76, x = 24, y = 18;
    if (!this._fcPanel) this._fcPanel = makePanel(w, h, 24);
    let k = 1;
    if (this.levelPulse < 0.9) {            // glows when you reach a new level
      const u = clamp(this.levelPulse / 0.9, 0, 1);
      addGlow(ctx, x + w / 2, y + h / 2, 220 * Math.sin(u * PI) + 8, [90, 120, 40], 1.6);
      k = 1 + 0.08 * Math.sin(u * PI);
    }
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(k, k);
    ctx.translate(-w / 2, -h / 2);
    ctx.drawImage(this._fcPanel, 0, 0);
    const pop = clamp(this.foodPop / 0.4, 0, 1);
    const bump = Math.sin(pop * PI);       // 0 -> 1 -> 0 right after catching a fruit
    const icon = this.assets.sprites[this.fruitList()[0]];
    const isz = 54 * (1 + 0.25 * bump);
    const ih = isz * icon.height / icon.width;
    ctx.drawImage(icon, 46 - isz / 2, h / 2 - ih / 2, isz, ih);
    const [lo, hi] = { 1: [0, LEVEL_2_AT], 2: [LEVEL_2_AT, LEVEL_3_AT], 3: [LEVEL_3_AT, WIN_AT] }[this.level];
    const col = pop < 1 ? [[255, 246, 150], [255, 160, 30]] : [[112, 186, 255], [16, 66, 214]];
    const num = fancyText(String(this.score), "title", 40, col[0], col[1], { outlinePx: 3, shadow: [0, 3], shadowAlpha: 80 });
    const goal = fancyText(`/ ${hi}`, "title", 26, [190, 204, 236], [140, 158, 205], { outline: [10, 20, 60], outlinePx: 2, shadow: [0, 2], shadowAlpha: 60 });
    const ns = 1 + 0.25 * bump;
    ctx.drawImage(num, 86, 34 - num.height * ns / 2, num.width * ns, num.height * ns);
    ctx.drawImage(goal, 86 + num.width + 10, 40 - goal.height / 2);
    drawBar(ctx, 88, 58, w - 108, 9, (this.score - lo) / (hi - lo), [120, 232, 110], [46, 170, 70]);
    ctx.restore();
  }

  drawFloatTexts(ctx) {
    for (const ft of this.floatTexts) {
      const u = ft.age / ft.life;
      const st = FLOAT_STYLES[ft.style] || FLOAT_STYLES.gold;
      const img = fancyText(ft.text, "title", st.size, st.top, st.bottom, { outline: st.outline, outlinePx: 4, shadow: [0, 3], shadowAlpha: 100 });
      const s = Math.max(easeOutBack(Math.min(u / 0.2, 1), 2.5), 0.01);
      ctx.globalAlpha = 1 - clamp((u - 0.55) / 0.45, 0, 1);
      drawCentered(ctx, img, ft.x, ft.y, s);
      if (ft.coin) drawCentered(ctx, makeCoin(18), ft.x + img.width * s / 2 + 18, ft.y, s);
      ctx.globalAlpha = 1;
    }
  }

  drawBanner(ctx) {
    const b = this.banner;
    if (!b) return;
    const t = b.t;
    let alpha = 1;
    if (b.hold !== null) alpha = 1 - clamp((t - (b.hold - 0.5)) / 0.5, 0, 1);
    const pop = easeOutBack(t / 0.45, 2.4);
    const cy = b.cy - (1 - alpha) * 40;
    if (b.rays && alpha > 0) {
      const rays = this.assets.rays;
      const sc = Math.max(1.6 * Math.min(pop, 1.1), 0.01);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = clamp(150 / 255 * alpha * clamp(t / 0.3, 0, 1), 0, 1);
      ctx.translate(W / 2, cy);
      ctx.rotate(-t * 40 * PI / 180);
      ctx.scale(sc, sc);
      ctx.drawImage(rays, -rays.width / 2, -rays.height / 2);
      ctx.restore();
    }
    const text = fancyText(b.text, "title", 150, b.top, b.bottom, { outline: [20, 10, 40], outlinePx: 8, shadow: [0, 10], shadowAlpha: 150 });
    const s = Math.max(pop, 0.01) * (1 + 0.02 * Math.sin(t * 5));
    ctx.globalAlpha = alpha;
    drawCentered(ctx, text, W / 2, cy, s);
    if (b.sub) {
      const sub = fancyText(b.sub, "ui", 40, [255, 255, 255], [222, 236, 255], { outline: [14, 20, 60], outlinePx: 3, shadow: [0, 3], shadowAlpha: 120 });
      ctx.globalAlpha = alpha * clamp((t - 0.25) / 0.3, 0, 1);
      drawCentered(ctx, sub, W / 2, cy + 112);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- drawing: everything
  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.5 && !this.paused) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, H);
      ctx.translate(Math.round(rand(-this.shake, this.shake)), Math.round(rand(-this.shake, this.shake)));
    }
    if (this.scene === "home") this.drawHomeScene(ctx);
    else this.drawPlayScene(ctx);
    ctx.restore();
    if (this.scene === "home") {
      this.drawHomeUi(ctx);
      this.playBtn.draw(ctx);
      this.skinsBtn.draw(ctx);
      this.shopBtn.draw(ctx);
      this.settingsBtn.draw(ctx);
      this.missionsBtn.draw(ctx);
      this.drawSkinsLabel(ctx);
      this.fx.draw(ctx);
      this.skinsWin.draw(ctx);
      this.shopWin.draw(ctx);
      this.settingsWin.draw(ctx);
      this.missionsWin.draw(ctx);
    } else {
      if (this.dim > 0.01) {
        ctx.fillStyle = `rgba(0,0,0,${this.dim})`;
        ctx.fillRect(0, 0, W, H);
      }
      this.drawHud(ctx);
      this.drawFloatTexts(ctx);
      this.drawBanner(ctx);
      if (IS_TOUCH && this.scene === "play" && !this.paused && this.dino.state === "alive" && this.save.tutorial) {
        if (this.joy) this.drawJoystick(ctx, this.joy.base, this.joy.knob, 1);
        else this.drawJoystick(ctx, JOY_HOME, JOY_HOME, 0.5);
      }
      this.restartBtn.draw(ctx);
      this.winBtn.draw(ctx);
      this.deadHomeBtn.draw(ctx);
      if (this.scene === "play" && !this.paused) this.pauseBtn.draw(ctx);
      if (this.paused) this.drawPauseMenu(ctx);
    }
    if (this.flash > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(this.flash, 1) * 0.8})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawTransition(ctx);
  }
}


// =============================================================================
//  START THE GAME
// =============================================================================
const LOAD_STEPS = 78;   // how many pieces the loading screen counts (15 sounds + 63 picture steps)

/** The loading screen: a title and a bar that fills up. */
function drawLoading(ctx, frac) {
  ctx.fillStyle = paint([20, 18, 60]);
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = paint([230, 236, 255]);
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Loading THE DINO...", W / 2, H / 2 - 40);
  ctx.textAlign = "left";
  const barW = 600, barH = 34;
  const x = W / 2 - barW / 2, y = H / 2;
  roundRectPath(ctx, x - 4, y - 4, barW + 8, barH + 8, 21);
  ctx.fillStyle = "#000";
  ctx.fill();
  roundRectPath(ctx, x, y, barW, barH, 17);
  ctx.fillStyle = paint([40, 50, 110]);
  ctx.fill();
  const fill = barW * clamp(frac, 0, 1);
  if (fill > barH) {
    roundRectPath(ctx, x, y, fill, barH, 17);
    ctx.fillStyle = paint([90, 170, 255]);
    ctx.fill();
    roundRectPath(ctx, x + 10, y + 5, fill - 20, 8, 4);
    ctx.fillStyle = paint([170, 215, 255]);
    ctx.fill();
  }
}

/** Makes the game as big as possible on the screen while keeping its shape (16:9). */
function fitCanvas(canvas) {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * s) + "px";
  canvas.style.height = Math.floor(H * s) + "px";
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));

async function main() {
  const canvas = document.getElementById("game");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  fitCanvas(canvas);
  window.addEventListener("resize", () => fitCanvas(canvas));
  drawLoading(ctx, 0);

  // wait (at most 3 seconds) for the fonts, so all the text pictures use them
  try {
    await Promise.race([
      Promise.all([document.fonts.load('80px "Anton"'), document.fonts.load('900 30px "Nunito"')]),
      new Promise(resolve => setTimeout(resolve, 3000)),
    ]);
  } catch (e) { /* no fonts: the backup fonts are used */ }

  // the loading screen: make all the sounds and pictures, moving the bar after each step
  const audio = new GameAudio();
  const assets = new Assets(loadSkin());
  let done = 0;
  for (const steps of [audio.buildSteps(), assets.buildSteps()]) {
    for (const _ of steps) {
      done += 1;
      drawLoading(ctx, done / LOAD_STEPS);
      await nextFrame();                    // give the browser a moment so nothing freezes
    }
  }

  const game = new Game(canvas, audio, assets);

  // ---- mouse, finger and keyboard ----
  const toGame = e => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  };
  canvas.addEventListener("pointerdown", e => {
    e.preventDefault();
    audio.unlock();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (e.button === 0 || e.pointerType !== "mouse") game.pointerDown(toGame(e), e.pointerType !== "mouse", e.pointerId);
  });
  canvas.addEventListener("pointermove", e => game.pointerMove(toGame(e), e.pointerId));
  const release = e => {
    audio.unlock();
    game.pointerUp(e.pointerType !== "mouse", toGame(e), e.pointerId);
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("wheel", e => {
    if (!game.activeWin()) return;
    e.preventDefault();
    game.wheel(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
  }, { passive: false });
  const MOVE_KEYS = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  window.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      KEYS_DOWN.add(k);
      if (k.startsWith("arrow")) e.preventDefault();      // stop the page from scrolling
    }
    if (e.key === "f" || e.key === "F") setFullscreen(!isFullscreen());
    else if (e.key === "p" || e.key === "P") game.togglePause();
    else if (e.key === "Escape") game.onEscape();
    audio.unlock();
  });
  window.addEventListener("keyup", e => KEYS_DOWN.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => KEYS_DOWN.clear());   // no stuck keys when you click away
  // switching to another tab or app pauses the game
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      game.pauseGame();
      audio.sleep();
    } else if (navigator.userActivation === undefined || navigator.userActivation.hasBeenActive) {
      audio.unlock();
    }
  });

  // ---- the game loop: runs about 60 times per second ----
  let last = performance.now();
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    game.update(dt);
    game.draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

main();
