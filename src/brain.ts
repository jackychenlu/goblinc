/**
 * Runs a behavior tree. It never touches the world: it reads senses and answers with a wish.
 * runtimes/godot/goblinc.gd and runtimes/csharp/Goblinc.cs are the same file in other languages,
 * and the tests hold all three to the same answers. Change one, change them all.
 */
import { leaf } from './leaves';
import type { Tree } from './tree';

export interface Senses {
  x: number; y: number;
  homeX: number; homeY: number;
  playerX: number; playerY: number;
  /** Radians, 0 points along +x. */
  playerFacing: number;
  /** Nothing solid stands between the two. */
  canSee: boolean;
  /** 0 to 100. */
  health: number;
  /** Was hit since the last tick. */
  hit: boolean;
  allies: [number, number][];
  /** Places the hero cannot see right now. */
  cover: [number, number][];
}
export type Happening =
  | { type: 'strike'; damage: number; reach: number }
  | { type: 'shoot'; damage: number; speed: number; dx: number; dy: number }
  | { type: 'burst'; damage: number; reach: number }
  | { type: 'say'; text: string };

type Status = 0 | 1 | 2;
const FAIL = 0, DONE = 1, BUSY = 2;
const NEVER = -1e9;

interface Node {
  type: string; p: Record<string, number | string>; kids: Node[];
  at: number; on: boolean; t: number;
  // scratch space for actions
  tx: number; ty: number; until: number; leg: number; hit: boolean; last: number;
}

export class Brain {
  /** The answer, new on every tick. */
  vx = 0; vy = 0; facing = 0; heal = 0;
  events: Happening[] = [];
  /** Which rule is acting, or -1, and which action it is on. */
  rule = -1; doing = '';

  private root: Node;
  private s!: Senses;
  private time = 0;
  private dt = 0;
  private lastHit = NEVER;
  private seen = false; private seenAt = NEVER; private seenX = 0; private seenY = 0;
  private dx = 0; private dy = 0; private dist = 0;

  constructor(tree: Tree, private seed = 1) {
    this.seed = Math.max(1, Math.floor(seed) % 2147483647);
    this.root = this.build(tree);
  }

  tick(s: Senses, dt: number): void {
    this.s = s; this.dt = dt;
    this.vx = 0; this.vy = 0; this.heal = 0; this.events = []; this.rule = -1; this.doing = '';
    this.dx = s.playerX - s.x; this.dy = s.playerY - s.y;
    this.dist = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
    if (s.hit) this.lastHit = this.time;
    this.run(this.root);
    this.time += dt;
  }

  private build(t: Tree): Node {
    return { type: t.type, p: t.params, kids: t.kids.map((k) => this.build(k)), at: 0, on: false, t: 0, tx: 0, ty: 0, until: 0, leg: 0, hit: false, last: NEVER };
  }

  private stop(n: Node): void { n.at = 0; n.on = false; n.t = 0; for (const k of n.kids) this.stop(k); }

  private run(n: Node): Status {
    switch (n.type) {
      case 'selector':
        for (let i = 0; i < n.kids.length; i++) {
          const r = this.run(n.kids[i]);
          if (r === FAIL) continue;
          for (let j = i + 1; j < n.kids.length; j++) this.stop(n.kids[j]);
          this.rule = i;
          return r;
        }
        return FAIL;
      case 'reactive':
        for (const k of n.kids) {
          const r = this.run(k);
          if (r === DONE) continue;
          if (r === FAIL) this.stop(n);
          return r;
        }
        return DONE;
      case 'sequence':
        while (n.at < n.kids.length) {
          const r = this.run(n.kids[n.at]);
          if (r === BUSY) return BUSY;
          if (r === FAIL) { this.stop(n); return FAIL; }
          n.at++;
        }
        n.at = 0;
        return DONE;
      case 'not':
        return this.run(n.kids[0]) === DONE ? FAIL : DONE;
      case 'every':
        if (this.time - n.last < num(n, 'seconds')) return FAIL;
        n.last = this.time;
        return DONE;
    }
    if (leaf(n.type).kind === 'check') return this.check(n) ? DONE : FAIL;
    if (!n.on) { n.on = true; n.t = 0; n.hit = false; n.until = 0; n.tx = this.s.x; n.ty = this.s.y; }
    this.doing = n.type;
    const r = this.act(n);
    if (r === BUSY) n.t += this.dt; else n.on = false;
    return r;
  }

  private check(n: Node): boolean {
    const s = this.s;
    switch (n.type) {
      case 'sees_player': {
        if (!s.canSee || this.dist > num(n, 'range')) return false;
        if (num(n, 'cone') < 360 && turn(this.facing, Math.atan2(this.dy, this.dx)) > (num(n, 'cone') * Math.PI) / 360) return false;
        this.seen = true; this.seenAt = this.time; this.seenX = s.playerX; this.seenY = s.playerY;
        return true;
      }
      case 'lost_player': return this.seen && this.time > this.seenAt && this.time - this.seenAt <= num(n, 'seconds');
      case 'player_within': return this.dist <= num(n, 'range');
      case 'player_watching': return s.canSee && turn(s.playerFacing, Math.atan2(-this.dy, -this.dx)) <= (num(n, 'cone') * Math.PI) / 360;
      case 'health_below': return s.health < num(n, 'percent');
      case 'was_hit': return this.time - this.lastHit <= num(n, 'seconds');
      case 'far_from_home': return length(s.homeX - s.x, s.homeY - s.y) > num(n, 'range');
      case 'ally_within':
        for (const a of s.allies) if (length(a[0] - s.x, a[1] - s.y) <= num(n, 'range')) return true;
        return false;
    }
    return false;
  }

