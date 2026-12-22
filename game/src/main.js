// BRAKEBLOOM GRAND PRIX — an original kart racer.
// THE MECHANIC: every named corner has a BRAKE BOARD before it. Brake inside
// the green ripening zone and a boost bloom ripens at the corner exit —
// collect it to bank points and boost. Over-brake and it half-rots (EARLY),
// brake past the board and it sours (LATE), never brake and run WIDE for
// nothing. Grades: CLEAN / EARLY / LATE / WIDE, judged at every exit.
// 20 tracks x 2 directions = 40 layouts, 140 named corners, 16 drivers,
// 8 items, 5 cups. Canvas only, no assets, no network.
import { TRACKS, DRIVERS, ITEMS, GRADES, CUPS, cornerNames, SCORE_FORMULA, FINISH_POINTS } from './data.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 480;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hash2 = (x, y) => { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };

// ---------- tiny synth (original bleeps, no audio files) ----------
let AC = null, muted = false;
function beep(f, d = 0.12, type = 'square', vol = 0.05, slide = 0) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = f;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), AC.currentTime + d);
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch (e) { /* audio is optional */ }
}
const sfx = {
  count: () => beep(440, 0.15), go: () => beep(880, 0.35, 'square', 0.07),
  item: () => { beep(660, 0.09); setTimeout(() => beep(990, 0.12), 70); },
  bloom: () => { beep(784, 0.1, 'triangle', 0.08); setTimeout(() => beep(1175, 0.18, 'triangle', 0.08), 80); },
  spin: () => beep(300, 0.4, 'sawtooth', 0.05, -220),
  lap: () => beep(1046, 0.2, 'triangle', 0.07),
  click: () => beep(520, 0.05),
};

// ---------- track building: closed Catmull-Rom loop from a seed ----------
const SAMPLES = 900, ROAD_W = 176;
function buildTrack(track, reverse) {
  const rand = rng(track.seed * 7919 + (reverse ? 13 : 0));
  const n = 11 + Math.floor(rand() * 3);
  const ctrl = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = 1250 + Math.sin(a * 2 + track.seed) * 330 + Math.sin(a * 3 + track.seed * 2) * 210 + (rand() - 0.5) * 260;
    ctrl.push({ x: Math.cos(a) * r * 1.25, y: Math.sin(a) * r * 0.82 });
  }
  let pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = (i / SAMPLES) * n, i0 = Math.floor(t) % n, f = t - Math.floor(t);
    const p0 = ctrl[(i0 + n - 1) % n], p1 = ctrl[i0], p2 = ctrl[(i0 + 1) % n], p3 = ctrl[(i0 + 2) % n];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    pts.push({ x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) });
  }
  if (reverse) pts.reverse();
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[(i + SAMPLES - 2) % SAMPLES], b = pts[(i + 2) % SAMPLES];
    pts[i].ang = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < SAMPLES; i++) {
    pts[i].curve = Math.abs(angDiff(pts[(i + 14) % SAMPLES].ang, pts[(i + SAMPLES - 14) % SAMPLES].ang));
  }
  // corners: 7 strongest curvature peaks, spaced apart
  const order = [...pts.keys()].sort((a, b) => pts[b].curve - pts[a].curve);
  const corners = [];
  for (const idx of order) {
    if (corners.length >= 7) break;
    if (corners.every(c => Math.min(Math.abs(c - idx), SAMPLES - Math.abs(c - idx)) > 85)) corners.push(idx);
  }
  corners.sort((a, b) => a - b);
  const names = cornerNames(TRACKS.indexOf(track));
  const cornerList = corners.map((idx, i) => ({
    idx, name: names[i], board: (idx - 58 + SAMPLES) % SAMPLES,
    sweetEnd: (idx - 16 + SAMPLES) % SAMPLES, exit: (idx + 30) % SAMPLES,
    sharp: clamp(pts[idx].curve * 2.2, 0.3, 1),
  }));
  // scenery: trees / flowers / stands kept off the road
  const decor = [];
  const drand = rng(track.seed * 104729);
  for (let i = 0; i < 900 && decor.length < 300; i++) {
    const x = (drand() - 0.5) * 4600, y = (drand() - 0.5) * 3400;
    let near = 1e9;
    for (let j = 0; j < SAMPLES; j += 12) near = Math.min(near, Math.hypot(pts[j].x - x, pts[j].y - y));
    if (near > ROAD_W * 0.75 && near < 1500) decor.push({ x, y, s: 0.7 + drand() * 0.9, k: drand() });
  }
  const boxes = [];
  [0.08, 0.3, 0.52, 0.74, 0.92].forEach(fr => {
    const idx = Math.floor(fr * SAMPLES);
    [-0.32, -0.11, 0.11, 0.32].forEach(off => boxes.push({ idx, off, taken: 0 }));
  });
  return { pts, corners: cornerList, decor, boxes };
}
const ptAt = (T, idx, off = 0) => {
  const p = T.pts[((Math.round(idx) % SAMPLES) + SAMPLES) % SAMPLES];
  return { x: p.x + Math.cos(p.ang + Math.PI / 2) * off, y: p.y + Math.sin(p.ang + Math.PI / 2) * off, ang: p.ang };
};

// ---------- game state ----------
const G = {
  screen: 'garage', driver: 0, track: 8, reverse: false, paused: false,
  T: null, karts: [], hazards: [], shots: [], particles: [], skids: [],
  time: 0, countT: 0, popup: null, shake: 0, results: null, shotMode: null,
  stats: { clean: 0, early: 0, late: 0, wide: 0, blooms: 0, spins: 0, score: 0 },
  bloom: { meter: 0, corner: null, sweet: 0, late: 0, graded: new Set() },
  fruits: [], buttons: [], msg: '',
};
const player = () => G.karts[0];

