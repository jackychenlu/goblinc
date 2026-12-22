/** Compiles a monster's rules into a behavior tree. Every export and every runtime starts from this. */
import { leaf } from './leaves';
import type { Monster } from './monster';

export interface Tree {
  /**
   * selector  tries its children from the top on every tick and stops at the first that does not fail
   * reactive  checks its children from the top on every tick, and all of them must hold
   * sequence  does its children in order and remembers where it is
   * not       turns a condition around
   * every     a gate that opens at most once in `seconds`
   * anything else is a condition or an action from leaves.ts
   */
  type: string;
  name?: string;
  params: Record<string, number | string>;
  kids: Tree[];
}

const node = (type: string, params: Tree['params'] = {}, kids: Tree[] = [], name?: string): Tree => ({ type, params, kids, ...(name ? { name } : {}) });

export function compile(m: Monster): Tree {
  return node('selector', {}, m.rules.map((r) => {
    const checks = r.when.map((c) => {
      const n = node(c.check, pick(c, c.check));
      return c.not ? node('not', {}, [n]) : n;
    });
    const gate = r.every ? [node('every', { seconds: r.every })] : [];
    const acts = r.do.map((a) => node(a.act, pick(a, a.act)));
    if (r.commit || !checks.length) return node('sequence', {}, [...checks, ...gate, ...acts], r.name);
    return node('reactive', {}, [...checks, node('sequence', {}, [...gate, ...acts])], r.name);
  }), m.name);
}

function pick(step: Record<string, unknown>, name: string): Tree['params'] {
  const out: Tree['params'] = {};
  for (const k of Object.keys(leaf(name).params)) out[k] = step[k] as number;
  if (leaf(name).text) out.say = (step.say as string) ?? '';
  return out;
}
