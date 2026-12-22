import { describe, expect, it } from 'vitest';
import type { Lang } from '../src/leaves';
import { lint } from '../src/monster';
import { understand } from '../src/phrases';
import { IDEAS } from '../src/words';

const rules = (s: string, lang: Lang = /[\u4e00-\u9fff]/.test(s) ? 'zh' : 'en') => understand(s, lang)!.monster.rules.map((r) => r.name);

describe('sentences without a model', () => {
  it.each([
    ['A shy goblin that throws stones and runs away when hurt', ['Hurt! Run!', 'Too close!', 'Shoot', 'Wander']],
    ['A statue that only moves when you look away', ['Freeze', 'Hit', 'Come closer', 'Wander']],
    ['a red bomb that chases you and explodes', ['Pop', 'Come closer', 'Wander']],
    ['a peaceful deer', ['Leave me alone', 'Wander']],
    ['膽小的哥布林，會丟石頭，受傷就逃跑', ['受傷了，快逃', '太近了', '發射', '閒晃']],
    ['你不看牠的時候才會靠近的雕像', ['不動', '打', '靠近', '閒晃']],
    ['睡著的熊，被打才還手，會一直追你', ['打', '靠近', '回去睡', '睡覺']],
  ])('%s', (s, want) => expect(rules(s)).toEqual(want));

  it('believes "never" and 不', () => {
    expect(rules('a guard that charges and never runs away')).not.toContain('Too close!');
    expect(rules('會衝撞的守衛，絕不逃跑')).not.toContain('太近了');
    const deer = understand('不會攻擊的小鹿', 'zh')!.monster;
    expect(JSON.stringify(deer)).not.toMatch(/"(strike|shoot|dash|burst)"/);
  });
  it('says what it used and what it skipped', () => {
    const r = understand('A blue wolf that charges and recites poetry', 'en')!;
    expect(r.understood.map((u) => u.words)).toEqual(['charges', 'blue']);
    expect(r.ignored).toEqual(['wolf', 'recites', 'poetry']);
    expect(r.monster.look.color).toBe('#4a86c9');
  });
  it('admits when it knows none of the words', () => {
    expect(understand('sings opera about taxes', 'en')).toBeNull();
    expect(understand('喜歡唱歌的蘑菇', 'zh')).toBeNull();
    expect(understand('', 'en')).toBeNull();
  });
  it('makes a working monster out of every example on the page', () => {
    for (const lang of ['en', 'zh'] as const) for (const s of IDEAS[lang]) {
      const r = understand(s, lang)!;
      expect(r.understood.length, s).toBeGreaterThan(1);
      expect(lint(r.monster), s).toEqual([]);
    }
  });
  it('survives any mix of words', () => {
    const words = 'shy never hides when hurt charges sleeps pack 逃 不 躲起來 受傷 丟石頭 成群 " \\ < & \u0000 three red statue you look away'.split(' ');
    let n = 5;
    for (let i = 0; i < 500; i++) {
      const s = Array.from({ length: 6 }, () => words[(n = (n * 48271) % 2147483647) % words.length]).join(i % 2 ? ' ' : '');
      const r = understand(s, i % 3 ? 'en' : 'zh');
      if (r) expect(lint(r.monster).filter((w) => w.kind === 'after-endless'), s).toEqual([]);
    }
  });
});
