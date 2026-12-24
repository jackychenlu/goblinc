/** The sandbox: one hero, some monsters, a few rocks. No drawing and no clock in here, so tests can play it too. */
import { Brain, type Senses } from './brain';
import type { Monster } from './monster';
import { compile } from './tree';

export const W = 12, H = 10;
export const ROCKS = [
  { x: 3, y: 2.9, r: 0.8 }, { x: 9, y: 2.6, r: 0.65 }, { x: 9.7, y: 7.2, r: 0.85 },
  { x: 2.6, y: 7.3, r: 0.65 }, { x: 6, y: 8.5, r: 0.5 },
];
/** Headroom, so that nobody's horns leave the picture. */
const TOP = 0.45;
export const HERO = { r: 0.35, speed: 4.2, reach: 1.35, damage: 12, health: 100 };

export interface Mob {
  brain: Brain; x: number; y: number; homeX: number; homeY: number; r: number;
  health: number; hit: boolean; flash: number; say: string; sayLeft: number;
  /** Seconds until it comes back, or 0 while it is up. */
  gone: number; lives: number; swing: number;
}
export interface Shot { x: number; y: number; vx: number; vy: number; damage: number; left: number }
export interface Puff { x: number; y: number; r: number; age: number; kind: 'burst' | 'strike' | 'poof'; angle: number }
/** What the player wants: a direction with length 0 to 1, and whether to swing. */
export interface Wish { x: number; y: number; swing: boolean }

const girth = (m: Monster) => 0.42 * Math.sqrt(m.look.size);

export class World {
  hero = { x: 1.8, y: 5.2, facing: 0, health: HERO.health, safe: 0, swing: 0, gone: 0, moving: false };
  mobs: Mob[] = [];
  shots: Shot[] = [];
  puffs: Puff[] = [];
  time = 0;
  /** How often things happened. Tests read this. */
  count = { strikes: 0, shots: 0, bursts: 0, heroHurt: 0, mobHurt: 0, says: 0 };
  private lives = 0;

  constructor(public monster: Monster, private seed = 7) {
    const homes = [[8, 5], [6.8, 3.3], [7, 6.7], [10.3, 4.9]];
    for (let i = 0; i < monster.count; i++) {
      const [homeX, homeY] = homes[i];
      const m = { homeX, homeY, r: girth(monster), lives: 0 } as Mob;
      this.wake(m);
      this.mobs.push(m);
    }
  }

  private wake(m: Mob): void {
    Object.assign(m, { x: m.homeX, y: m.homeY, health: this.monster.health, hit: false, flash: 0, say: '', sayLeft: 0, gone: 0, swing: 0, brain: new Brain(compile(this.monster), this.seed + 101 * ++this.lives) });
    m.brain.facing = Math.PI;
  }

  /** Swaps in an edited monster without starting the scene over. */
  retune(monster: Monster): void {
    for (const m of this.mobs) {
      const facing = m.brain.facing;
      m.health = Math.min(monster.health, (m.health / this.monster.health) * monster.health);
      m.brain = new Brain(compile(monster), this.seed + 101 * ++this.lives);
      m.brain.facing = facing;
      m.r = girth(monster);
    }
    this.monster = monster;
  }

  senses(m: Mob): Senses {
    const h = this.hero;
    const cover: [number, number][] = [];
    for (const k of ROCKS) {
      const d = Math.hypot(k.x - h.x, k.y - h.y) || 1, far = k.r + m.r + 0.12;
      const x = k.x + ((k.x - h.x) / d) * far, y = k.y + ((k.y - h.y) / d) * far;
      if (x > m.r && x < W - m.r && y > m.r + TOP && y < H - m.r) cover.push([x, y]);
    }
    return {
      x: m.x, y: m.y, homeX: m.homeX, homeY: m.homeY,
      playerX: h.x, playerY: h.y, playerFacing: h.facing,
      canSee: !h.gone && clear(m.x, m.y, h.x, h.y),
      health: (m.health / this.monster.health) * 100, hit: m.hit,
      allies: this.mobs.filter((o) => o !== m && !o.gone).map((o) => [o.x, o.y]), cover,
    };
  }