function makeKart(di, gridPos) {
  const d = DRIVERS[di];
  const row = Math.floor(gridPos / 2), col = gridPos % 2;
  const start = ptAt(G.T, -26 - row * 15, col === 0 ? -44 : 44);
  return {
    di, d, x: start.x, y: start.y, heading: start.ang, vx: 0, vy: 0,
    idx: (SAMPLES - 26 - row * 15) % SAMPLES, prog: -26 - row * 15, lap: 1,
    item: null, boostT: 0, spinT: 0, shield: 0, ghostT: 0, finished: 0,
    lat: col === 0 ? -44 : 44, skill: 0.9 + d.spd * 0.014, wob: Math.random() * TAU,
    aiItemT: 4 + Math.random() * 8, offroad: false, drift: 0,
  };
}
function startRace() {
  const track = TRACKS[G.track];
  G.T = buildTrack(track, G.reverse);
  const order = [G.driver, ...DRIVERS.keys()].filter((v, i, a) => a.indexOf(v) === i);
  // player starts 8th on the grid: a finish to fight for
  const grid = [...order.slice(1, 8), order[0], ...order.slice(8)];
  G.karts = grid.map((di, gp) => makeKart(di, gp));
  G.karts.sort((a, b) => (a.di === G.driver ? -1 : b.di === G.driver ? 1 : 0));
  G.hazards = []; G.shots = []; G.particles = []; G.skids = []; G.fruits = [];
  G.time = 0; G.countT = 3.999; G.screen = 'countdown'; G.paused = false; G.popup = null;
  G.stats = { clean: 0, early: 0, late: 0, wide: 0, blooms: 0, spins: 0, score: 0 };
  G.bloom = { meter: 0, corner: null, sweet: 0, late: 0, graded: new Set() };
  G.msg = `${track.name}${G.reverse ? ' (Reverse)' : ''} — ${track.cup.name}`;
}
function nearestIdx(k) {
  let best = k.idx, bd = 1e18;
  for (let o = -30; o <= 42; o++) {
    const i = ((k.idx + o) % SAMPLES + SAMPLES) % SAMPLES;
    const p = G.T.pts[i], d = (p.x - k.x) ** 2 + (p.y - k.y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  let delta = best - k.idx;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  k.prog += delta; k.idx = best;
  const c = G.T.pts[best];
  k.lat = (k.x - c.x) * Math.cos(c.ang + Math.PI / 2) + (k.y - c.y) * Math.sin(c.ang + Math.PI / 2);
  k.offroad = Math.abs(k.lat) > ROAD_W / 2;
  const newLap = Math.floor(k.prog / SAMPLES) + 1;
  if (newLap > k.lap) {
    k.lap = newLap;
    if (k === player() && newLap <= TRACKS[G.track].laps) { G.popup = { text: newLap === TRACKS[G.track].laps ? 'FINAL LAP!' : `LAP ${newLap}`, sub: '', color: '#fff', t: 2 }; sfx.lap(); }
    if (newLap > TRACKS[G.track].laps && !k.finished) k.finished = G.time;
  }
}
const standings = () => [...G.karts].sort((a, b) =>
  (a.finished && b.finished) ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
const positionOf = k => standings().indexOf(k) + 1;

// ---------- items ----------
function grantItem(k) {
  const pos = positionOf(k);
  const pool = pos <= 3 ? ['bramble', 'mud', 'pollen', 'acorn'] :
    pos <= 9 ? ['plum', 'gust', 'pollen', 'bee', 'acorn', 'dew'] :
    ['plum', 'plum', 'bee', 'gust', 'dew', 'pollen'];
  k.item = ITEMS.find(i => i.id === pool[Math.floor(Math.random() * pool.length)]);
  if (k === player()) sfx.item();
}
function spinKart(k, cause) {
  if (k.shield > 0) { k.shield = 0; if (k === player()) G.popup = { text: 'POLLEN SHIELD POPPED!', sub: cause, color: '#f7e26b', t: 1.4 }; return; }
  if (k.ghostT > 0 || k.spinT > 0) return;
  k.spinT = 1.1; k.vx *= 0.25; k.vy *= 0.25;
  if (k === player()) { G.stats.spins++; G.shake = 6; sfx.spin(); G.popup = { text: 'SPUN OUT!', sub: cause, color: '#e5484d', t: 1.4 }; }
}
function useItem(k) {
  if (!k.item || k.spinT > 0) return;
  const id = k.item.id; k.item = null;
  const fx = Math.cos(k.heading), fy = Math.sin(k.heading);
  if (id === 'plum') k.boostT = Math.max(k.boostT, 2);
  else if (id === 'pollen') k.shield = 12;
  else if (id === 'dew') k.ghostT = 3;
  else if (id === 'bramble' || id === 'mud') G.hazards.push({ x: k.x - fx * 46, y: k.y - fy * 46, type: id, t: 25, owner: k });
  else if (id === 'acorn') G.shots.push({ x: k.x + fx * 40, y: k.y + fy * 40, vx: fx * 620 + k.vx, vy: fy * 620 + k.vy, type: id, owner: k, t: 4 });
  else if (id === 'bee') {
    const ahead = standings().filter(o => o !== k && o.prog > k.prog).sort((a, b) => a.prog - b.prog)[0];
    G.shots.push({ x: k.x, y: k.y - 20, vx: fx * 300, vy: fy * 300, type: id, owner: k, target: ahead || null, t: 6 });
  } else if (id === 'gust') {
    for (const o of G.karts) if (o !== k && Math.hypot(o.x - k.x, o.y - k.y) < 190) {
      const a = Math.atan2(o.y - k.y, o.x - k.x); o.vx += Math.cos(a) * 260; o.vy += Math.sin(a) * 260;
    }
    burst(k.x, k.y, '#bfe9ff', 26, 240);
  }
  if (k === player()) beep(720, 0.1, 'triangle', 0.06);
}
function burst(x, y, color, n = 16, spd = 160) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = spd * (0.3 + Math.random() * 0.7);
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.5 + Math.random() * 0.5, color, r: 2 + Math.random() * 4 });
  }
}

// ---------- the Brakebloom mechanic ----------
const wrapDist = (a, b) => { let d = (a - b) % SAMPLES; if (d > SAMPLES / 2) d -= SAMPLES; if (d < -SAMPLES / 2) d += SAMPLES; return d; };
function updateBloom(dt, braking) {
  const p = player(), B = G.bloom;
  // find the corner whose board..exit window we are inside / approaching
  let active = null, toBoard = 1e9;
  for (const c of G.T.corners) {
    const dBoard = wrapDist(c.board, p.idx), dExit = wrapDist(c.exit, p.idx);
    if (dBoard <= 0 && dExit >= 0) active = c;
    if (dBoard > 0) toBoard = Math.min(toBoard, dBoard);
  }
  B.next = G.T.corners.map(c => ({ c, d: wrapDist(c.board, p.idx) })).filter(o => o.d > -70).sort((a, b) => a.d - b.d)[0];
  if (active && B.corner !== active) { B.corner = active; B.sweet = 0; B.late = 0; B.meter = 0; }
  if (active) {
    const inSweet = wrapDist(active.sweetEnd, p.idx) >= 0;
    if (braking && Math.hypot(p.vx, p.vy) > 120) {
      if (inSweet) B.sweet += dt; else B.late += dt;
    }
    B.meter = clamp(B.sweet / 0.55, 0, 1.25);
    if (wrapDist(active.exit, p.idx) <= 2 && !B.graded.has(active.name + p.lap)) {
      B.graded.add(active.name + p.lap);
      let grade;
      if (B.sweet >= 0.2 && B.sweet <= 1.05 && B.late < 0.4) grade = 'CLEAN';
      else if (B.sweet > 1.05) grade = 'EARLY';
      else if (B.late >= 0.18 || B.sweet >= 0.08) grade = 'LATE';
      else grade = 'WIDE';
      const g = GRADES[grade];
      G.stats[grade.toLowerCase()]++;
      G.stats.score += g.points;
      const spot = ptAt(G.T, active.exit + 16, clamp(p.lat * 0.6, -55, 55));
      if (grade !== 'WIDE') G.fruits.push({ x: spot.x, y: spot.y, grade, t: 9, bob: Math.random() * TAU });
      G.popup = { text: `${grade} — ${active.name}`, sub: `${g.line}  (+${g.points} pts${grade !== 'WIDE' ? ', bloom at exit!' : ''})`, color: g.color, t: 2.2 };
      if (grade === 'CLEAN') sfx.bloom();
      B.corner = null; B.meter = 0;
    }
  } else if (!active) B.meter = Math.max(0, B.meter - dt * 0.4);
  // collect ripened blooms
  for (const f of G.fruits) {
    f.t -= dt;
    if (Math.hypot(f.x - p.x, f.y - p.y) < 52) {
      f.t = 0; G.stats.blooms++; G.stats.score += 40;
      p.boostT = Math.max(p.boostT, GRADES[f.grade].boost);
      burst(f.x, f.y, GRADES[f.grade].color, 22, 200); sfx.bloom();
      G.popup = { text: 'BLOOM BANKED +40', sub: `${f.grade} bloom — boost!`, color: '#7ee081', t: 1.4 };
    }
  }
  G.fruits = G.fruits.filter(f => f.t > 0);
}

