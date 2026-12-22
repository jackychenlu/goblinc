/** Paints the sandbox. All shapes are drawn here from scratch, in tiles, with the light from the top left. */
import { leaf, type Lang } from './leaves';
import type { Look } from './monster';
import { H, HERO, ROCKS, W, type World } from './world';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = '#15241b';

/** Mixes a #rrggbb color towards black (k < 0) or white (k > 0). */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0 : 255, a = Math.abs(k);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * a));
  return `rgb(${c.join(',')})`;
}

function body(g: G, shape: Look['shape'], t: number): void {
  g.beginPath();
  if (shape === 'blob') { g.moveTo(-0.5, 0.42); g.bezierCurveTo(-0.62, -0.2, -0.34, -0.52, 0, -0.52); g.bezierCurveTo(0.34, -0.52, 0.62, -0.2, 0.5, 0.42); g.quadraticCurveTo(0, 0.54, -0.5, 0.42); }
  if (shape === 'egg') g.ellipse(0, -0.06, 0.43, 0.54, 0, 0, TAU);
  if (shape === 'spike') {
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU - Math.PI / 2, r = i % 2 ? 0.4 : 0.56; g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 0.04); }
    g.closePath();
  }
  if (shape === 'brick') { g.moveTo(-0.44, 0.46); g.lineTo(-0.52, -0.28); g.quadraticCurveTo(-0.5, -0.5, -0.28, -0.5); g.lineTo(0.28, -0.5); g.quadraticCurveTo(0.5, -0.5, 0.52, -0.28); g.lineTo(0.44, 0.46); g.closePath(); }
  if (shape === 'wisp') {
    g.moveTo(-0.42, 0.36); g.bezierCurveTo(-0.5, -0.3, -0.3, -0.56, 0, -0.56); g.bezierCurveTo(0.3, -0.56, 0.5, -0.3, 0.42, 0.36);
    for (let i = 0; i < 4; i++) { const x = 0.42 - i * 0.21; g.quadraticCurveTo(x - 0.05, 0.56 + Math.sin(t * 5 + i) * 0.05, x - 0.105, 0.36); g.quadraticCurveTo(x - 0.16, 0.22, x - 0.21, 0.36); }
    g.closePath();
  }
  if (shape === 'drop') { g.moveTo(0.05, -0.64); g.bezierCurveTo(0.12, -0.36, 0.5, -0.2, 0.47, 0.12); g.bezierCurveTo(0.44, 0.52, -0.44, 0.52, -0.47, 0.12); g.bezierCurveTo(-0.5, -0.2, -0.1, -0.3, 0.05, -0.64); }
}

export interface Pose { facing: number; t: number; flash?: boolean; doing?: string; walking?: boolean }