  step(dt: number, wish: Wish): void {
    this.time += dt;
    this.stepHero(dt, wish);
    for (const m of this.mobs) this.stepMob(m, dt);
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.left -= dt;
      if (near(s, this.hero, HERO.r + 0.12)) { this.hurtHero(s.damage); s.left = 0; }
      if (s.x < 0 || s.y < 0 || s.x > W || s.y > H || ROCKS.some((k) => near(s, k, k.r))) s.left = 0;
    }
    this.shots = this.shots.filter((s) => s.left > 0);
    for (const p of this.puffs) p.age += dt;
    this.puffs = this.puffs.filter((p) => p.age < 0.5);
  }

  private stepHero(dt: number, wish: Wish): void {
    const h = this.hero;
    h.safe = Math.max(0, h.safe - dt); h.swing = Math.max(0, h.swing - dt);
    if (h.gone) {
      h.gone = Math.max(0, h.gone - dt);
      if (!h.gone) Object.assign(h, { x: 1.2, y: 5.2, facing: 0, health: HERO.health, safe: 1.2 });
      return;
    }
    const l = Math.hypot(wish.x, wish.y);
    h.moving = l > 0.05;
    if (h.moving) {
      const k = Math.min(1, l) / l;
      h.x += wish.x * k * HERO.speed * dt; h.y += wish.y * k * HERO.speed * dt;
      h.facing = Math.atan2(wish.y, wish.x);
    }
    push(h, HERO.r);
    if (wish.swing && !h.swing) {
      h.swing = 0.42;
      this.puffs.push({ x: h.x, y: h.y, r: HERO.reach, age: 0.2, kind: 'strike', angle: h.facing });
      for (const m of this.mobs) {
        if (m.gone || !near(m, h, HERO.reach + m.r)) continue;
        const a = Math.abs(((Math.atan2(m.y - h.y, m.x - h.x) - h.facing + 9 * Math.PI) % (2 * Math.PI)) - Math.PI);
        if (a < 1.2 || near(m, h, 0.8)) this.hurtMob(m, HERO.damage);
      }
    }
  }

  private stepMob(m: Mob, dt: number): void {
    m.flash = Math.max(0, m.flash - dt); m.sayLeft = Math.max(0, m.sayLeft - dt); m.swing = Math.max(0, m.swing - dt);
    if (m.gone) { m.gone = Math.max(0, m.gone - dt); if (!m.gone) this.wake(m); return; }
    const b = m.brain;
    b.tick(this.senses(m), dt);
    m.hit = false;
    m.health = Math.min(this.monster.health, m.health + (b.heal / 100) * this.monster.health);
    let vx = b.vx, vy = b.vy;
    // Slide around a rock instead of pressing into it.
    for (const k of ROCKS) {
      const ox = m.x - k.x, oy = m.y - k.y, d = Math.hypot(ox, oy) || 1;
      const into = -(vx * ox + vy * oy) / d;
      if (d < k.r + m.r + 0.08 && into > 0) {
        const side = -oy * vx + ox * vy >= 0 ? 1 : -1, v = Math.hypot(vx, vy);
        vx = (-oy / d) * side * v; vy = (ox / d) * side * v;
      }
    }
    m.x += vx * dt; m.y += vy * dt;
    for (const o of this.mobs) {
      if (o === m || o.gone) continue;
      const d = Math.hypot(m.x - o.x, m.y - o.y) || 1, gap = m.r + o.r - d;
      if (gap > 0) { m.x += ((m.x - o.x) / d) * gap * 0.5; m.y += ((m.y - o.y) / d) * gap * 0.5; }
    }
    push(m, m.r);
    for (const e of b.events) {
      if (e.type === 'say') { m.say = e.text; m.sayLeft = 1.4; this.count.says++; }
      if (e.type === 'shoot') { this.count.shots++; m.swing = 0.2; this.shots.push({ x: m.x + e.dx * m.r, y: m.y + e.dy * m.r, vx: e.dx * e.speed, vy: e.dy * e.speed, damage: e.damage, left: 5 }); }
      if (e.type === 'strike') {
        this.count.strikes++; m.swing = 0.2;
        this.puffs.push({ x: m.x, y: m.y, r: e.reach, age: 0.2, kind: 'strike', angle: b.facing });
        if (near(m, this.hero, e.reach + 0.05)) this.hurtHero(e.damage);
      }
      if (e.type === 'burst') {
        this.count.bursts++;
        this.puffs.push({ x: m.x, y: m.y, r: e.reach, age: 0, kind: 'burst', angle: 0 });
        if (near(m, this.hero, e.reach + 0.05)) this.hurtHero(e.damage);
        m.gone = 1.6;
      }
    }
  }

  private hurtHero(damage: number): void {
    const h = this.hero;
    if (h.safe || h.gone || !damage) return;
    this.count.heroHurt++;
    h.health -= damage; h.safe = 0.6;
    if (h.health <= 0) { h.gone = 1.4; this.puffs.push({ x: h.x, y: h.y, r: 0.8, age: 0, kind: 'poof', angle: 0 }); }
  }

  hurtMob(m: Mob, damage: number): void {
    this.count.mobHurt++;
    m.health -= damage; m.hit = true; m.flash = 0.15;
    if (m.health <= 0) { m.gone = 1.6; this.puffs.push({ x: m.x, y: m.y, r: m.r * 2, age: 0, kind: 'poof', angle: 0 }); }
  }
}