  private act(n: Node): Status {
    const s = this.s;
    switch (n.type) {
      case 'wander':
        if (n.t === 0 || length(n.tx - s.x, n.ty - s.y) < 0.2 || this.time > n.until + 4) {
          const a = this.random() * 2 * Math.PI, r = Math.sqrt(this.random()) * num(n, 'radius');
          n.tx = s.homeX + Math.cos(a) * r; n.ty = s.homeY + Math.sin(a) * r;
          n.until = this.time + 0.3 + this.random() * 0.9;
        }
        if (this.time >= n.until) this.moveTo(n.tx, n.ty, num(n, 'speed'));
        return BUSY;
      case 'patrol': {
        if (n.t === 0) n.until = this.time;
        const r = num(n, 'radius');
        const cx = s.homeX + (n.leg === 1 || n.leg === 2 ? r : -r), cy = s.homeY + (n.leg >= 2 ? r : -r);
        if (this.moveTo(cx, cy, num(n, 'speed')) < 0.2 || this.time > n.until + 6) { n.leg = (n.leg + 1) % 4; n.until = this.time; }
        return BUSY;
      }
      case 'chase':
        if (this.dist <= num(n, 'reach')) { this.look(); return DONE; }
        this.move(this.dx, this.dy, num(n, 'speed'));
        return BUSY;
      case 'flee':
        if (this.dist >= num(n, 'range')) return DONE;
        if (this.dist < 1e-6) this.move(1, 0, num(n, 'speed')); else this.move(-this.dx, -this.dy, num(n, 'speed'));
        return BUSY;
      case 'circle': {
        if (n.t === 0 || this.time > n.until) { n.leg = this.random() < 0.5 ? -1 : 1; n.until = this.time + 2 + this.random() * 2; }
        const d = Math.max(this.dist, 1e-6), off = Math.max(-1, Math.min(1, d - num(n, 'range')));
        this.move((-this.dy / d) * n.leg + (this.dx / d) * off, (this.dx / d) * n.leg + (this.dy / d) * off, num(n, 'speed'));
        this.look();
        return BUSY;
      }
      case 'search':
        if (!this.seen) return FAIL;
        if (n.t > 5) return DONE;
        return this.moveTo(this.seenX, this.seenY, num(n, 'speed')) < 0.3 ? DONE : BUSY;
      case 'go_home':
        return this.moveTo(s.homeX, s.homeY, num(n, 'speed')) < 0.3 ? DONE : BUSY;
      case 'hide': {
        let best = -1, near = 1e9;
        for (let i = 0; i < s.cover.length; i++) {
          const c = s.cover[i], d = length(c[0] - s.x, c[1] - s.y);
          if (d < near && length(c[0] - s.playerX, c[1] - s.playerY) >= 1.5) { near = d; best = i; }
        }
        if (best < 0) return FAIL;
        return this.moveTo(s.cover[best][0], s.cover[best][1], num(n, 'speed')) < 0.25 ? DONE : BUSY;
      }
      case 'strike':
        this.look();
        if (n.t < num(n, 'windup')) return BUSY;
        this.events.push({ type: 'strike', damage: num(n, 'damage'), reach: num(n, 'reach') });
        return DONE;
      case 'shoot': {
        this.look();
        if (n.t < num(n, 'windup')) return BUSY;
        const d = Math.max(this.dist, 1e-6);
        this.events.push({ type: 'shoot', damage: num(n, 'damage'), speed: num(n, 'speed'), dx: this.dx / d, dy: this.dy / d });
        return DONE;
      }
      case 'dash':
        if (n.t === 0 || n.t < num(n, 'windup')) { this.look(); n.tx = this.dx; n.ty = this.dy; }
        if (n.t < num(n, 'windup')) return BUSY;
        if (n.t >= num(n, 'windup') + num(n, 'seconds')) return DONE;
        this.move(n.tx, n.ty, num(n, 'speed'));
        if (!n.hit && this.dist <= 0.9) { n.hit = true; this.events.push({ type: 'strike', damage: num(n, 'damage'), reach: 0.9 }); }
        return BUSY;
      case 'burst':
        this.look();
        if (n.t < num(n, 'windup')) return BUSY;
        this.events.push({ type: 'burst', damage: num(n, 'damage'), reach: num(n, 'reach') });
        return DONE;
      case 'rest':
        if (s.health >= 100) return DONE;
        this.heal = num(n, 'percent') * this.dt;
        return BUSY;
      case 'pause':
        if (n.t === 0 && n.p.say) this.events.push({ type: 'say', text: String(n.p.say) });
        return n.t >= num(n, 'seconds') ? DONE : BUSY;
    }
    return FAIL;
  }

  private look(): void { if (this.dist > 1e-6) this.facing = Math.atan2(this.dy, this.dx); }

  private move(x: number, y: number, speed: number): void {
    const l = length(x, y);
    if (l < 1e-6) { this.vx = 0; this.vy = 0; return; }
    this.vx = (x / l) * speed; this.vy = (y / l) * speed;
    this.facing = Math.atan2(y, x);
  }

  /** Heads for a point without running past it, and says how far it still was. */
  private moveTo(x: number, y: number, speed: number): number {
    const d = length(x - this.s.x, y - this.s.y);
    this.move(x - this.s.x, y - this.s.y, Math.min(speed, d / Math.max(this.dt, 1e-6)));
    return d;
  }

  /** Small and the same in every language, so a monster can be replayed. */
  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }
}

const num = (n: Node, k: string): number => n.p[k] as number;
const length = (x: number, y: number): number => Math.sqrt(x * x + y * y);
/** The angle between two directions, 0 to PI. */
function turn(a: number, b: number): number {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}