/** Draws one monster around 0,0. A look of size 1 is about one tile wide. */
export function drawMonster(g: G, look: Look, pose: Pose): void {
  const { t, doing = '' } = pose, s = Math.sqrt(look.size) * 1.05;
  const winding = ['strike', 'dash', 'shoot', 'burst'].includes(doing);
  const hop = pose.walking ? Math.abs(Math.sin(t * 9)) * 0.1 : 0;
  const swell = doing === 'burst' ? 1.18 + Math.sin(t * 30) * 0.08 : 1;
  const squash = winding ? 0.9 : 1 + Math.sin(t * 2.6) * 0.025;
  g.save();
  g.scale(s, s);
  g.fillStyle = 'rgba(8,20,13,.35)';
  g.beginPath(); g.ellipse(0.06, 0.46, 0.5 - hop, 0.15, 0, 0, TAU); g.fill();
  g.translate(doing === 'burst' ? Math.sin(t * 60) * 0.03 : 0, 0.46 - hop);
  g.scale(swell * (2 - squash), swell * squash);
  g.translate(0, -0.46);

  const base = pose.flash ? '#ffffff' : look.color;
  g.lineJoin = 'round'; g.lineCap = 'round';
  // feet
  if (look.shape !== 'wisp') {
    g.fillStyle = shade(look.color, -0.45);
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 0.2, 0.45 + (pose.walking ? Math.sin(t * 9 + k) * 0.04 : 0), 0.13, 0.08, 0, 0, TAU); g.fill(); }
  }
  // horns
  for (let i = 0; i < look.horns; i++) {
    const x = look.horns === 1 ? 0 : -0.3 + (0.6 * i) / (look.horns - 1), lean = x * 0.5;
    g.fillStyle = '#f4e9c6'; g.strokeStyle = INK; g.lineWidth = 0.045;
    g.beginPath(); g.moveTo(x - 0.1, -0.38); g.quadraticCurveTo(x + lean * 0.4 - 0.04, -0.6, x + lean, -0.76); g.quadraticCurveTo(x + lean * 0.4 + 0.12, -0.58, x + 0.1, -0.38); g.closePath(); g.fill(); g.stroke();
  }
  body(g, look.shape, t);
  g.fillStyle = base; g.fill();
  if (!pose.flash) {
    g.save();
    g.clip();
    g.fillStyle = shade(look.color, -0.24);
    g.beginPath(); g.ellipse(0.2, 0.3, 0.62, 0.44, -0.5, 0, TAU); g.fill();
    g.fillStyle = look.color;
    g.beginPath(); g.ellipse(-0.08, -0.02, 0.5, 0.42, -0.3, 0, TAU); g.fill();
    g.fillStyle = shade(look.color, 0.38);
    g.beginPath(); g.ellipse(-0.24, -0.34, 0.16, 0.08, -0.6, 0, TAU); g.fill();
    g.restore();
  }
  body(g, look.shape, t);
  g.strokeStyle = INK; g.lineWidth = 0.055; g.stroke();

  // eyes look where the monster is heading
  const asleep = doing === 'rest', lx = Math.cos(pose.facing) * 0.05, ly = Math.sin(pose.facing) * 0.04, n = look.eyes;
  const r = n === 1 ? 0.19 : n === 2 ? 0.135 : 0.105, blink = (t * 0.37 + look.size) % 1 < 0.04;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * r * 2.15 + lx * 1.6, y = -0.12 + (n > 2 && i % 2 ? -0.09 : 0) + ly;
    if (asleep || blink) { g.strokeStyle = INK; g.lineWidth = 0.045; g.beginPath(); g.arc(x, y, r * 0.7, 0.2, Math.PI - 0.2); g.stroke(); continue; }
    g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(x + lx * (r / 0.14), y + ly * (r / 0.14), r * 0.48, 0, TAU); g.fill();
    if (winding || doing === 'chase') { g.strokeStyle = INK; g.lineWidth = 0.055; const k = n === 1 ? 0 : Math.sign(i - (n - 1) / 2 || 1); g.beginPath(); g.moveTo(x - r, y - r * (0.95 + 0.35 * k * -1)); g.lineTo(x + r, y - r * (0.95 + 0.35 * k)); g.stroke(); }
  }
  // mouth
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 0.045;
  g.beginPath();
  if (winding || doing === 'chase') {
    g.moveTo(-0.18 + lx, 0.14); g.quadraticCurveTo(lx, 0.34, 0.18 + lx, 0.14); g.closePath(); g.fill();
    g.fillStyle = '#fffdf2'; g.beginPath(); g.moveTo(-0.1 + lx, 0.15); g.lineTo(-0.055 + lx, 0.225); g.lineTo(-0.01 + lx, 0.15); g.fill();
  } else if (doing === 'flee' || doing === 'hide') { g.ellipse(lx, 0.18, 0.07, 0.09, 0, 0, TAU); g.fill(); } else { g.arc(lx, 0.11, 0.09, 0.3, Math.PI - 0.3); g.stroke(); }
  g.restore();
}

function hero(g: G, w: World): void {
  const h = w.hero, t = w.time;
  if (h.gone) return;
  if (h.safe && Math.floor(t * 16) % 2) g.globalAlpha = 0.45;
  g.save();
  g.translate(h.x, h.y);
  g.fillStyle = 'rgba(8,20,13,.35)'; g.beginPath(); g.ellipse(0.05, 0.32, 0.34, 0.12, 0, 0, TAU); g.fill();
  const bob = h.moving ? Math.abs(Math.sin(t * 11)) * 0.06 : 0, left = Math.cos(h.facing) < 0 ? -1 : 1;
  g.translate(0, -bob);
  g.strokeStyle = INK; g.lineWidth = 0.055; g.lineJoin = 'round'; g.lineCap = 'round';
  // which way the hero looks
  g.save(); g.rotate(h.facing); g.fillStyle = 'rgba(255,253,242,.16)'; g.beginPath(); g.moveTo(0.3, 0); g.arc(0, 0, 1.5, -0.55, 0.55); g.closePath(); g.fill(); g.restore();
  // sword
  g.save(); g.rotate(h.facing + (h.swing > 0.2 ? (h.swing - 0.31) * 9 : 0.75));
  g.fillStyle = '#dfe8e4'; g.beginPath(); g.moveTo(0.3, -0.05); g.lineTo(0.86, -0.045); g.lineTo(0.96, 0); g.lineTo(0.86, 0.045); g.lineTo(0.3, 0.05); g.closePath(); g.fill(); g.stroke();
  g.restore();
  // cloak, scarf, head
  g.fillStyle = '#fbf3df'; g.beginPath(); g.moveTo(-0.27, 0.32); g.quadraticCurveTo(-0.3, -0.1, 0, -0.14); g.quadraticCurveTo(0.3, -0.1, 0.27, 0.32); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f7c9a4'; g.beginPath(); g.arc(0, -0.26, 0.22, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#3b2a26'; g.beginPath(); g.arc(0, -0.29, 0.225, Math.PI * 1.02, -0.02); g.quadraticCurveTo(0.1 * left, -0.36, -0.22, -0.28); g.fill();
  g.fillStyle = INK; for (const k of [-0.07, 0.07]) { g.beginPath(); g.arc(k + 0.05 * left, -0.22, 0.026, 0, TAU); g.fill(); }
  g.fillStyle = '#ff5b52'; g.beginPath(); g.ellipse(0, -0.06, 0.22, 0.075, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-0.16 * left, -0.05); g.lineTo(-0.44 * left, 0.02 + Math.sin(t * 8) * 0.05); g.lineTo(-0.36 * left, 0.14); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.globalAlpha = 1;
}