const near = (a: { x: number; y: number }, b: { x: number; y: number }, d: number) => Math.hypot(a.x - b.x, a.y - b.y) <= d;

/** Keeps a round thing out of the rocks and inside the walls. */
function push(o: { x: number; y: number }, r: number): void {
  for (const k of ROCKS) {
    const d = Math.hypot(o.x - k.x, o.y - k.y) || 1e-3, gap = k.r + r - d;
    if (gap > 0) { o.x += ((o.x - k.x) / d) * gap; o.y += ((o.y - k.y) / d) * gap; }
  }
  r += 0.15; // a little air at the edges
  o.x = Math.min(W - r, Math.max(r, o.x)); o.y = Math.min(H - r, Math.max(r + TOP, o.y));
}

/** True when no rock blocks the straight line between two points. */
export function clear(x1: number, y1: number, x2: number, y2: number): boolean {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1e-9;
  return !ROCKS.some((k) => {
    const t = Math.max(0, Math.min(1, ((k.x - x1) * dx + (k.y - y1) * dy) / l));
    return Math.hypot(x1 + dx * t - k.x, y1 + dy * t - k.y) < k.r;
  });
}

/** Plays the hero when nobody is at the controls: walks up, swings, backs off, looks away for a while. */
export class Understudy {
  private left = 0; private plan = 0; private tx = 4; private ty = 5;
  constructor(private seed = 5) {}
  private random() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  wish(w: World, dt: number): Wish {
    const h = w.hero, up = w.mobs.filter((m) => !m.gone);
    const m = up.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    this.left -= dt;
    if (this.left <= 0) {
      this.plan = (this.plan + 1) % 4;
      this.left = [2.2, 3.2, 2, 1.6][this.plan];
      const a = this.random() * 6.283;
      this.tx = Math.min(W - 1, Math.max(1, (m?.x ?? 7) + Math.cos(a) * 5));
      this.ty = Math.min(H - 1, Math.max(1, (m?.y ?? 5) + Math.sin(a) * 5));
    }
    if (!m || h.gone) return { x: 0, y: 0, swing: false };
    const dx = m.x - h.x, dy = m.y - h.y, d = Math.hypot(dx, dy) || 1;
    if (this.plan === 1) return d > 1 + m.r ? { x: (dx / d) * 0.85, y: (dy / d) * 0.85, swing: false } : { x: (dx / d) * 0.06, y: (dy / d) * 0.06, swing: true };
    if (this.plan === 3) return { x: 0, y: 0, swing: false };
    const gx = this.tx - h.x, gy = this.ty - h.y, g = Math.hypot(gx, gy);
    return g < 0.3 ? { x: 0, y: 0, swing: false } : { x: (gx / g) * 0.7, y: (gy / g) * 0.7, swing: false };
  }
}
