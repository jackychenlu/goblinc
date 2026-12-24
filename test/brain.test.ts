import { describe, expect, it } from 'vitest';
import { Brain, type Senses } from '../src/brain';
import { parseMonster } from '../src/monster';
import { PRESETS } from '../src/presets';
import { lint } from '../src/monster';
import { compile } from '../src/tree';
import { H, ROCKS, Understudy, W, World, clear } from '../src/world';

const calm: Senses = { x: 0, y: 0, homeX: 0, homeY: 0, playerX: 5, playerY: 0, playerFacing: 0, canSee: true, health: 100, hit: false, allies: [], cover: [] };
const brain = (...rules: unknown[]) => new Brain(compile(parseMonster({ rules })));
const run = (b: Brain, s: Partial<Senses>, ticks = 1) => { const seen: string[] = []; for (let i = 0; i < ticks; i++) { b.tick({ ...calm, ...s }, 0.1); seen.push(b.events.map((e) => e.type).join() || b.doing); } return seen; };

describe('rules', () => {
  const near = { check: 'player_within', range: 2 }, hit = { act: 'strike', windup: 0.25 }, idle = { do: [{ act: 'wander' }] };

  it('gives the first rule that fits the turn, on every tick', () => {
    const b = brain({ when: [near], do: [{ act: 'flee' }] }, idle);
    run(b, {}); expect(b.rule).toBe(1);
    run(b, { playerX: 1 }); expect(b.rule).toBe(0);
    run(b, {}); expect(b.rule).toBe(1);
  });
  it('drops a rule when it no longer holds, unless it is committed', () => {
    const loose = brain({ when: [near], do: [hit] }, idle), firm = brain({ when: [near], do: [hit], commit: true }, idle);
    for (const b of [loose, firm]) run(b, { playerX: 1 });
    expect(run(loose, {}, 5)).not.toContain('strike');
    expect(run(firm, {}, 5)).toContain('strike');
  });
  it('lets a higher rule interrupt a committed one, which then starts over', () => {
    const b = brain({ when: [{ check: 'health_below', percent: 50 }], do: [{ act: 'pause' }] }, { when: [near], do: [hit], commit: true });
    run(b, { playerX: 1 }, 2);
    run(b, { playerX: 1, health: 10 }); expect(b.rule).toBe(0);
    expect(run(b, { playerX: 1 }, 4)).toEqual(['strike', 'strike', 'strike', 'strike']);
    expect(b.events).toHaveLength(1);
  });
  it('starts an "every" rule at most once in that time', () => {
    const b = brain({ every: 1, do: [{ act: 'shoot', windup: 0.05 }], commit: true }, idle);
    let shots = 0;
    for (let i = 0; i < 50; i++) { run(b, {}); shots += b.events.length; }
    expect(shots).toBe(5);
  });
  it('turns a condition around with "not"', () => {
    const b = brain({ when: [{ ...near, not: true }], do: [{ act: 'chase' }] });
    run(b, {}); expect(b.rule).toBe(0);
    run(b, { playerX: 1 }); expect(b.rule).toBe(-1);
  });
  it('searches where the hero was last seen, and only for a while', () => {
    const b = brain({ when: [{ check: 'sees_player' }], do: [{ act: 'chase' }] }, { when: [{ check: 'lost_player', seconds: 1 }], do: [{ act: 'search' }] }, idle);
    run(b, { canSee: false }); expect(b.rule).toBe(2);
    run(b, { playerX: 0, playerY: 5 });
    run(b, { playerX: 9, playerY: 0, canSee: false }); expect(b.doing).toBe('search'); expect(b.vy).toBeGreaterThan(1); expect(Math.abs(b.vx)).toBeLessThan(1e-9);
    run(b, { canSee: false }, 12); expect(b.rule).toBe(2);
  });
  it('sees only what is in front of it when it has a narrow view', () => {
    const b = brain({ when: [{ check: 'sees_player', cone: 90 }], do: [{ act: 'pause' }] });
    run(b, { playerX: -5 }); expect(b.rule).toBe(-1);
    run(b, { playerX: 5 }); expect(b.rule).toBe(0);
  });
  it('falls through when there is nowhere to hide', () => {
    const b = brain({ do: [{ act: 'hide' }] }, idle);
    run(b, {}); expect(b.rule).toBe(1);
    run(b, { cover: [[-3, 0]] }); expect(b.rule).toBe(0); expect(b.vx).toBeLessThan(0);
  });
});