function ground(g: G): void {
  g.fillStyle = '#31573f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3a6447';
  for (const [x, y, a, b] of [[2.2, 5.1, 2.3, 1.4], [8, 5, 2.8, 1.7], [5.8, 1.4, 1.8, 0.8], [10.8, 9.2, 1.7, 0.9]]) { g.beginPath(); g.ellipse(x, y, a, b, 0.1, 0, TAU); g.fill(); }
  g.fillStyle = '#2a4c37';
  for (const [x, y, a, b] of [[4.7, 6.6, 1.2, 0.5], [11, 1.1, 1.4, 0.7], [0.9, 9.5, 1.4, 0.6]]) { g.beginPath(); g.ellipse(x, y, a, b, -0.1, 0, TAU); g.fill(); }
  // tufts and mushrooms, always in the same places
  g.lineCap = 'round'; g.strokeStyle = '#6f9a4c'; g.lineWidth = 0.06;
  let s = 17;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 28; i++) {
    const x = 0.4 + next() * (W - 0.8), y = 0.5 + next() * (H - 0.8);
    if (ROCKS.some((k) => Math.hypot(k.x - x, k.y - y) < k.r + 0.25)) continue;
    if (i % 6 === 0) {
      g.fillStyle = '#efe2c4'; g.fillRect(x - 0.04, y - 0.02, 0.08, 0.14);
      g.fillStyle = '#e8705f'; g.beginPath(); g.arc(x, y, 0.13, Math.PI, 0); g.fill();
      g.fillStyle = '#ffe9d9'; g.beginPath(); g.arc(x - 0.04, y - 0.06, 0.025, 0, TAU); g.fill();
    } else for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * 0.08, y - 0.17 + Math.abs(k) * 0.05); g.stroke(); }
  }
}

function rock(g: G, k: { x: number; y: number; r: number }): void {
  g.save(); g.translate(k.x, k.y); g.scale(k.r, k.r);
  g.fillStyle = 'rgba(8,20,13,.35)'; g.beginPath(); g.ellipse(0.16, 0.5, 1.02, 0.6, 0, 0, TAU); g.fill();
  const path = () => { g.beginPath(); g.moveTo(-0.98, 0.42); g.quadraticCurveTo(-1.02, -0.42, -0.5, -0.86); g.quadraticCurveTo(0.12, -1.1, 0.62, -0.72); g.quadraticCurveTo(1.04, -0.3, 0.98, 0.46); g.quadraticCurveTo(0.5, 0.94, -0.1, 0.9); g.quadraticCurveTo(-0.8, 0.84, -0.98, 0.42); g.closePath(); };
  path(); g.fillStyle = '#93a096'; g.fill();
  g.save(); g.clip();
  g.fillStyle = '#6d7b73'; g.beginPath(); g.moveTo(1.1, -0.5); g.lineTo(0.25, 0.1); g.lineTo(-0.3, 1.1); g.lineTo(1.2, 1.1); g.fill();
  g.fillStyle = '#86a94a'; g.beginPath(); g.ellipse(-0.15, -0.92, 0.85, 0.42, 0.1, 0, TAU); g.fill();
  g.fillStyle = '#a5c45c'; g.beginPath(); g.ellipse(-0.35, -0.98, 0.5, 0.26, -0.1, 0, TAU); g.fill();
  g.restore();
  path(); g.strokeStyle = INK; g.lineWidth = 0.06 / k.r; g.lineJoin = 'round'; g.stroke();
  g.restore();
}

