/**
 * Do exported monsters act the same in C# and GDScript as in the sandbox?
 * A language whose tools are not installed is skipped, and the skip shows in the output.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { exportMonster, ident } from '../src/export';
import { LEAVES } from '../src/leaves';
import { cases, line, play } from './cases';

const root = join(import.meta.dirname, '..');
const has = (cmd: string, arg: string) => !spawnSync(cmd, [arg], { stdio: 'ignore' }).error;
/** Monsters get their case number as a name here, because several would share one otherwise. */
const all = cases().map((c) => ({ ...c, monster: { ...c.monster, name: `${c.id} ${c.monster.name}` } }));
const expected = all.flatMap((c) => play(c));

function compare(output: string) {
  const got = output.split(/\r?\n/).filter((l) => /^[CF]\d+ /.test(l));
  expect(got.length).toBe(expected.length);
  got.forEach((g, i) => {
    const a = g.split(/[ :]/), b = expected[i].split(/[ :]/);
    const same = a.length === b.length && a.every((v, k) => v === b[k] || Math.abs(Number(v) - Number(b[k])) < 1e-4);
    if (!same) expect.fail(`line ${i}\n  got      ${g}\n  expected ${expected[i]}`);
  });
}

it('the cases reach every condition, action and event', () => {
  const used = new Set(JSON.stringify(all.map((c) => c.monster)).match(/"(check|act)":"\w+"/g)!.map((s) => s.split('"')[3]));
  expect([...used].sort()).toEqual(Object.keys(LEAVES).sort());
  const text = expected.join('\n');
  for (const [name, def] of Object.entries(LEAVES)) if (def.kind === 'act') expect(text, name).toContain(` ${name} `);
  for (const e of ['strike', 'shoot', 'burst', 'say']) expect(text, e).toContain(` ${e}:`);
});

describe('C#', () => {
  it.skipIf(!has('dotnet', '--version'))('exports compile as C# 9 and act like the sandbox', () => {
    const dir = mkdtempSync(join(tmpdir(), 'goblinc-cs-'));
    for (const f of ['Probe.cs', 'Probe.csproj']) copyFileSync(join(root, 'conformance/csharp', f), join(dir, f));
    copyFileSync(join(root, 'runtimes/csharp/Goblinc.cs'), join(dir, 'Goblinc.cs'));
    for (const c of all) writeFileSync(join(dir, `${c.id}.cs`), exportMonster(c.monster, 'csharp'));
    writeFileSync(join(dir, 'cases.txt'), all.map((c) => [`case ${c.id} ${ident(c.monster.name)}`, ...c.senses.map(line)].join('\n')).join('\n'));
    compare(execFileSync('dotnet', ['run', '--project', dir, '--', join(dir, 'cases.txt')], {
      encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' },
    }));
  }, 180_000);
});

describe('GDScript', () => {
  const godot = process.env.GODOT ?? 'godot3-server';
  it.skipIf(!has(godot, '--version'))('exports run headless and act like the sandbox', () => {
    const dir = mkdtempSync(join(tmpdir(), 'goblinc-gd-'));
    for (const f of ['probe.gd', 'project.godot']) copyFileSync(join(root, 'conformance/gdscript', f), join(dir, f));
    copyFileSync(join(root, 'runtimes/godot/goblinc.gd'), join(dir, 'goblinc.gd'));
    for (const c of all) writeFileSync(join(dir, `${c.id}.gd`), exportMonster(c.monster, 'godot'));
    writeFileSync(join(dir, 'cases.gd'), `const CASES = [\n${all.map((c) => `["${c.id}", "${c.id}.gd", [\n${c.senses.map((s) => `"${line(s)}",`).join('\n')}\n]],`).join('\n')}\n]\n`);
    const run = spawnSync(godot, ['--path', dir, '-s', 'res://probe.gd', ...(process.env.GODOT ? ['--headless'] : [])], { encoding: 'utf8', timeout: 150_000, maxBuffer: 1e8 });
    expect(run.stdout + run.stderr).not.toMatch(/SCRIPT ERROR|Parse Error/);
    compare(run.stdout);
  }, 180_000);

  it.skipIf(!has('gdparse', '--version'))('the runtime, the example and the exports parse as Godot 4 GDScript', () => {
    const dir = mkdtempSync(join(tmpdir(), 'goblinc-gd4-'));
    const files = all.map((c) => { const f = join(dir, `${c.id}.gd`); writeFileSync(f, exportMonster(c.monster, 'godot')); return f; });
    execFileSync('gdparse', [join(root, 'runtimes/godot/goblinc.gd'), join(root, 'runtimes/godot/example_enemy.gd'), ...files]);
  }, 60_000);
});
