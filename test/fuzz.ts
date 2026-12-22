/** Random but repeatable monsters and senses, for the tests. */
import type { Senses } from '../src/brain';
import { LEAVES, names, type LeafName } from '../src/leaves';
import { parseMonster, type Monster } from '../src/monster';

export function dice(seed: number) {
  let s = seed;
  const next = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  return { next, int: (n: number) => Math.floor(next() * n), pick: <T,>(a: readonly T[]): T => a[Math.floor(next() * a.length)], range: (a: number, b: number) => a + next() * (b - a) };
}

export function randomMonster(seed: number): Monster {
  const d = dice(seed);
  const step = (kind: 'check' | 'act') => {
    const name = d.pick(names(kind)) as LeafName, def = LEAVES[name];
    const out: Record<string, unknown> = { [kind]: name };
    // Stay near the default, or the numbers would be too wild for anything to happen.
    for (const [k, r] of Object.entries(def.params)) out[k] = Math.round(Math.min(r.max, Math.max(r.min, r.def * d.range(0.4, 1.8))) * 1000) / 1000;
    if (kind === 'check' && d.next() < 0.3) out.not = true;
    if (name === 'pause' && d.next() < 0.7) out.say = d.pick(['"Hey" \\ you', "it's {me}", '哇！<b>', '#%s']);
    return out;
  };
  return parseMonster({
    name: `Fuzz ${seed}`,
    rules: Array.from({ length: 2 + d.int(5) }, () => ({
      when: Array.from({ length: d.int(3) }, () => step('check')),
      do: Array.from({ length: 1 + d.int(3) }, () => step('act')),
      ...(d.next() < 0.4 ? { every: Math.round(d.range(0.5, 4) * 100) / 100 } : {}),
      ...(d.next() < 0.4 ? { commit: true } : {}),
    })),
  });
}

/** Nonsense senses that jump around, to reach the corners a real fight would not. */
export function randomSenses(seed: number, ticks: number): Senses[] {
  const d = dice(seed);
  const s: Senses = { x: 5, y: 5, homeX: 6, homeY: 5, playerX: 8, playerY: 5, playerFacing: 0, canSee: true, health: 100, hit: false, allies: [], cover: [] };
  return Array.from({ length: ticks }, () => {
    s.x += d.range(-0.2, 0.2); s.y += d.range(-0.2, 0.2);
    s.playerX += d.range(-0.4, 0.4); s.playerY += d.range(-0.4, 0.4);
    s.playerFacing = d.range(-3.1, 3.1);
    if (d.next() < 0.03) { s.playerX = d.range(0, 12); s.playerY = d.range(0, 10); }
    if (d.next() < 0.01) { s.playerX = s.x; s.playerY = s.y; }
    if (d.next() < 0.05) s.canSee = !s.canSee;
    if (d.next() < 0.03) s.health = d.range(1, 100);
    if (d.next() < 0.03) s.cover = Array.from({ length: d.int(4) }, () => [d.range(0, 12), d.range(0, 10)]);
    if (d.next() < 0.03) s.allies = Array.from({ length: d.int(3) }, () => [d.range(0, 12), d.range(0, 10)]);
    return { ...s, hit: d.next() < 0.03 };
  });
}