function bubble(g: G, x: number, y: number, text: string, loud: boolean, font: string, below = false): void {
  g.font = `${loud ? 700 : 600} ${loud ? 0.42 : 0.34}px ${font}`;
  const wide = g.measureText(text).width + 0.32, tall = loud ? 0.62 : 0.5;
  const bx = Math.min(W - wide - 0.1, Math.max(0.1, x - wide / 2)), by = Math.max(0.1, y - tall);
  g.fillStyle = loud ? '#fffdf2' : 'rgba(21,36,27,.82)';
  g.beginPath(); g.roundRect(bx, by, wide, tall, tall / 2);
  g.fill();
  if (loud && !below) { g.beginPath(); g.moveTo(x - 0.1, by + tall - 0.02); g.lineTo(x, by + tall + 0.17); g.lineTo(x + 0.12, by + tall - 0.02); g.fill(); }
  g.fillStyle = loud ? INK : '#eef6cf'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, bx + wide / 2, by + tall / 2 + 0.02);
}

function bar(g: G, x: number, y: number, part: number, color: string): void {
  g.fillStyle = 'rgba(8,20,13,.6)'; g.beginPath(); g.roundRect(x - 0.45, y, 0.9, 0.13, 0.065); g.fill();
  if (part > 0) { g.fillStyle = color; g.beginPath(); g.roundRect(x - 0.45, y, Math.max(0.13, 0.9 * part), 0.13, 0.065); g.fill(); }
}

export function drawWorld(g: G, w: World, lang: Lang, font: string): void {
  ground(g);
  const things: { y: number; draw: () => void }[] = ROCKS.map((k) => ({ y: k.y + k.r * 0.4, draw: () => rock(g, k) }));
  things.push({ y: w.hero.y, draw: () => hero(g, w) });
  for (const m of w.mobs) {
    if (m.gone) continue;
    things.push({ y: m.y, draw: () => {
      g.save(); g.translate(m.x, m.y - 0.1);
      const b = m.brain, still = Math.hypot(b.vx, b.vy) < 0.1;
      drawMonster(g, w.monster.look, { facing: b.facing, t: w.time + m.homeX, flash: m.flash > 0, doing: b.doing === 'pause' && m.say === 'Zzz' ? 'rest' : b.doing, walking: !still });
      g.restore();
    } });
  }
  things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());

  for (const s of w.shots) {
    g.fillStyle = 'rgba(8,20,13,.3)'; g.beginPath(); g.ellipse(s.x, s.y + 0.22, 0.14, 0.06, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffe27a'; g.strokeStyle = INK; g.lineWidth = 0.05; g.beginPath(); g.arc(s.x, s.y, 0.14, 0, TAU); g.fill(); g.stroke();
  }
  for (const p of w.puffs) {
    const k = p.age / 0.5;
    if (p.kind === 'strike') { g.strokeStyle = `rgba(255,253,242,${0.9 * (1 - k)})`; g.lineWidth = 0.14 * (1 - k) + 0.02; g.beginPath(); g.arc(p.x, p.y, p.r * 0.85, p.angle - 0.9, p.angle + 0.9); g.stroke(); continue; }
    g.fillStyle = p.kind === 'burst' ? `rgba(255,150,70,${0.75 * (1 - k)})` : `rgba(251,243,223,${0.8 * (1 - k)})`;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.beginPath(); g.arc(p.x + Math.cos(a) * p.r * k, p.y + Math.sin(a) * p.r * k, p.r * 0.3 * (1 - k * 0.6), 0, TAU); g.fill(); }
  }
  if (!w.hero.gone) bar(g, w.hero.x, w.hero.y - 0.78, w.hero.health / HERO.health, '#ff7a6e');
  for (const m of w.mobs) {
    if (m.gone) continue;
    const top = m.y - m.r * 1.65 - 0.35, low = top < 0.85; // no room above, so talk below
    bar(g, m.x, Math.max(0.05, top), m.health / w.monster.health, '#cfe04a');
    if (m.sayLeft && m.say) bubble(g, m.x, low ? m.y + m.r * 1.3 + 0.8 : top - 0.2, m.say, true, font, low);
    else if (m.brain.doing) bubble(g, m.x, low ? m.y + m.r * 1.3 + 0.65 : top - 0.1, leaf(m.brain.doing).short[lang], false, font);
  }
}