/** Plays a monster against a scripted hero and says how it went. */
function fight(id: string, seconds: number, hero: (w: World) => { x: number; y: number; swing: boolean }) {
  const w = new World(PRESETS.find((p) => p.id === id)!.build('en')), rules = new Set<string>();
  let nearest = 99, farthest = 0;
  for (let i = 0; i < seconds * 60; i++) {
    w.step(1 / 60, hero(w));
    const m = w.mobs[0], d = Math.hypot(m.x - w.hero.x, m.y - w.hero.y);
    if (!m.gone) { nearest = Math.min(nearest, d); farthest = Math.max(farthest, d); if (m.brain.rule >= 0) rules.add(w.monster.rules[m.brain.rule].name); }
  }
  return { w, rules, nearest, farthest };
}
const stand = () => ({ x: 0, y: 0, swing: false });
const at = (w: World, swing: boolean) => { const m = w.mobs[0], h = w.hero, dx = m.x - h.x, dy = m.y - h.y, d = Math.hypot(dx, dy) || 1; return d > 1.1 ? { x: dx / d, y: dy / d, swing: false } : { x: (dx / d) * 0.06, y: (dy / d) * 0.06, swing }; };

describe('the twenty', () => {
  it('are twenty different monsters in both languages, with no dead rules', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(20);
    expect(new Set(PRESETS.map((p) => p.name.en)).size).toBe(20);
    expect(new Set(PRESETS.map((p) => p.name.zh)).size).toBe(20);
    for (const p of PRESETS) for (const lang of ['en', 'zh'] as const) expect(lint(p.build(lang)), p.id).toEqual([]);
  });
  it.each(PRESETS.map((p) => [p.id]))('%s stays in the arena, out of the rocks, and never loses its numbers', (id) => {
    const u = new Understudy(3);
    fight(id, 60, (w) => {
      for (const m of [...w.mobs, w.hero]) {
        expect(Number.isFinite(m.x + m.y)).toBe(true);
        expect(m.x > 0 && m.y > 0 && m.x < W && m.y < H).toBe(true);
        for (const k of ROCKS) expect(Math.hypot(m.x - k.x, m.y - k.y)).toBeGreaterThan(k.r - 0.02);
      }
      return u.wish(w, 1 / 60);
    });
  });
  it('do what their descriptions say', () => {
    expect(fight('grub', 10, stand).w.count.shots).toBeGreaterThan(3);
    expect(fight('grub', 10, (w) => at(w, false)).rules).toContain('Too close!');
    expect(fight('dapple', 20, stand).w.count.strikes).toBe(0);
    expect(fight('dapple', 20, (w) => at(w, true)).w.count.strikes).toBeGreaterThan(0);
    expect(fight('snooze', 10, stand).rules).toEqual(new Set(['Sleep']));
    expect(fight('snooze', 10, (w) => at(w, true)).rules).toContain('Rage');
    expect(fight('stump', 15, stand).w.count.shots % 3).toBe(0);
    expect(fight('fizz', 10, stand).w.count.bursts).toBeGreaterThan(0);
    expect(fight('blush', 30, stand).w.count.heroHurt).toBe(0);
  });
  it('Stoneface holds still while watched and comes when you look away', () => {
    const watch = (away: number) => (w: World) => { const m = w.mobs[0]; w.hero.facing = Math.atan2(m.y - w.hero.y, m.x - w.hero.x) + away; return stand(); };
    expect(fight('stoneface', 6, watch(0)).nearest).toBeGreaterThan(5);
    expect(fight('stoneface', 6, watch(Math.PI)).nearest).toBeLessThan(1.5);
  });
  it('Peek hides where the hero cannot see it', () => {
    const { w } = fight('peek', 8, stand), m = w.mobs[0];
    expect(clear(m.x, m.y, w.hero.x, w.hero.y)).toBe(false);
  });
  it('one of the Chums runs once the other is gone', () => {
    const w = new World(PRESETS.find((p) => p.id === 'chums')!.build('en'));
    for (let i = 0; i < 60; i++) w.step(1 / 60, stand());
    expect(w.mobs[0].brain.rule).toBeGreaterThan(0);
    w.hurtMob(w.mobs[1], 999); w.mobs[1].gone = 99;
    w.hero.x = w.mobs[0].x - 3; w.hero.y = w.mobs[0].y;
    w.step(1 / 60, stand());
    expect(w.monster.rules[w.mobs[0].brain.rule].name).toBe('Alone! Run!');
  });
});

it('a new size counts in a fight that is already going on', () => {
  const small = PRESETS[0].build('en'), big = parseMonster({ ...small, look: { ...small.look, size: 2 } });
  const world = new World(small);
  world.retune(big);
  expect(world.mobs[0].r).toBeCloseTo(new World(big).mobs[0].r);
  expect(world.mobs[0].r).toBeGreaterThan(new World(small).mobs[0].r);
});
