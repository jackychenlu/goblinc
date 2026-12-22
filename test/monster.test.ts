import { describe, expect, it } from 'vitest';
import { LEAVES } from '../src/leaves';
import { MonsterError, lint, parseMonster, readMonster } from '../src/monster';
import { randomMonster } from './fuzz';

const ok = () => ({ name: 'A', rules: [{ name: 'Go', when: [{ check: 'player_within', range: 3 }], do: [{ act: 'chase', speed: 2 }] }] }) as Record<string, any>;
const problem = (change: (m: Record<string, any>) => void) => {
  const m = ok();
  change(m);
  try { parseMonster(m); } catch (e) { return (e as MonsterError).message; }
  return 'accepted';
};

describe('the format', () => {
  it('fills in what is left out and survives a round trip', () => {
    const m = parseMonster(ok());
    expect(m).toMatchObject({ goblinc: 1, health: 60, count: 1, look: { shape: 'blob', eyes: 2 } });
    expect(m.rules[0].do[0]).toEqual({ act: 'chase', speed: 2, reach: LEAVES.chase.params.reach.def });
    expect(parseMonster(JSON.parse(JSON.stringify(m)))).toEqual(m);
    for (let i = 1; i < 200; i++) { const r = randomMonster(i); expect(readMonster(JSON.stringify(r))).toEqual(r); }
  });

  it.each<[string, (m: Record<string, any>) => void, RegExp]>([
    ['an unknown action', (m) => { m.rules[0].do[0].act = 'eval'; }, /"eval" is not one of/],
    ['a name from the prototype', (m) => { m.rules[0].do[0].act = 'constructor'; }, /is not one of/],
    ['an action used as a condition', (m) => { m.rules[0].when[0] = { check: 'chase' }; }, /is not one of/],
    ['an unknown field', (m) => { m.script = 'alert(1)'; }, /does not know "script"/],
    ['an unknown parameter', (m) => { m.rules[0].do[0].code = 1; }, /does not know "code"/],
    ['__proto__', (m) => { Object.defineProperty(m, '__proto__', { value: { x: 1 }, enumerable: true }); }, /does not know "__proto__"/],
    ['a number as text', (m) => { m.rules[0].do[0].speed = '2'; }, /speed: should be a number/],
    ['not a number', (m) => { m.rules[0].do[0].speed = NaN; }, /should be a number/],
    ['a number out of range', (m) => { m.rules[0].do[0].speed = 1e9; }, /from 0\.1 to 15/],
    ['no rules', (m) => { m.rules = []; }, /at least 1/],
    ['too many rules', (m) => { m.rules = Array(13).fill(m.rules[0]); }, /at most 12/],
    ['no actions', (m) => { m.rules[0].do = []; }, /at least 1/],
    ['a color that is CSS', (m) => { m.look = { color: 'red;}' }; }, /look\.color/],
    ['a long name', (m) => { m.name = 'x'.repeat(41); }, /at most 40/],
    ['a list as a monster', (m) => { m.rules = {}; }, /should be a list/],
  ])('refuses %s', (_, change, message) => expect(problem(change)).toMatch(message));

  it('turns line breaks and invisible characters in text into spaces', () => {
    const m = ok();
    m.name = 'A\nB\u2028C\u202eD\u0000E';
    expect(parseMonster(m).name).toBe('A B C D E');
  });

  it('finds the JSON inside a chatty answer', () => {
    expect(readMonster(`Sure!\n\`\`\`json\n${JSON.stringify(ok())}\n\`\`\`\nEnjoy.`).name).toBe('A');
    expect(() => readMonster('no json here')).toThrow(/no \{/);
    expect(() => readMonster('{ "name": }')).toThrow(/not valid JSON/);
    expect(() => readMonster('{' + ' '.repeat(100_001))).toThrow(/too long/);
  });

  it('points out rules and steps that never run', () => {
    const m = parseMonster({ rules: [{ do: [{ act: 'hide' }] }, { do: [{ act: 'wander' }, { act: 'pause' }] }, { do: [{ act: 'pause' }] }] });
    expect(lint(m)).toEqual([{ rule: 1, kind: 'after-endless', by: 0 }, { rule: 2, kind: 'never', by: 1 }]);
  });
});