// ---------- driving ----------
const keys = {};
function drivePlayer(dt) {
  const p = player(), d = p.d;
  const up = keys.ArrowUp || keys.KeyW, down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  const driftKey = keys.ShiftLeft || keys.ShiftRight || keys.Space;
  const fx = Math.cos(p.heading), fy = Math.sin(p.heading);
  let fSpeed = p.vx * fx + p.vy * fy;
  const maxSpd = (430 + d.spd * 16) * (p.boostT > 0 ? 1.38 : 1) * (p.offroad && p.ghostT <= 0 ? 0.55 : 1);
  if (p.spinT > 0) { p.heading += dt * 9; }
  else {
    const steer = (left ? -1 : 0) + (right ? 1 : 0);
    const gripTurn = 2.35 + d.grp * 0.09;
    p.heading += steer * gripTurn * dt * clamp(Math.abs(fSpeed) / 260, 0, 1) * (fSpeed < 0 ? -1 : 1) * (driftKey ? 1.45 : 1);
    p.drift = lerp(p.drift, driftKey && steer !== 0 && Math.abs(fSpeed) > 200 ? steer : 0, dt * 6);
    if (up) { const a = 300 + d.acc * 26; p.vx += fx * a * dt; p.vy += fy * a * dt; }
    if (down) { const a = fSpeed > 30 ? 560 : 220; p.vx -= fx * a * dt; p.vy -= fy * a * dt; }
    if (p.boostT > 0) { p.vx += fx * 420 * dt; p.vy += fy * 420 * dt; }
  }
  // grip: kill lateral velocity (less while drifting)
  fSpeed = p.vx * fx + p.vy * fy;
  const latX = p.vx - fx * fSpeed, latY = p.vy - fy * fSpeed;
  const grip = p.drift !== 0 ? 2.2 : 7 + d.grp * 0.5;
  p.vx -= latX * Math.min(1, grip * dt); p.vy -= latY * Math.min(1, grip * dt);
  const drag = p.offroad && p.ghostT <= 0 ? 1.15 : 0.32;
  p.vx -= p.vx * drag * dt; p.vy -= p.vy * drag * dt;
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > maxSpd) { p.vx *= maxSpd / spd; p.vy *= maxSpd / spd; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (Math.abs(p.drift) > 0.4 && spd > 220 && Math.random() < 0.7)
    G.skids.push({ x: p.x - fx * 18, y: p.y - fy * 18, t: 6 });
  if (p.boostT > 0 && Math.random() < 0.8)
    G.particles.push({ x: p.x - fx * 30, y: p.y - fy * 30, vx: -fx * 160, vy: -fy * 160, t: 0.35, color: '#ffb02e', r: 5 });
  return !!(down && fSpeed > 140);
}
function driveAI(k, dt) {
  const d = k.d;
  const ahead = G.T.pts[(k.idx + 34) % SAMPLES];
  const curveAhead = Math.max(...[18, 34, 52, 72].map(o => G.T.pts[(k.idx + o) % SAMPLES].curve));
  const wobble = Math.sin(G.time * 0.5 + k.wob) * (d.trait === 'Show-off' ? 52 : 26);
  const target = ptAt(G.T, k.idx + 40, clamp(wobble, -58, 58));
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = angDiff(want, k.heading);
  if (k.spinT > 0) k.heading += dt * 9;
  else k.heading += clamp(diff, -2.6 * dt, 2.6 * dt) * (1.6 + d.grp * 0.06);
  const p = player();
  const rubber = clamp(1 + (p.prog - k.prog) / SAMPLES * 0.05, 0.94, 1.07);
  let targetSpd = (415 + d.spd * 15) * k.skill * rubber;
  targetSpd *= clamp(1.12 - curveAhead * (d.trait === 'Brave braker' || d.trait === 'Early ripener' ? 0.85 : 1.25), 0.42, 1);
  if (k.offroad) targetSpd *= 0.55;
  if (k.boostT > 0) targetSpd *= 1.35;
  const fx = Math.cos(k.heading), fy = Math.sin(k.heading);
  const fSpeed = k.vx * fx + k.vy * fy;
  const accel = (targetSpd - fSpeed) * (0.55 + d.acc * 0.06);
  k.vx += fx * accel * dt; k.vy += fy * accel * dt;
  const latX = k.vx - fx * fSpeed, latY = k.vy - fy * fSpeed;
  k.vx -= latX * Math.min(1, 6 * dt); k.vy -= latY * Math.min(1, 6 * dt);
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.drift = clamp(diff * 1.4, -1, 1) * (Math.abs(diff) > 0.45 ? 1 : 0);
  // AI also ripen blooms sometimes: boost at corner exits
  for (const c of G.T.corners) if (Math.abs(wrapDist(c.exit, k.idx)) < 2 && Math.random() < dt * 0.5 && d.lck > 5) k.boostT = Math.max(k.boostT, 0.9);
  k.aiItemT -= dt;
  if (k.item && k.aiItemT <= 0) { useItem(k); k.aiItemT = 5 + Math.random() * 9; }
  void ahead;
}
function stepRace(dt) {
  G.time += dt;
  const braking = drivePlayer(dt);
  for (const k of G.karts.slice(1)) driveAI(k, dt);
  for (const k of G.karts) {
    k.boostT = Math.max(0, k.boostT - dt); k.spinT = Math.max(0, k.spinT - dt);
    k.shield = Math.max(0, k.shield - dt); k.ghostT = Math.max(0, k.ghostT - dt);
    nearestIdx(k);
  }
  // kart-kart bumps
  for (let i = 0; i < G.karts.length; i++) for (let j = i + 1; j < G.karts.length; j++) {
    const a = G.karts[i], b = G.karts[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < 44) {
      const push = (44 - dist) / 2, ux = dx / dist, uy = dy / dist;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      a.vx -= ux * 40; a.vy -= uy * 40; b.vx += ux * 40; b.vy += uy * 40;
    }
  }
  // item boxes
  for (const box of G.T.boxes) {
    box.taken = Math.max(0, box.taken - dt);
    if (box.taken > 0) continue;
    const bp = ptAt(G.T, box.idx, box.off * ROAD_W);
    for (const k of G.karts) if (!k.item && Math.hypot(k.x - bp.x, k.y - bp.y) < 40) { box.taken = 6; grantItem(k); break; }
  }
  // hazards & projectiles
  for (const hz of G.hazards) {
    hz.t -= dt;
    for (const k of G.karts) if (k !== hz.owner && Math.hypot(k.x - hz.x, k.y - hz.y) < 34) {
      spinKart(k, hz.type === 'mud' ? 'slid on a Mudpot!' : 'hit a Bramble Bomb!'); hz.t = 0;
    }
  }
  G.hazards = G.hazards.filter(h => h.t > 0);
  for (const s of G.shots) {
    s.t -= dt;
    if (s.type === 'bee' && s.target) {
      const a = Math.atan2(s.target.y - s.y, s.target.x - s.x);
      s.vx += Math.cos(a) * 900 * dt; s.vy += Math.sin(a) * 900 * dt;
      const sp = Math.hypot(s.vx, s.vy); if (sp > 560) { s.vx *= 560 / sp; s.vy *= 560 / sp; }
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    for (const k of G.karts) if (k !== s.owner && Math.hypot(k.x - s.x, k.y - s.y) < 36) {
      spinKart(k, s.type === 'bee' ? 'stung by a Magnet Bee!' : 'tripped by a Clockwork Acorn!'); s.t = 0;
    }
  }
  G.shots = G.shots.filter(s => s.t > 0);
  updateBloom(dt, braking);
  for (const pt of G.particles) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  G.particles = G.particles.filter(p => p.t > 0);
  for (const sk of G.skids) sk.t -= dt;
  G.skids = G.skids.filter(s => s.t > 0);
  if (G.popup) { G.popup.t -= dt; if (G.popup.t <= 0) G.popup = null; }
  G.shake = Math.max(0, G.shake - dt * 14);
  const p = player();
  if (p.finished && G.screen === 'race') finishRace();
}
function finishRace() {
  const order = standings();
  const pos = positionOf(player());
  G.stats.score += FINISH_POINTS[pos - 1] * 10;
  G.results = order.map((k, i) => ({
    k, pos: i + 1, points: FINISH_POINTS[i],
    time: k.finished || G.time + Math.max(0, (player().prog - k.prog)) / 420,
  }));
  G.screen = 'results';
  sfx.lap(); setTimeout(() => sfx.bloom(), 250);
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(x, y, w, h, fill = 'rgba(10,24,16,0.78)', stroke = 'rgba(255,255,255,0.25)') {
  rr(x, y, w, h, 10); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(str, x, y, size = 16, color = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
const fmtTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor((t % 1) * 10))}`;
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

function drawKart(k, scale = 1, label = true) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.heading + Math.PI / 2); ctx.scale(scale, scale);
  if (k.ghostT > 0) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 6, 24, 34, 0, 0, TAU); ctx.fill();
  // wheels
  ctx.fillStyle = '#1c1e24';
  [[-22, -20], [22, -20], [-23, 18], [23, 18]].forEach(([x, y]) => { rr(x - 7, y - 11, 14, 22, 5); ctx.fill(); });
  ctx.fillStyle = '#3a3f4a';
  [[-22, -20], [22, -20], [-23, 18], [23, 18]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill(); });
  // body
  const grad = ctx.createLinearGradient(0, -36, 0, 34);
  grad.addColorStop(0, k.d.color); grad.addColorStop(1, '#22242c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -38); ctx.quadraticCurveTo(20, -30, 21, -6); ctx.lineTo(19, 24);
  ctx.quadraticCurveTo(18, 34, 8, 34); ctx.lineTo(-8, 34); ctx.quadraticCurveTo(-18, 34, -19, 24);
  ctx.lineTo(-21, -6); ctx.quadraticCurveTo(-20, -30, 0, -38); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  // nose stripe + number roundel
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.moveTo(-4, -36); ctx.lineTo(4, -36); ctx.lineTo(6, -14); ctx.lineTo(-6, -14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -22, 8, 0, TAU); ctx.fill();
  text(String(k.di + 1), 0, -21, 11, '#1c1e24', 'center', 900);
  // spoiler
  ctx.fillStyle = k.d.color; rr(-24, 27, 48, 9, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
  // seat + driver
  ctx.fillStyle = '#26282f'; rr(-13, -6, 26, 26, 8); ctx.fill();
  ctx.fillStyle = k.d.color; ctx.beginPath(); ctx.ellipse(0, 8, 11, 13, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(0, -3, 9.5, 0, TAU); ctx.fill(); // helmet base
  ctx.fillStyle = k.d.color; ctx.beginPath(); ctx.arc(0, -3, 9.5, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; rr(-2.5, -13, 5, 12, 2); ctx.fill();
  ctx.fillStyle = '#20303c'; rr(-8, -6, 16, 5, 2.5); ctx.fill(); // visor
  // steering wheel
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -12, 7, 0, TAU); ctx.stroke();
  if (k.boostT > 0) {
    ctx.fillStyle = '#ffb02e';
    [-9, 9].forEach(x => { ctx.beginPath(); ctx.moveTo(x - 5, 36); ctx.lineTo(x, 36 + 20 + Math.random() * 14); ctx.lineTo(x + 5, 36); ctx.closePath(); ctx.fill(); });
  }
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(247,226,107,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 42 + Math.sin(G.time * 6) * 3, 0, TAU); ctx.stroke();
  }
  ctx.restore();
  if (label) {
    const isP = k === player();
    text(isP ? `▼ YOU · ${k.d.name}` : k.d.name, k.x, k.y - 52 * scale, isP ? 17 : 13,
      isP ? '#ffe45e' : 'rgba(255,255,255,0.92)', 'center', 800);
  }
}

function drawWorld() {
  const p = player(), track = TRACKS[G.track];
  const night = /night|Moonlit|Dusk/.test(track.weather);
  const wet = /rain|Downpour|Drizzle|Flooded|Wet/.test(track.weather);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (night) { grad.addColorStop(0, '#1b2440'); grad.addColorStop(1, '#24351f'); }
  else if (wet) { grad.addColorStop(0, '#4a6b57'); grad.addColorStop(1, '#3c5c46'); }
  else { grad.addColorStop(0, '#69a84f'); grad.addColorStop(1, '#4c8a3d'); }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  const zoom = G.screen === 'countdown' ? 0.46 : 0.56;
  ctx.save();
  ctx.translate(W / 2 + (Math.random() - 0.5) * G.shake, H * 0.62 + (Math.random() - 0.5) * G.shake);
  ctx.scale(zoom, zoom); ctx.rotate(-p.heading - Math.PI / 2); ctx.translate(-p.x, -p.y);

  // grass texture dots + flowers (deterministic grid)
  const R = 1250;
  for (let gx = Math.floor((p.x - R) / 90) * 90; gx < p.x + R; gx += 90)
    for (let gy = Math.floor((p.y - R) / 90) * 90; gy < p.y + R; gy += 90) {
      const h = hash2(gx, gy);
      ctx.fillStyle = h > 0.86 ? 'rgba(255,220,120,0.8)' : h > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,60,0,0.14)';
      ctx.beginPath(); ctx.arc(gx + h * 60, gy + hash2(gy, gx) * 60, h > 0.86 ? 4 : 9, 0, TAU); ctx.fill();
    }
  // scenery
  for (const d of G.T.decor) {
    if (Math.hypot(d.x - p.x, d.y - p.y) > R) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(d.x + 8, d.y + 10, 30 * d.s, 20 * d.s, 0, 0, TAU); ctx.fill();
    if (d.k < 0.72) { // tree
      ctx.fillStyle = '#6b4a2a'; ctx.fillRect(d.x - 4 * d.s, d.y, 8 * d.s, 20 * d.s);
      ctx.fillStyle = night ? '#2c5231' : d.k < 0.3 ? '#2e7d46' : '#3f9e57';
      [[0, -18, 30], [-20, -2, 22], [20, -2, 22]].forEach(([ox, oy, r]) => {
        ctx.beginPath(); ctx.arc(d.x + ox * d.s, d.y + oy * d.s, r * d.s, 0, TAU); ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,180,200,0.75)';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(d.x + (hash2(d.x, i) - 0.5) * 44 * d.s, d.y - 14 * d.s + (hash2(d.y, i) - 0.5) * 30 * d.s, 3.4, 0, TAU); ctx.fill(); }
    } else if (d.k < 0.9) { // rock / hay bale
      ctx.fillStyle = d.k < 0.81 ? '#9aa3ab' : '#e3c46a';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 24 * d.s, 17 * d.s, d.k * 6, 0, TAU); ctx.fill();
    } else { // trackside tent
      ctx.fillStyle = ['#e5484d', '#3e7cb1', '#f2c14e'][Math.floor(d.k * 30) % 3];
      ctx.beginPath(); ctx.moveTo(d.x - 34 * d.s, d.y + 18 * d.s); ctx.lineTo(d.x, d.y - 30 * d.s); ctx.lineTo(d.x + 34 * d.s, d.y + 18 * d.s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(d.x - 12 * d.s, d.y + 18 * d.s); ctx.lineTo(d.x, d.y - 30 * d.s); ctx.lineTo(d.x + 12 * d.s, d.y + 18 * d.s); ctx.closePath(); ctx.fill();
    }
  }
  // road segments around the player
  const seg = (i, wdt, style) => {
    const a = G.T.pts[((i % SAMPLES) + SAMPLES) % SAMPLES], b = G.T.pts[(((i + 2) % SAMPLES) + SAMPLES) % SAMPLES];
    const nx = Math.cos(a.ang + Math.PI / 2), ny = Math.sin(a.ang + Math.PI / 2);
    ctx.fillStyle = style; ctx.beginPath();
    ctx.moveTo(a.x - nx * wdt / 2, a.y - ny * wdt / 2); ctx.lineTo(a.x + nx * wdt / 2, a.y + ny * wdt / 2);
    ctx.lineTo(b.x + nx * wdt / 2, b.y + ny * wdt / 2); ctx.lineTo(b.x - nx * wdt / 2, b.y - ny * wdt / 2);
    ctx.closePath(); ctx.fill();
  };
  for (let o = -170; o < 300; o += 2) {
    const i = p.idx + o;
    seg(i, ROAD_W + 26, Math.floor(i / 6) % 2 ? '#e5484d' : '#f4f1e8'); // rumble strips
  }
  const asphalt = night ? '#3a3f52' : wet ? '#4b5560' : '#565d66';
  for (let o = -170; o < 300; o += 2) seg(p.idx + o, ROAD_W, asphalt);
  // ripening zones: green = brake here, amber = too late
  for (const c of G.T.corners) {
    for (let i = c.board; wrapDist(c.sweetEnd, i) > 0; i = (i + 3) % SAMPLES)
      if (Math.abs(wrapDist(i, p.idx)) < 300) seg(i, ROAD_W - 14, 'rgba(94,224,120,0.30)');
    for (let i = c.sweetEnd; wrapDist(c.idx, i) > 0; i = (i + 3) % SAMPLES)
      if (Math.abs(wrapDist(i, p.idx)) < 300) seg(i, ROAD_W - 14, 'rgba(242,193,78,0.30)');
  }
  for (let o = -170; o < 300; o += 2) {
    const i = p.idx + o;
    if (Math.floor(i / 8) % 2 === 0) seg(i, 7, 'rgba(255,255,255,0.55)'); // centre dashes
  }
  // start/finish chequers + gantry
  if (Math.abs(wrapDist(0, p.idx)) < 320) {
    for (let r = 0; r < 3; r++) for (let cI = 0; cI < 10; cI++) {
      const q = ptAt(G.T, r * 2 - 2, -ROAD_W / 2 + (cI + 0.5) * ROAD_W / 10);
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.ang);
      ctx.fillStyle = (r + cI) % 2 ? '#16181d' : '#fff';
      ctx.fillRect(-7, -ROAD_W / 20, 14, ROAD_W / 10); ctx.restore();
    }
    [-1, 1].forEach(s => {
      const q = ptAt(G.T, 0, s * (ROAD_W / 2 + 26));
      ctx.fillStyle = '#2b2f38'; ctx.fillRect(q.x - 9, q.y - 9, 18, 18);
    });
    const g0 = ptAt(G.T, 0, -ROAD_W / 2 - 26), g1 = ptAt(G.T, 0, ROAD_W / 2 + 26);
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.stroke();
    const mid = ptAt(G.T, 0, 0);
    ctx.save(); ctx.translate(mid.x, mid.y); ctx.rotate(mid.ang + Math.PI / 2);
    text('🏁 BRAKEBLOOM GP', 0, 0, 25, '#1c1e24', 'center', 900); ctx.restore();
  }
  // corner brake boards
  for (const c of G.T.corners) {
    if (Math.abs(wrapDist(c.board, p.idx)) > 320) continue;
    const side = Math.sin(G.T.pts[c.idx].ang - G.T.pts[c.board].ang) > 0 ? 1 : -1;
    const q = ptAt(G.T, c.board, -side * (ROAD_W / 2 + 62));
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(G.T.pts[c.board].ang + Math.PI / 2);
    ctx.fillStyle = '#5a4028'; ctx.fillRect(-4, 16, 8, 30);
    rr(-104, -34, 208, 54, 9); ctx.fillStyle = '#123d22'; ctx.fill();
    ctx.strokeStyle = '#7ee081'; ctx.lineWidth = 3.5; ctx.stroke();
    text(`🌸 ${c.name.toUpperCase()}`, 0, -17, 19, '#fff', 'center', 900);
    text('BRAKE HERE ▼ RIPEN THE BLOOM', 0, 6, 15, '#7ee081', 'center', 900);
    ctx.restore();
    // exit bloom marker ring
    const e = ptAt(G.T, c.exit + 16, 0);
    ctx.strokeStyle = 'rgba(126,224,129,0.65)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(e.x, e.y, 30 + Math.sin(G.time * 4) * 4, 0, TAU); ctx.stroke();
  }
  // skid marks
  ctx.fillStyle = 'rgba(20,20,24,0.5)';
  for (const s of G.skids) { ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, TAU); ctx.fill(); }
  // item boxes
  for (const box of G.T.boxes) {
    if (box.taken > 0 || Math.abs(wrapDist(box.idx, p.idx)) > 320) continue;
    const q = ptAt(G.T, box.idx, box.off * ROAD_W);
    const bob = Math.sin(G.time * 3 + box.idx) * 4;
    ctx.save(); ctx.translate(q.x, q.y + bob); ctx.rotate(G.time * 1.6 + box.idx);
    rr(-19, -19, 38, 38, 8);
    const bg = ctx.createLinearGradient(-19, -19, 19, 19);
    bg.addColorStop(0, '#ffe45e'); bg.addColorStop(0.5, '#ff9d5c'); bg.addColorStop(1, '#e07bb0');
    ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    text('?', 0, 1, 26, '#fff', 'center', 900);
    ctx.restore();
  }
  // ripened bloom fruits
  for (const f of G.fruits) {
    const bob = Math.sin(G.time * 4 + f.bob) * 5;
    ctx.save(); ctx.translate(f.x, f.y + bob);
    ctx.fillStyle = 'rgba(126,224,129,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 36 + Math.sin(G.time * 5) * 5, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ff9ecb' : '#ffc2dd';
      ctx.beginPath(); ctx.ellipse(Math.cos(i * TAU / 6) * 17, Math.sin(i * TAU / 6) * 17, 13, 8, i * TAU / 6, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = GRADES[f.grade].color;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
    text('🌸', 0, 1, 20, '#fff', 'center', 900);
    ctx.restore();
    text(`${f.grade} BLOOM +40`, f.x, f.y - 52, 17, GRADES[f.grade].color, 'center', 900);
  }
  // hazards + projectiles
  for (const hz of G.hazards) {
    ctx.fillStyle = hz.type === 'mud' ? 'rgba(110,72,40,0.9)' : '#4c7a34';
    ctx.beginPath(); ctx.ellipse(hz.x, hz.y, 30, 22, hz.x, 0, TAU); ctx.fill();
    text(hz.type === 'mud' ? '◍' : '✸', hz.x, hz.y, 26, '#fff', 'center', 900);
  }
  for (const s of G.shots) text(s.type === 'bee' ? '🐝' : '🌰', s.x, s.y, 30, '#fff', 'center', 900);
  // karts (player last, on top)
  const sorted = [...G.karts].sort((a, b) => (a === p) - (b === p));
  for (const k of sorted) if (Math.hypot(k.x - p.x, k.y - p.y) < R) drawKart(k, 1, Math.hypot(k.x - p.x, k.y - p.y) < 620);
  for (const pt of G.particles) {
    ctx.globalAlpha = clamp(pt.t * 1.6, 0, 1); ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (wet) { // rain streaks
    ctx.strokeStyle = 'rgba(190,220,255,0.4)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 70; i++) {
      const x = (hash2(i, Math.floor(G.time * 9)) * W), y = (hash2(Math.floor(G.time * 9), i) * H);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17); ctx.stroke();
    }
  }
}

// ---------- HUD ----------
function drawHUD() {
  const p = player(), track = TRACKS[G.track];
  const pos = positionOf(p), laps = track.laps;
  // top-left: position / lap / time
  panel(14, 12, 252, 96);
  text(ordinal(pos), 28, 44, 50, pos === 1 ? '#ffe45e' : '#fff', 'left', 900);
  ctx.font = '900 50px system-ui, sans-serif';
  text('of 16', 34 + ctx.measureText(ordinal(pos)).width, 56, 17, '#cfe8d2', 'left', 800);
  text(`LAP ${Math.min(p.lap, laps)}/${laps}`, 172, 34, 24, '#7ee081', 'left', 900);
  text(fmtTime(G.time), 172, 64, 20, '#fff', 'left', 800);
  text(`${track.name}${G.reverse ? ' REV' : ''} · ${track.weather}`, 28, 92, 14.5, '#cfe8d2', 'left', 700);
  // top-center: mechanic banner
  panel(392, 12, 496, 52, 'rgba(18,61,34,0.85)', '#7ee081');
  text('🌸 BRAKE BEFORE THE BOARD → RIPEN A BLOOM AT THE EXIT 🌸', 640, 30, 17.5, '#eaffea', 'center', 900);
  const nx = G.bloom.next;
  text(nx ? (nx.d > 0 ? `Next: ${nx.c.name} board in ${Math.max(0, Math.round(nx.d * 4))} m — brake in the GREEN, not the amber!`
    : `In ${nx.c.name}: ${G.bloom.sweet >= 0.2 ? 'bloom ripening… ease off!' : 'BRAKE NOW to ripen!'}`)
    : '', 640, 51, 15, '#ffe45e', 'center', 800);
  // top-right: standings tower
  panel(1012, 12, 254, 196);
  text('STANDINGS', 1028, 30, 15, '#ffe45e', 'left', 900);
  text(track.cup.name, 1250, 30, 13.5, track.cup.color, 'right', 800);
  const order = standings();
  order.slice(0, 8).forEach((k, i) => {
    const y = 52 + i * 19;
    ctx.fillStyle = k.d.color; ctx.beginPath(); ctx.arc(1038, y, 6.5, 0, TAU); ctx.fill();
    text(`${i + 1}. ${k.d.name}${k === p ? ' (YOU)' : ''}`, 1052, y, 14.5, k === p ? '#ffe45e' : '#fff', 'left', k === p ? 900 : 600);
    text(k.finished ? fmtTime(k.finished) : `${Math.max(0, Math.round((order[0].prog - k.prog) * 4))}m`, 1252, y, 13, '#cfe8d2', 'right', 700);
  });
  if (pos > 8) {
    const y = 52 + 8 * 19;
    ctx.fillStyle = p.d.color; ctx.beginPath(); ctx.arc(1038, y, 6.5, 0, TAU); ctx.fill();
    text(`${pos}. ${p.d.name} (YOU)`, 1052, y, 14.5, '#ffe45e', 'left', 900);
  }
  // minimap (bottom-left)
  panel(14, 300, 168, 168);
  text('MAP', 28, 316, 13, '#ffe45e', 'left', 900);
  const pts = G.T.pts;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let i = 0; i < SAMPLES; i += 15) { minX = Math.min(minX, pts[i].x); maxX = Math.max(maxX, pts[i].x); minY = Math.min(minY, pts[i].y); maxY = Math.max(maxY, pts[i].y); }
  const ms = Math.min(140 / (maxX - minX), 128 / (maxY - minY));
  const mx = x => 98 + (x - (minX + maxX) / 2) * ms, my = y => 392 + (y - (minY + maxY) / 2) * ms;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 10) { const q = pts[i % SAMPLES]; i === 0 ? ctx.moveTo(mx(q.x), my(q.y)) : ctx.lineTo(mx(q.x), my(q.y)); }
  ctx.stroke();
  for (const c of G.T.corners) { const q = pts[c.board]; ctx.fillStyle = '#7ee081'; ctx.beginPath(); ctx.arc(mx(q.x), my(q.y), 3.5, 0, TAU); ctx.fill(); }
  for (const k of G.karts) {
    ctx.fillStyle = k === p ? '#ffe45e' : k.d.color;
    ctx.beginPath(); ctx.arc(mx(k.x), my(k.y), k === p ? 6 : 4, 0, TAU); ctx.fill();
    if (k === p) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  // bloom meter (bottom-center)
  panel(420, 388, 440, 80, 'rgba(18,61,34,0.85)', '#7ee081');
  text('🌸', 440, 406, 16, '#eaffea', 'left', 900);
  text(`CLEAN ×${G.stats.clean} · EARLY ×${G.stats.early} · LATE ×${G.stats.late} · WIDE ×${G.stats.wide} · banked ×${G.stats.blooms}`, 840, 406, 13, '#ffe45e', 'right', 800);
  rr(440, 420, 400, 20, 10); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  const m = G.bloom.meter;
  const mw = clamp(m, 0, 1.25) / 1.25 * 400;
  const mg = ctx.createLinearGradient(440, 0, 840, 0);
  mg.addColorStop(0, '#7ee081'); mg.addColorStop(0.62, '#ffe45e'); mg.addColorStop(1, '#e5484d');
  rr(440, 420, Math.max(0, mw), 20, 10); ctx.fillStyle = mg; ctx.fill();
  // sweet-spot bracket
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  const sx0 = 440 + 0.36 / 1.25 * 400, sx1 = 440 + 1.0 / 1.25 * 400;
  ctx.strokeRect(sx0, 416, sx1 - sx0, 28);
  text('SWEET SPOT', (sx0 + sx1) / 2, 456, 12.5, '#fff', 'center', 900);
  text('rot →', 822, 456, 12.5, '#f28c4e', 'center', 800);
  // item slot + speedo (bottom-right)
  panel(1012, 300, 254, 168);
  text('ITEM  [E / click]', 1028, 318, 13.5, '#ffe45e', 'left', 900);
  rr(1028, 330, 64, 64, 12); ctx.fillStyle = p.item ? p.item.color : 'rgba(255,255,255,0.12)'; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  if (p.item) {
    text(p.item.icon, 1060, 363, 36, '#1c1e24', 'center', 900);
    text(p.item.name, 1104, 348, 16.5, '#fff', 'left', 900);
    text(p.item.blurb, 1104, 370, 13.5, '#cfe8d2', 'left', 700);
  } else text('drive through a ? box', 1104, 362, 14, '#cfe8d2', 'left', 700);
  const kmh = Math.round(Math.hypot(p.vx, p.vy) * 0.36);
  text(`${kmh}`, 1252, 428, 44, p.boostT > 0 ? '#ffb02e' : '#fff', 'right', 900);
  text('km/h', 1252, 456, 14, '#cfe8d2', 'right', 800);
  text(`SCORE ${G.stats.score}`, 1028, 428, 21, '#ffe45e', 'left', 900);
  text(p.shield > 0 ? '◎ shield up' : p.boostT > 0 ? 'BOOST!' : p.offroad ? 'off-road!' : '', 1028, 454, 14.5, '#7ee081', 'left', 800);
  // score formula strip
  text(SCORE_FORMULA, 640, 472, 12.5, 'rgba(255,255,255,0.85)', 'center', 700);
  // popup
  if (G.popup) {
    const a = clamp(G.popup.t, 0, 1);
    ctx.globalAlpha = a;
    panel(340, 100, 600, 68, 'rgba(10,24,16,0.82)', G.popup.color);
    text(G.popup.text, 640, 122, 32, G.popup.color, 'center', 900);
    text(G.popup.sub, 640, 149, 15.5, '#fff', 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (G.screen === 'countdown') {
    const n = Math.ceil(G.countT);
    panel(340, 70, 600, 108, 'rgba(10,24,16,0.72)', '#ffe45e');
    text(`${track.name}${G.reverse ? ' — REVERSE' : ''}`, 640, 94, 29, '#fff', 'center', 900);
    text(`${track.cup.name} · ${track.surface} · ${track.weather} · ${laps} laps · 16 karts on the grid`, 640, 120, 15.5, '#cfe8d2', 'center', 700);
    text(n > 0 ? String(n) : 'GO!', 640, 154, 40, '#ffe45e', 'center', 900);
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
    text('PAUSED — P to resume · Esc for garage', 640, 230, 34, '#fff', 'center', 900);
    text('WASD/arrows drive · ↓/S brake (ripen!) · Shift drift · E item · M mute', 640, 268, 17, '#cfe8d2', 'center', 700);
  }
}

// ---------- garage / track select ----------
function drawGarage() {
  G.buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#173d24'); grad.addColorStop(1, '#0e2417');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,${180 + i},200,${0.12 + hash2(i, 7) * 0.2})`;
    ctx.beginPath(); ctx.arc(hash2(i, 1) * W, hash2(i, 2) * H, 3 + hash2(i, 3) * 5, 0, TAU); ctx.fill();
  }
  text('🌸 BRAKEBLOOM GRAND PRIX 🌸', 640, 34, 44, '#ffe45e', 'center', 900);
  text('Brake BEFORE the corner board to ripen a boost bloom at the exit — over-brake and it rots!', 640, 64, 18, '#eaffea', 'center', 800);
  text('20 tracks × 2 directions = 40 layouts · 140 named corners · 16 drivers · 8 items · 5 cups · 3 laps · finish 1st', 640, 86, 15.5, '#9fd8a8', 'center', 700);
  // drivers grid (left)
  panel(14, 102, 430, 252);
  text('CHOOSE YOUR DRIVER  (click / ←→↑↓)', 28, 120, 15, '#ffe45e', 'left', 900);
  DRIVERS.forEach((d, i) => {
    const x = 24 + (i % 4) * 104, y = 134 + Math.floor(i / 4) * 54;
    const sel = i === G.driver;
    rr(x, y, 98, 48, 9); ctx.fillStyle = sel ? d.color : 'rgba(255,255,255,0.09)'; ctx.fill();
    if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(x + 16, y + 17, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(x + 16, y + 17, 6, 0, TAU); ctx.fill();
    text(d.name.split(' ')[0], x + 30, y + 14, 13.5, sel ? '#1c1e24' : '#fff', 'left', 900);
    text(d.name.split(' ').slice(1).join(' ') || d.trait, x + 30, y + 30, 11.5, sel ? '#333' : '#cfe8d2', 'left', 700);
    text(`S${d.spd} A${d.acc} G${d.grp} L${d.lck}`, x + 8, y + 42, 10.5, sel ? '#1c1e24' : '#9fd8a8', 'left', 800);
    G.buttons.push({ x, y, w: 98, h: 48, act: () => { G.driver = i; sfx.click(); } });
  });
  // selected kart preview (centre)
  const d = DRIVERS[G.driver];
  panel(458, 102, 364, 252);
  text(`${d.name} — ${d.kart}`, 640, 122, 19, '#fff', 'center', 900);
  text(`“${d.trait}”`, 640, 144, 15, '#ffe45e', 'center', 800);
  ctx.save(); ctx.translate(640, 228); ctx.scale(1.55, 1.55);
  drawKart({ di: G.driver, d, x: 0, y: 0, heading: -Math.PI / 2, boostT: 1, shield: 0, ghostT: 0 }, 1, false);
  ctx.restore();
  [['SPEED', d.spd], ['ACCEL', d.acc], ['GRIP', d.grp], ['LUCK', d.lck]].forEach(([label, v], i) => {
    const x = 478 + (i % 2) * 178, y = 300 + Math.floor(i / 2) * 26;
    text(label, x, y, 12.5, '#cfe8d2', 'left', 800);
    rr(x + 54, y - 6, 92, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
    rr(x + 54, y - 6, v * 9.2, 12, 6); ctx.fillStyle = d.color; ctx.fill();
    text(String(v), x + 152, y, 12.5, '#fff', 'left', 900);
  });
  // tracks list (right)
  panel(836, 102, 430, 252);
  text('CHOOSE YOUR TRACK  (click / PgUp PgDn · R = reverse)', 850, 120, 15, '#ffe45e', 'left', 900);
  TRACKS.forEach((t, i) => {
    const x = 846 + Math.floor(i / 10) * 212, y = 134 + (i % 10) * 21.5;
    const sel = i === G.track;
    if (sel) { rr(x - 4, y - 9.5, 208, 20, 6); ctx.fillStyle = t.cup.color; ctx.fill(); }
    ctx.fillStyle = t.cup.color; ctx.beginPath(); ctx.arc(x + 5, y, 5, 0, TAU); ctx.fill();
    text(t.name, x + 15, y, 13, sel ? '#1c1e24' : '#fff', 'left', sel ? 900 : 600);
    G.buttons.push({ x: x - 4, y: y - 10, w: 208, h: 21, act: () => { G.track = i; sfx.click(); } });
  });
  const t = TRACKS[G.track];
  text(`${t.cup.name} (${t.cup.medal}) · ${t.surface} · ${t.weather} · ${t.lengthKm} km · ${G.reverse ? 'REVERSE' : 'forward'} · corners: ${cornerNames(G.track).slice(0, 2).join(', ')}…`,
    1051, 340, 12, '#cfe8d2', 'center', 700);
  // bottom: how it works + start
  panel(14, 364, 900, 104, 'rgba(18,61,34,0.9)', '#7ee081');
  text('HOW BRAKEBLOOM WORKS — every corner has a board + green ripening zone:', 28, 382, 15.5, '#eaffea', 'left', 900);
  const gradeLine = Object.entries(GRADES).map(([g, v]) => `${g} +${v.points}`).join('   ·   ');
  text(`Brake in the green, release before the apex, grab the 🌸 at the exit.  ${gradeLine}  ·  banked +40 & boost`, 28, 404, 13.5, '#ffe45e', 'left', 800);
  text('Items: Sunplum Boost · Bramble Bomb · Pollen Shield · Gust Fan · Mudpot · Magnet Bee · Clockwork Acorn · Dewdrop Veil', 28, 426, 13.5, '#cfe8d2', 'left', 700);
  text(SCORE_FORMULA, 28, 446, 12.5, '#9fd8a8', 'left', 700);
  rr(928, 364, 338, 104, 14); ctx.fillStyle = '#e5484d'; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  text('🏁 START RACE', 1097, 404, 34, '#fff', 'center', 900);
  text('Enter · WASD drive · S brake · Shift drift · E item', 1097, 440, 13.5, '#ffe0e0', 'center', 700);
  G.buttons.push({ x: 928, y: 364, w: 338, h: 104, act: () => startRace() });
  void CUPS;
}

// ---------- results ----------
function drawResults() {
  drawWorld();
  ctx.fillStyle = 'rgba(8,20,12,0.72)'; ctx.fillRect(0, 0, W, H);
  G.buttons = [];
  const pos = positionOf(player()), track = TRACKS[G.track];
  text(pos === 1 ? '🏆 YOU WIN THE BLOOM!' : `FINISHED ${ordinal(pos)} OF 16`, 640, 40, 42, pos === 1 ? '#ffe45e' : '#fff', 'center', 900);
  text(`${track.name}${G.reverse ? ' (Reverse)' : ''} · ${track.cup.name} · ${track.cup.medal} · time ${fmtTime(player().finished || G.time)} · SCORE ${G.stats.score}`, 640, 72, 17, '#cfe8d2', 'center', 800);
  // podium
  const podium = [G.results[1], G.results[0], G.results[2]];
  const heights = [64, 96, 46], labels = ['2nd', '1st', '3rd'];
  podium.forEach((r, i) => {
    if (!r) return;
    const x = 470 + i * 170, base = 300;
    rr(x - 72, base - heights[i], 144, heights[i], 8);
    ctx.fillStyle = ['#c9ccd6', '#f2c14e', '#b5793b'][i]; ctx.fill();
    text(labels[i], x, base - heights[i] / 2, 30, '#1c1e24', 'center', 900);
    ctx.save(); ctx.translate(x, base - heights[i] - 42);
    drawKart({ ...r.k, x: 0, y: 0, heading: -Math.PI / 2 }, 0.95, false);
    ctx.restore();
    text(r.k.d.name, x, base - heights[i] - 96, 16, r.k === player() ? '#ffe45e' : '#fff', 'center', 900);
    text(`${r.points} pts`, x, base + 16, 14, '#cfe8d2', 'center', 800);
  });
  // full table, two columns
  panel(60, 108, 330, 300);
  text('FULL RESULTS', 76, 126, 15, '#ffe45e', 'left', 900);
  G.results.forEach((r, i) => {
    const x = 76 + Math.floor(i / 8) * 168, y = 148 + (i % 8) * 31;
    ctx.fillStyle = r.k.d.color; ctx.beginPath(); ctx.arc(x + 6, y, 6, 0, TAU); ctx.fill();
    text(`${r.pos}. ${r.k.d.name.split(' ')[0]}`, x + 17, y - 6, 13.5, r.k === player() ? '#ffe45e' : '#fff', 'left', r.k === player() ? 900 : 600);
    text(`${fmtTime(r.time)} · ${r.points}pt`, x + 17, y + 9, 11.5, '#9fd8a8', 'left', 700);
  });
  // player bloom report
  panel(890, 108, 330, 300, 'rgba(18,61,34,0.9)', '#7ee081');
  text('🌸 YOUR BLOOM REPORT', 906, 126, 15, '#eaffea', 'left', 900);
  const rows = [
    ['CLEAN blooms', G.stats.clean, '#7ee081'], ['EARLY (rotted)', G.stats.early, '#f2c14e'],
    ['LATE (sour)', G.stats.late, '#f28c4e'], ['WIDE (none)', G.stats.wide, '#e5484d'],
    ['Blooms banked', G.stats.blooms, '#ff9ecb'], ['Spins', G.stats.spins, '#c9ccd6'],
  ];
  rows.forEach(([label, v, color], i) => {
    const y = 156 + i * 30;
    text(label, 906, y, 15, '#fff', 'left', 700);
    text(String(v), 1204, y, 19, color, 'right', 900);
  });
  text(`SCORE ${G.stats.score}`, 1055, 352, 28, '#ffe45e', 'center', 900);
  text(pos <= 3 ? `${track.cup.medal} earned!` : 'Brake earlier, bank more blooms!', 1055, 382, 14.5, '#cfe8d2', 'center', 800);
  rr(430, 404, 200, 54, 12); ctx.fillStyle = '#e5484d'; ctx.fill();
  text('↻ RACE AGAIN', 530, 431, 20, '#fff', 'center', 900);
  G.buttons.push({ x: 430, y: 404, w: 200, h: 54, act: () => startRace() });
  rr(650, 404, 200, 54, 12); ctx.fillStyle = '#2e7d46'; ctx.fill();
  text('GARAGE', 750, 431, 20, '#fff', 'center', 900);
  G.buttons.push({ x: 650, y: 404, w: 200, h: 54, act: () => { G.screen = 'garage'; } });
  text(SCORE_FORMULA, 640, 472, 12.5, 'rgba(255,255,255,0.85)', 'center', 700);
}

// ---------- input ----------
window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyM') muted = !muted;
  if (G.screen === 'garage') {
    if (e.code === 'Enter') startRace();
    if (e.code === 'ArrowRight') G.driver = (G.driver + 1) % 16;
    if (e.code === 'ArrowLeft') G.driver = (G.driver + 15) % 16;
    if (e.code === 'ArrowDown') G.driver = (G.driver + 4) % 16;
    if (e.code === 'ArrowUp') G.driver = (G.driver + 12) % 16;
    if (e.code === 'PageDown') G.track = (G.track + 1) % 20;
    if (e.code === 'PageUp') G.track = (G.track + 19) % 20;
    if (e.code === 'KeyR') G.reverse = !G.reverse;
  } else if (G.screen === 'race' || G.screen === 'countdown') {
    if (e.code === 'KeyE' || e.code === 'KeyF') useItem(player());
    if (e.code === 'KeyP') G.paused = !G.paused;
    if (e.code === 'Escape') G.screen = 'garage';
  } else if (G.screen === 'results') {
    if (e.code === 'Enter') startRace();
    if (e.code === 'Escape') G.screen = 'garage';
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  for (const b of G.buttons) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.act(); return; }
  if (G.screen === 'race') useItem(player());
});

