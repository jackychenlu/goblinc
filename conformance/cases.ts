/** What each language has to play, and what the TypeScript brain answers. */
import { Brain, type Senses } from '../src/brain';
import type { Monster } from '../src/monster';
import { PRESETS } from '../src/presets';
import { compile, type Tree } from '../src/tree';
import { Understudy, World } from '../src/world';
import { randomMonster, randomSenses } from '../test/fuzz';

export const DT = 0.05, SEED = 42;
export interface Case { id: string; monster: Monster; senses: Senses[] }

const tidy = (s: Senses): Senses => JSON.parse(JSON.stringify(s, (_, v) => (typeof v === 'number' ? Number(v.toFixed(6)) : v)));

/** 25 seconds of a real fight for every preset, then random monsters with random senses. */
export function cases(): Case[] {
  const real = PRESETS.map((p, i): Case => {
    const monster = p.build(i % 2 ? 'zh' : 'en'), w = new World(monster), u = new Understudy(11 + i), senses: Senses[] = [];
    for (let k = 0; k < 500; k++) {
      senses.push(tidy(w.senses(w.mobs[0])));
      w.step(DT, u.wish(w, DT));
    }
    return { id: `C${i}`, monster, senses };
  });
  const wild = Array.from({ length: 24 }, (_, i): Case => ({ id: `F${i}`, monster: randomMonster(1000 + i * 77), senses: randomSenses(500 + i, 400).map(tidy) }));
  return [...real, ...wild];
}

/** One line for each tick. The same text comes out of Probe.cs and probe.gd. */
export function play(c: Case, tree: Tree = compile(c.monster)): string[] {
  const b = new Brain(tree, SEED);
  return c.senses.map((s) => {
    b.tick(s, DT);
    const n = (v: number) => v.toFixed(5);
    return [c.id, b.rule, b.doing || '-', n(b.vx), n(b.vy), n(b.facing), n(b.heal), ...b.events.map((e) => {
      if (e.type === 'say') return `say:${e.text.replace(/ /g, '_')}`;
      if (e.type === 'shoot') return `shoot:${n(e.damage)}:${n(e.speed)}:${n(e.dx)}:${n(e.dy)}`;
      return `${e.type}:${n(e.damage)}:${n(e.reach)}`;
    })].join(' ');
  });
}

/** Senses as plain text that both probes can read. */
export const line = (s: Senses) => [s.x, s.y, s.homeX, s.homeY, s.playerX, s.playerY, s.playerFacing, s.canSee ? 1 : 0, s.health, s.hit ? 1 : 0, s.allies.length, ...s.allies.flat(), s.cover.length, ...s.cover.flat()].join(' ');
