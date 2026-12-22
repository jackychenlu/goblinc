/**
 * The Goblinc source format: a monster is a list of rules, most important first.
 * The first rule whose `when` holds gets to act, and that is checked again on every tick.
 *
 * `parseMonster` is the only door in. Whatever a person, a file or a language model wrote
 * becomes plain numbers and short strings from a fixed list, or an error. Nothing is run as code.
 */
import { leaf, names, type LeafName } from './leaves';

export const SHAPES = ['blob', 'egg', 'spike', 'brick', 'wisp', 'drop'] as const;
export interface Check { check: LeafName; not?: boolean; [param: string]: string | number | boolean | undefined }
export interface Act { act: LeafName; say?: string; [param: string]: string | number | undefined }
export interface Rule {
  name: string;
  when: Check[];
  do: Act[];
  /** The rule may start at most once in this many seconds. */
  every?: number;
  /** Once started, finish even if `when` stops being true. A higher rule can still interrupt. */
  commit?: boolean;
}
export interface Look { shape: (typeof SHAPES)[number]; color: string; size: number; eyes: number; horns: number }
export interface Monster { goblinc: 1; name: string; about: string; look: Look; health: number; count: number; rules: Rule[] }

export const LIMITS = { rules: 12, when: 5, do: 6, name: 40, about: 200, say: 24 };

export class MonsterError extends Error {
  constructor(public problems: string[]) { super(problems.join('\n')); }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export function parseMonster(input: unknown): Monster {
  const problems: string[] = [];
  const bad = (path: string, why: string) => { if (problems.length < 12) problems.push(`${path}: ${why}`); };

  const object = (v: unknown, path: string, allowed: string[]): Record<string, unknown> => {
    if (!isObject(v)) { bad(path, 'should be an object'); return {}; }
    for (const k of Object.keys(v)) if (!allowed.includes(k)) bad(path, `does not know "${k.slice(0, 40)}"`);
    return v;
  };
  const number = (o: Record<string, unknown>, k: string, path: string, min: number, max: number, def: number): number => {
    if (!has(o, k)) return def;
    const v = o[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) { bad(`${path}.${k}`, 'should be a number'); return def; }
    if (v < min || v > max) { bad(`${path}.${k}`, `should be from ${min} to ${max}, not ${v}`); return def; }
    return Math.round(v * 1000) / 1000;
  };
  const text = (o: Record<string, unknown>, k: string, path: string, max: number, def: string): string => {
    if (!has(o, k)) return def;
    const v = o[k];
    if (typeof v !== 'string') { bad(`${path}.${k}`, 'should be text'); return def; }
    // Control characters and direction marks could make an exported file read differently from what it does.
    const clean = v.replace(/[\p{C}\u2028\u2029]/gu, ' ').replace(/\s+/g, ' ').trim();
    if ([...clean].length > max) { bad(`${path}.${k}`, `should be at most ${max} characters`); return def; }
    return clean || def;
  };
  const flag = (o: Record<string, unknown>, k: string, path: string): boolean => {
    if (!has(o, k)) return false;
    if (typeof o[k] !== 'boolean') bad(`${path}.${k}`, 'should be true or false');
    return o[k] === true;
  };
  const list = (o: Record<string, unknown>, k: string, path: string, min: number, max: number): unknown[] => {
    const v = has(o, k) ? o[k] : [];
    if (!Array.isArray(v)) { bad(`${path}.${k}`, 'should be a list'); return []; }
    if (v.length < min) bad(`${path}.${k}`, `needs at least ${min}`);
    if (v.length > max) bad(`${path}.${k}`, `should have at most ${max}`);
    return v.slice(0, max);
  };
  const step = <K extends 'check' | 'act'>(v: unknown, kind: K, path: string): Record<string, unknown> | null => {
    if (!isObject(v)) { bad(path, 'should be an object'); return null; }
    const name = has(v, kind) ? v[kind] : undefined;
    if (typeof name !== 'string' || !(names(kind) as string[]).includes(name)) {
      bad(path, `"${String(name).slice(0, 40)}" is not one of ${names(kind).join(', ')}`);
      return null;
    }
    const def = leaf(name);
    object(v, path, [kind, ...Object.keys(def.params), ...(kind === 'check' ? ['not'] : []), ...(def.text ? ['say'] : [])]);
    const out: Record<string, unknown> = { [kind]: name };
    if (kind === 'check' && flag(v, 'not', path)) out.not = true;
    for (const [k, r] of Object.entries(def.params)) out[k] = number(v, k, path, r.min, r.max, r.def);
    if (def.text) { const say = text(v, 'say', path, LIMITS.say, ''); if (say) out.say = say; }
    return out;
  };

  const o = object(input, 'monster', ['goblinc', 'name', 'about', 'look', 'health', 'count', 'rules']);
  if (has(o, 'goblinc') && o.goblinc !== 1) bad('monster.goblinc', 'should be 1, the only version there is');
  const l = has(o, 'look') ? object(o.look, 'look', ['shape', 'color', 'size', 'eyes', 'horns']) : {};
  let shape = 'blob', color = '#8fb84a';
  if (has(l, 'shape')) (SHAPES as readonly unknown[]).includes(l.shape) ? (shape = l.shape as string) : bad('look.shape', `should be one of ${SHAPES.join(', ')}`);
  if (has(l, 'color')) typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color) ? (color = l.color.toLowerCase()) : bad('look.color', 'should look like #8fb84a');