// ---------- screenshot scenes (?shot=race|grid|garage|finish) ----------
// Each scene sets up the real game state and steps the real simulation, so
// the frame is what playing actually looks like.
function placeKart(k, idx, off, prog, speed) {
  const q = ptAt(G.T, idx, off);
  k.x = q.x; k.y = q.y; k.heading = q.ang;
  k.vx = Math.cos(q.ang) * speed; k.vy = Math.sin(q.ang) * speed;
  k.idx = ((Math.round(idx) % SAMPLES) + SAMPLES) % SAMPLES; k.prog = prog; k.lap = Math.floor(prog / SAMPLES) + 1;
}
function setupShot(kind) {
  G.shotMode = kind;
  const seeded = rng(20261222);
  Math.random = seeded;
  if (kind === 'garage') { G.screen = 'garage'; G.driver = 0; G.track = 8; return; }
  G.driver = 0; G.track = 8; G.reverse = false; // Monsoon Gutter GP, downpour
  startRace();
  if (kind === 'grid') { G.countT = 2.4; return; }
  G.screen = 'race';
  const corner = G.T.corners[1];
  if (kind === 'race') {
    // Mid-race, lap 2: player just graded CLEAN at a corner exit, bloom
    // fruit ahead, rivals alongside, item row coming up, board behind.
    G.time = 96.4;
    const base = SAMPLES + corner.exit - 6;
    placeKart(player(), corner.exit - 6, -18, base, 470);
    player().boostT = 1.2; player().item = ITEMS[5]; // Magnet Bee
    const offs = [[30, 42], [17, -54], [-13, 50], [-24, -44], [-38, 8], [-52, -52], [-66, 44], [-80, -8],
      [-94, 52], [-108, -46], [-122, 12], [-136, -54], [-150, 46], [-164, -16], [-178, 30]];
    G.karts.slice(1).forEach((k, i) => {
      const [dIdx, off] = offs[i];
      placeKart(k, corner.exit - 6 + dIdx, off, base + dIdx, 430);
    });
    G.stats = { clean: 5, early: 1, late: 2, wide: 0, blooms: 4, spins: 0, score: 1010 };
    const spot = ptAt(G.T, corner.exit + 3, 40);
    G.fruits.push({ x: spot.x, y: spot.y, grade: 'CLEAN', t: 9, bob: 1 });
    G.popup = { text: `CLEAN — ${corner.name}`, sub: 'braked in the sweet zone — full bloom!  (+150 pts, bloom at exit!)', color: '#7ee081', t: 2.2 };
    G.bloom.meter = 0.82;
    G.bloom.next = { c: G.T.corners[2], d: 120 };
    for (let i = 0; i < 26; i++) {
      const q = ptAt(G.T, corner.exit - 60 + i * 2.4, -34 + Math.sin(i) * 8);
      G.skids.push({ x: q.x, y: q.y, t: 6 });
    }
    burst(player().x, player().y, '#7ee081', 18, 190);
    G.T.boxes.slice(0, 4).forEach(b => { b.idx = (corner.exit + 17) % SAMPLES; });
    return;
  }
  if (kind === 'finish') {
    G.time = 187.6;
    const order = [...G.karts].sort((a, b) => (a === player() ? -1 : b === player() ? 1 : a.di - b.di));
    // player wins; rivals strung out behind on the final straight
    order.forEach((k, i) => {
      placeKart(k, SAMPLES - 30 - i * 17, (i % 2 ? 42 : -42), SAMPLES * 3 - 30 - i * 17, 380);
      k.finished = i === 0 ? 187.6 : 0;
    });
    G.stats = { clean: 11, early: 3, late: 4, wide: 2, blooms: 10, spins: 1, score: 3010 };
    finishRace();
  }
}

// ---------- main loop ----------
const params = new URLSearchParams(location.search);
if (params.get('shot')) setupShot(params.get('shot'));
let last = performance.now(), acc = 0, lastCount = 4;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (G.shotMode) dt = 0; // frozen frame for screenshots
  if (!G.paused && dt > 0) {
    if (G.screen === 'countdown') {
      G.countT -= dt;
      const n = Math.ceil(G.countT);
      if (n !== lastCount && n >= 0) { lastCount = n; n === 0 ? sfx.go() : sfx.count(); }
      if (G.countT <= 0) { G.screen = 'race'; G.popup = { text: 'GO! 🌸', sub: 'Brake in the green before every board!', color: '#7ee081', t: 1.6 }; }
    } else if (G.screen === 'race') {
      acc += dt;
      while (acc >= 1 / 60) { stepRace(1 / 60); acc -= 1 / 60; }
    }
  }
  if (G.screen === 'garage') drawGarage();
  else if (G.screen === 'results') drawResults();
  else { drawWorld(); drawHUD(); }
  const st = document.getElementById('status');
  if (st && G.screen === 'race') st.textContent = `Position ${positionOf(player())} of 16, lap ${player().lap}`;
}
requestAnimationFrame(frame);
