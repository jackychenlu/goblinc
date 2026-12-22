import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { play, cases } from '../conformance/cases';
import { TARGETS, XML_NODES, exportMonster, fileName, ident } from '../src/export';
import { LEAVES } from '../src/leaves';
import { parseMonster, readMonster, type Monster } from '../src/monster';
import { PRESETS } from '../src/presets';
import { compile, type Tree } from '../src/tree';
import { randomMonster } from './fuzz';

const all: Monster[] = [...PRESETS.flatMap((p) => [p.build('en'), p.build('zh')]), ...Array.from({ length: 60 }, (_, i) => randomMonster(i + 1))];
const { window } = new JSDOM('');

/** Reads the XML back with a real XML parser and rebuilds the tree from nothing else. */
function readXml(text: string): { tree: Tree; model: Map<string, string[]>; kinds: Map<string, string> } {
  const doc = new window.DOMParser().parseFromString(text, 'application/xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  const root = doc.documentElement;
  expect([root.tagName, root.getAttribute('BTCPP_format')]).toEqual(['root', '4']);
  const bt = root.querySelector('BehaviorTree')!;
  expect(bt.getAttribute('ID')).toBe(root.getAttribute('main_tree_to_execute'));
  expect(bt.children).toHaveLength(1);
  const back = Object.fromEntries(Object.entries(XML_NODES).map(([k, v]) => [v, k]));
  const snake = (s: string) => s.replace(/(?!^)[A-Z]/g, (c) => `_${c}`).toLowerCase();
  const kinds = new Map<string, string>();
  const read = (e: Element): Tree => {
    const name = e.getAttribute('name') ?? undefined;
    if (back[e.tagName]) return { type: back[e.tagName], params: {}, kids: [...e.children].map(read), ...(name ? { name } : {}) };
    expect(['Action', 'Condition']).toContain(e.tagName);
    const id = e.getAttribute('ID')!;
    kinds.set(id, e.tagName);
    return { type: snake(id), params: Object.fromEntries([...e.attributes].filter((a) => a.name !== 'ID').map((a) => [a.name, a.name === 'say' ? a.value : Number(a.value)])), kids: [] };
  };
  const model = new Map([...root.querySelector('TreeNodesModel')!.children].map((n) => [n.getAttribute('ID')!, [...n.children].map((p) => p.getAttribute('name')!)]));
  return { tree: read(bt.children[0]), model, kinds };
}
/** The XML leaves braces out of text on purpose. */
const noBraces = (t: Tree): Tree => JSON.parse(JSON.stringify(t).replace(/(?<="say":"[^"]*)[{}]/g, ''));

describe('exports', () => {
  it('JSON reads back as the same monster', () => {
    for (const m of all) expect(readMonster(exportMonster(m, 'json'))).toEqual(m);
  });
  it('XML reads back as the same tree, with every leaf declared', () => {
    for (const m of all) {
      const { tree, model, kinds } = readXml(exportMonster(m, 'xml'));
      expect(tree).toEqual(noBraces(compile(m)));
      expect([...model.keys()].sort()).toEqual([...kinds.keys()].sort());
      const visit = (t: Tree) => { if (!t.kids.length) expect(model.get([...kinds.keys()].find((k) => k.replace(/(?!^)[A-Z]/g, (c) => `_${c}`).toLowerCase() === t.type)!)).toEqual(Object.keys(t.params)); t.kids.forEach(visit); };
      visit(tree);
    }
  });
  it('a tree read back from XML plays the same fight', () => {
    for (const c of cases().slice(0, 20)) expect(play(c, readXml(exportMonster(c.monster, 'xml')).tree)).toEqual(play(c));
  });
  it('names become safe identifiers that clash with nothing', () => {
    expect(ident('Old Mossback')).toBe('OldMossback');
    expect(ident('3 blind mice!')).toBe('BlindMice');
    expect(ident('抖抖')).toBe('Monster');
    for (const n of [...Object.keys(LEAVES), 'Tree', 'Brain', 'goblinc', 'Health']) expect(ident(n)).toMatch(/Monster$/);
    expect(fileName(PRESETS[3].build('en'), 'godot')).toBe('old_mossback.gd');
    expect(fileName(parseMonster({ name: '../../x', rules: [{ do: [{ act: 'pause' }] }] }), 'godot')).toBe('x.gd');
  });
  it('text cannot break out of its string or comment', () => {
    const nasty = parseMonster({ name: 'a"\n"""); evil() # */ --> ]]>', about: 'x\nevil()\r// \u2028evil()', rules: [{ name: 'r"\n# x', do: [{ act: 'pause', say: '"); evil(); //' }] }, { name: 'two\nevil()', do: [{ act: 'pause' }] }] });
    for (const t of TARGETS) {
      const out = exportMonster(nasty, t);
      for (const l of out.split('\n')) expect(l, t).not.toMatch(/^\s*evil/);
    }
    expect(exportMonster(nasty, 'godot')).toContain(String.raw`"say": "\"); evil(); //"`);
    expect(readXml(exportMonster(nasty, 'xml')).tree).toEqual(compile(nasty));
  });
});