  const monster: Monster = {
    goblinc: 1,
    name: text(o, 'name', 'monster', LIMITS.name, 'Nameless'),
    about: text(o, 'about', 'monster', LIMITS.about, ''),
    look: { shape: shape as Look['shape'], color, size: number(l, 'size', 'look', 0.5, 2, 1), eyes: Math.round(number(l, 'eyes', 'look', 1, 5, 2)), horns: Math.round(number(l, 'horns', 'look', 0, 3, 0)) },
    health: number(o, 'health', 'monster', 1, 1000, 60),
    count: Math.round(number(o, 'count', 'monster', 1, 4, 1)),
    rules: [],
  };
  list(o, 'rules', 'monster', 1, LIMITS.rules).forEach((r, i) => {
    const path = `rule ${i + 1}`;
    const ro = object(r, path, ['name', 'when', 'do', 'every', 'commit']);
    const rule: Rule = {
      name: text(ro, 'name', path, LIMITS.name, `Rule ${i + 1}`),
      when: list(ro, 'when', path, 0, LIMITS.when).map((s, k) => step(s, 'check', `${path}, when ${k + 1}`)).filter(Boolean) as unknown as Check[],
      do: list(ro, 'do', path, 1, LIMITS.do).map((s, k) => step(s, 'act', `${path}, do ${k + 1}`)).filter(Boolean) as unknown as Act[],
    };
    const every = number(ro, 'every', path, 0, 120, 0);
    if (every) rule.every = every;
    if (flag(ro, 'commit', path)) rule.commit = true;
    monster.rules.push(rule);
  });
  if (problems.length) throw new MonsterError(problems);
  return monster;
}

/** Reads a monster out of text, which may have words or a code fence around the JSON. */
export function readMonster(text: string): Monster {
  if (text.length > 100_000) throw new MonsterError(['monster: is too long']);
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  if (from < 0 || to < from) throw new MonsterError(['monster: there is no { … } in this text']);
  let raw: unknown;
  try { raw = JSON.parse(text.slice(from, to + 1)); } catch (e) { throw new MonsterError([`monster: is not valid JSON (${(e as Error).message.slice(0, 120)})`]); }
  return parseMonster(raw);
}

export type Warning = { rule: number; kind: 'never' | 'after-endless'; by: number };
/** Rules that can never get a turn, and steps that can never be reached. */
export function lint(m: Monster): Warning[] {
  const out: Warning[] = [];
  let wall = -1;
  m.rules.forEach((r, i) => {
    if (wall >= 0) out.push({ rule: i, kind: 'never', by: wall });
    const stop = r.do.findIndex((a) => leaf(a.act).endless);
    if (stop >= 0 && stop < r.do.length - 1) out.push({ rule: i, kind: 'after-endless', by: stop });
    if (wall < 0 && !r.when.length && !r.every && !r.do.some((a) => leaf(a.act).canFail)) wall = i;
  });
  return out;
}
