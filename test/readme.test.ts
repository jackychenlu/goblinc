import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { LEAVES } from '../src/leaves';
import { readMonster } from '../src/monster';
import { PRESETS } from '../src/presets';

it.each(['README.md', 'README.zh-TW.md'])('%s shows a monster that loads, and the right counts', (file) => {
  const text = readFileSync(join(import.meta.dirname, '..', file), 'utf8');
  expect(readMonster(/```json\n([\s\S]*?)```/.exec(text)![1]).rules).toHaveLength(3);
  const checks = Object.values(LEAVES).filter((l) => l.kind === 'check').length, acts = Object.keys(LEAVES).length - checks;
  expect([checks, acts, PRESETS.length]).toEqual([8, 14, 20]);
});
