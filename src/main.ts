import exampleGd from '../runtimes/godot/example_enemy.gd?raw';
import runtimeCs from '../runtimes/csharp/Goblinc.cs?raw';
import runtimeGd from '../runtimes/godot/goblinc.gd?raw';
import { drawMonster, drawWorld } from './draw';
import { TARGETS, exportMonster, fileName, type Target } from './export';
import { leaf, names, type Lang, type LeafName } from './leaves';
import { LIMITS, MonsterError, SHAPES, lint, parseMonster, readMonster, type Monster } from './monster';
import { understand } from './phrases';
import { PRESETS } from './presets';
import { prompt } from './prompt';
import { IDEAS, SHAPE_NAMES, TARGET_NAMES, TARGET_NOTES, WORDS } from './words';
import { H, Understudy, W, World, type Wish } from './world';

const EMBED = import.meta.env.MODE === 'embed';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

// ---- what the page remembers. The API key is not part of it. ----
interface Saved { lang: Lang; preset: string | null; monster: Monster }
let lang: Lang = navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
let preset: string | null = PRESETS[0].id;
let monster: Monster = PRESETS[0].build(lang);
try {
  const s = JSON.parse(localStorage.getItem('goblinc') ?? 'null') as Saved | null;
  if (s) { monster = parseMonster(s.monster); lang = s.lang === 'zh' ? 'zh' : 'en'; preset = PRESETS.some((p) => p.id === s.preset) ? s.preset : null; }
} catch { /* nothing saved, or no storage here */ }
const save = () => { try { localStorage.setItem('goblinc', JSON.stringify({ lang, preset, monster } satisfies Saved)); } catch { /* fine without */ } };

let world = new World(monster);
let understudy = new Understudy();
const past: { monster: Monster; preset: string | null }[] = [];
const w = () => WORDS[lang];
const fill = (s: string, by: string) => s.replace('{by}', () => by);

function show(next: Monster, from: string | null, keep = false): void {
  past.push({ monster, preset });
  if (past.length > 50) past.shift();
  put(next, from, keep);
}
function put(next: Monster, from: string | null, keep: boolean): void {
  const same = keep && next.count === monster.count;
  monster = next; preset = from;
  if (same) world.retune(next); else { world = new World(next); understudy = new Understudy(); }
  $('oops').textContent = '';
  save(); drawCard(); drawExport(); drawPresets();
}

// ---- rules ----
let marks: { li: HTMLElement; steps: HTMLElement[] }[] = [];

/** Tries an edit on a copy. A value out of range is explained and not used. */
function edit(change: (m: Monster) => void): void {
  const copy = structuredClone(monster);
  change(copy);
  try { show(parseMonster(copy), null, true); } catch (e) { drawCard(); $('oops').textContent = `${w().broken}\n${(e as Error).message}`; }
}

function sentenceFor(step: Record<string, unknown>, name: string, label: string, set: (k: string, v: number) => void, id: string): Node[] {
  return label.split(/(\{\w+\})/).filter(Boolean).map((part) => {
    const k = /^\{(\w+)\}$/.exec(part)?.[1];
    if (!k) return document.createTextNode(part);
    const input = make('input');
    const r = name === 'every' ? { min: 0, max: 120 } : leaf(name).params[k];
    Object.assign(input, { type: 'number', inputMode: 'decimal', step: 'any', min: String(r.min), max: String(r.max), value: String(step[k]), id: `${id}-${k}` });
    input.setAttribute('aria-label', `${name} ${k}`);
    input.onchange = () => { if (input.value.trim() !== '' && Number.isFinite(input.valueAsNumber ?? Number(input.value))) set(k, Number(input.value)); else drawCard(); };
    return input;
  });
}

// ---- the editor: everything a rule can hold, picked from lists ----
let editing = false;
/** A small button that does one thing to the monster. */
function tool(sign: string, title: string, about: string, change: (m: Monster) => void): HTMLButtonElement {
  const b = make('button', sign, 'tool');
  b.title = title;
  b.setAttribute('aria-label', `${title}: ${about}`);
  b.onclick = () => edit(change);
  return b;
}
/** The label of a condition or action with its usual numbers filled in. */
const plain = (name: LeafName) => leaf(name).label[lang].replace(/\{(\w+)\}/g, (_, k: string) => String(leaf(name).params[k].def));
/** A list to add something from. */
function adder(kind: 'check' | 'act', first: string, about: string, add: (m: Monster, name: LeafName) => void): HTMLSelectElement {
  const s = make('select');
  s.append(new Option(first, ''), ...names(kind).map((n) => new Option(plain(n), n)));
  s.setAttribute('aria-label', `${first} ${about}`);
  s.onchange = () => { if (s.value) edit((m) => add(m, s.value as LeafName)); };
  return s;
}
function words(value: string, label: string, id: string, max: number, put: (v: string) => void): HTMLInputElement {
  const input = make('input', '', 'words');
  Object.assign(input, { type: 'text', value, id, maxLength: max });
  input.setAttribute('aria-label', label);
  input.onchange = () => put(input.value);
  return input;
}
function tick(label: string, on: boolean, id: string, put: (on: boolean) => void): HTMLLabelElement {
  const l = make('label', '', 'tick'), input = make('input');
  Object.assign(input, { type: 'checkbox', checked: on, id });
  input.onchange = () => put(input.checked);
  l.append(input, ` ${label}`);
  return l;
}

/** Name, looks, health and number of the monster. */
function drawBody(): void {
  const box = $('body');
  box.hidden = !editing;
  $('addRule').hidden = !editing || monster.rules.length >= LIMITS.rules;
  $('edit').setAttribute('aria-pressed', String(editing));
  if (!editing) { box.replaceChildren(); return; }
  const field = (label: string, input: HTMLInputElement | HTMLSelectElement) => { const l = make('label', label); l.append(input); return l; };
  const number = (label: string, id: string, min: number, max: number, step: string, value: number, put: (m: Monster, v: number) => void) => {
    const input = make('input');
    Object.assign(input, { type: 'number', id, min: String(min), max: String(max), step, value: String(value) });
    input.onchange = () => { if (input.value.trim()) edit((m) => put(m, Number(input.value))); else drawCard(); };
    return field(label, input);
  };
  const shape = make('select');
  shape.id = 'b-shape';
  shape.append(...SHAPES.map((s) => new Option(SHAPE_NAMES[lang][s], s)));
  shape.value = monster.look.shape;
  shape.onchange = () => edit((m) => { m.look.shape = shape.value as Monster['look']['shape']; });
  const color = make('input');
  Object.assign(color, { type: 'color', id: 'b-color', value: monster.look.color });
  color.onchange = () => edit((m) => { m.look.color = color.value; });
  box.replaceChildren(
    field(w().bodyName, words(monster.name, w().bodyName, 'b-name', LIMITS.name, (v) => edit((m) => { m.name = v; }))),
    field(w().shape, shape), field(w().color, color),
    number(w().size, 'b-size', 0.5, 2, '0.1', monster.look.size, (m, v) => { m.look.size = v; }),
    number(w().eyes, 'b-eyes', 1, 5, '1', monster.look.eyes, (m, v) => { m.look.eyes = v; }),
    number(w().horns, 'b-horns', 0, 3, '1', monster.look.horns, (m, v) => { m.look.horns = v; }),
    number(w().health, 'b-health', 1, 1000, '1', monster.health, (m, v) => { m.health = v; }),
    number(w().count, 'b-count', 1, 4, '1', monster.count, (m, v) => { m.count = v; }),
  );
}
$('edit').onclick = () => { editing = !editing; drawCard(); };
$('addRule').onclick = () => {
  // A last rule without conditions catches everything, so a new one goes in front of it.
  const at = monster.rules.length - (monster.rules.at(-1)!.when.length ? 0 : 1);
  edit((m) => { m.rules.splice(at, 0, { name: w().newRule, when: [{ check: 'player_within' }], do: [{ act: 'chase' }] }); });
  const name = $<HTMLInputElement>(`r${at}-name`);
  name.focus();
  name.select();
};

function drawCard(): void {
  const focus = document.activeElement?.id;
  $('name').textContent = monster.name;
  $('about').textContent = monster.about;
  $<HTMLButtonElement>('undo').disabled = !past.length;
  $('kept').textContent = '';
  drawBody();
  const warnings = lint(monster), list = $('rules');
  list.replaceChildren();
  marks = monster.rules.map((r, i) => {
    const li = make('li'), head = make('header'), steps: HTMLElement[] = [];
    if (editing) head.append(make('strong', `${i + 1}.`, 'nr'), words(r.name, w().ruleName, `r${i}-name`, LIMITS.name, (v) => edit((m) => { m.rules[i].name = v; })));
    else head.append(make('strong', `${i + 1}. ${r.name}`));
    if (i) { const b = make('button', '↑'); b.title = w().up; b.setAttribute('aria-label', `${w().up}: ${r.name}`); b.onclick = () => edit((m) => { m.rules.splice(i - 1, 0, m.rules.splice(i, 1)[0]); }); head.append(b); }
    if (monster.rules.length > 1) { const b = make('button', '×'); b.title = w().remove; b.setAttribute('aria-label', `${w().remove}: ${r.name}`); b.onclick = () => edit((m) => { m.rules.splice(i, 1); }); head.append(b); }
    li.append(head);
    if (!r.when.length) { const p = make('p'); p.append(make('span', w().always)); li.append(p); }
    r.when.forEach((c, k) => {
      const p = make('p');
      p.append(make('span', `${k ? w().and : w().when} ${c.not ? w().not : ''} `), ...sentenceFor(c, c.check, leaf(c.check).label[lang], (key, v) => edit((m) => { m.rules[i].when[k][key] = v; }), `r${i}w${k}`));
      if (editing) p.append(tool('⇄', w().flip, r.name, (m) => { m.rules[i].when[k].not = !c.not; }), tool('×', w().remove, plain(c.check), (m) => { m.rules[i].when.splice(k, 1); }));
      li.append(p);
    });
    if (editing && r.when.length < LIMITS.when) li.append(adder('check', w().addWhen, r.name, (m, check) => { m.rules[i].when.push({ check }); }));
    r.do.forEach((a, k) => {
      const p = make('p');
      p.append(make('span', `${w().then} `), ...sentenceFor(a, a.act, leaf(a.act).label[lang], (key, v) => edit((m) => { m.rules[i].do[k][key] = v; }), `r${i}d${k}`));
      if (editing) {
        if (leaf(a.act).text) p.append(' ', words(a.say ?? '', w().sayWhat, `r${i}d${k}-say`, LIMITS.say, (v) => edit((m) => { m.rules[i].do[k].say = v; })));
        if (k) p.append(tool('↑', w().earlier, plain(a.act), (m) => { m.rules[i].do.splice(k - 1, 0, m.rules[i].do.splice(k, 1)[0]); }));
        if (r.do.length > 1) p.append(tool('×', w().remove, plain(a.act), (m) => { m.rules[i].do.splice(k, 1); }));
      } else if (a.say) p.append(lang === 'zh' ? `，喊「${a.say}」` : `, saying “${a.say}”`);
      steps.push(p);
      li.append(p);
    });
    if (editing && r.do.length < LIMITS.do) li.append(adder('act', w().addDo, r.name, (m, act) => { m.rules[i].do.push({ act }); }));
    if (r.every) { const p = make('p'); p.append(...sentenceFor({ seconds: r.every }, 'every', w().every, (_, v) => edit((m) => { m.rules[i].every = v; }), `r${i}e`)); li.append(p); }
    if (editing) {
      const p = make('p');
      p.append(tick(w().limit, !!r.every, `r${i}-every`, (on) => edit((m) => { m.rules[i].every = on ? 2 : 0; })), tick(w().finish, !!r.commit, `r${i}-commit`, (on) => edit((m) => { m.rules[i].commit = on; })));
      li.append(p);
    } else if (r.commit) { const p = make('p'); p.append(make('span', w().commit)); li.append(p); }
    for (const x of warnings.filter((v) => v.rule === i)) {
      const by = x.kind === 'never' ? monster.rules[x.by].name : leaf(r.do[x.by].act).short[lang];
      li.append(make('p', fill(x.kind === 'never' ? w().never : w().afterEndless, by), 'warn'));
    }
    list.append(li);
    return { li, steps };
  });
  lit = '';
  if (focus && /^(r\d|b-)/.test(focus)) document.getElementById(focus)?.focus({ preventScroll: true });
}

let lit = '';
/** Marks the rule and step that the first monster is on right now. */
function highlight(): void {
  const m = world.mobs[0], rule = m.gone ? -1 : m.brain.rule, doing = m.gone ? '' : m.brain.doing;
  const key = `${rule} ${doing}`;
  if (key === lit) return;
  lit = key;
  marks.forEach((x, i) => {
    x.li.classList.toggle('now', i === rule);
    x.steps.forEach((p, k) => p.classList.toggle('on', i === rule && monster.rules[i].do[k].act === doing));
  });
}

// ---- presets ----
function portrait(look: Monster['look']): HTMLCanvasElement {
  const c = make('canvas');
  c.width = c.height = 168;
  const g = c.getContext('2d');
  if (g) { g.scale(168 / 1.9, 168 / 1.9); g.translate(0.95, 1.08); drawMonster(g, look, { facing: 0.6, t: 0.4 }); }
  return c;
}
let thumbs: { id: string; button: HTMLButtonElement; label: Text }[] = [];
function buildPresets(): void {
  thumbs = PRESETS.map((p) => {
    const button = make('button'), label = document.createTextNode('');
    button.append(portrait(p.build('en').look), label);
    button.onclick = () => { show(p.build(lang), p.id); $('stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); };
    $('presets').append(button);
    return { id: p.id, button, label };
  });
}
function drawPresets(): void {
  for (const x of thumbs) {
    const p = PRESETS.find((q) => q.id === x.id)!;
    x.label.data = p.name[lang];
    x.button.title = p.about[lang];
    x.button.setAttribute('aria-pressed', String(x.id === preset));
  }
}

// ---- the reader's own monsters, kept in this browser ----
const MOST = 60;
let mine: Monster[] = [];
try {
  const kept: unknown = JSON.parse(localStorage.getItem('goblinc-mine') ?? '[]');
  for (const m of Array.isArray(kept) ? kept.slice(0, MOST) : []) try { mine.push(parseMonster(m)); } catch { /* from a newer version, or damaged */ }
} catch { /* nothing kept, or no storage here */ }
function keepMine(next: Monster[]): boolean {
  try { localStorage.setItem('goblinc-mine', JSON.stringify(next)); } catch { return false; }
  mine = next;
  drawMine();
  return true;
}
function drawMine(): void {
  $('mineBox').hidden = !mine.length;
  $('mine').replaceChildren(...mine.map((m, i) => {
    const box = make('div'), button = make('button'), gone = make('button', '×', 'quiet');
    button.append(portrait(m.look), m.name);
    button.title = m.about;
    button.onclick = () => { show(m, null); $('stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); };
    gone.setAttribute('aria-label', w().forget.replace('{name}', () => m.name));
    gone.onclick = () => { keepMine(mine.filter((_, k) => k !== i)); };
    box.append(button, gone);
    return box;
  }));
}
$('keep').onclick = () => {
  // The same name again is the next version of the same monster.
  $('kept').textContent = keepMine([monster, ...mine.filter((m) => m.name !== monster.name)].slice(0, MOST)) ? w().kept : w().keptFail;
};

// ---- export ----
let target: Target = 'godot', file = 0;
function filesFor(t: Target): [string, string][] {
  const own: [string, string] = [fileName(monster, t), exportMonster(monster, t)];
  if (t === 'godot') return [own, ['goblinc.gd', runtimeGd], ['example_enemy.gd', exampleGd.replaceAll('grub.gd', own[0])]];
  if (t === 'csharp') return [own, ['Goblinc.cs', runtimeCs]];
  return [own];
}
function drawExport(): void {
  const files = filesFor(target);
  file = Math.min(file, files.length - 1);
  $('targets').replaceChildren(...TARGETS.map((t) => {
    const b = make('button', TARGET_NAMES[t]);
    b.setAttribute('aria-pressed', String(t === target));
    b.onclick = () => { target = t; file = 0; drawExport(); };
    return b;
  }));
  $('files').replaceChildren(...files.map(([name], i) => {
    const b = make('button', name);
    b.setAttribute('aria-pressed', String(i === file));
    b.onclick = () => { file = i; drawExport(); };
    return b;
  }));
  $('files').hidden = files.length < 2;
  $('targetNote').textContent = TARGET_NOTES[lang][target];
  $('code').textContent = files[file][1];
  $('copied').textContent = '';
}
async function copy(text: string, note: HTMLElement): Promise<void> {
  try { await navigator.clipboard.writeText(text); note.textContent = w().copied; } catch { note.textContent = w().copyFail; }
}
$('copy').onclick = () => copy($('code').textContent ?? '', $('copied'));
$('download').hidden = EMBED;
$('download').onclick = () => {
  const [name, text] = filesFor(target)[file], a = make('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// ---- a sentence ----
const sentence = $<HTMLTextAreaElement>('sentence');
function fromSentence(): void {
  const heard = $('heard'), text = sentence.value.trim();
  heard.replaceChildren();
  if (!text) { sentence.focus(); return; }
  const r = understand(text, lang);
  if (!r) { heard.textContent = w().lost; return; }
  heard.append(`${w().heard} `);
  r.understood.forEach((u, i) => heard.append(i ? '  ' : '', make('b', u.words), make('i', ` ${u.means}`)));
  if (r.ignored.length) heard.append(make('i', `  ${w().missed} ${r.ignored.join(lang === 'zh' ? '、' : ', ')}`));
  show(r.monster, null);
}
$('ask').onsubmit = (e) => { e.preventDefault(); fromSentence(); };
sentence.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); fromSentence(); } };

// ---- a model ----
$('copyPrompt').onclick = () => {
  const text = sentence.value.trim();
  if (!text) { $('promptCopied').textContent = w().needSentence; return; }
  void copy(prompt(text, lang), $('promptCopied'));
};
$('load').onclick = () => {
  try { show(readMonster($<HTMLTextAreaElement>('paste').value), null); $('pasteOops').textContent = ''; $('stage').scrollIntoView({ block: 'start' }); } catch (e) {
    $('pasteOops').textContent = `${w().broken}\n${e instanceof MonsterError ? e.message : 'unknown error'}`;
  }
};
$('own').hidden = EMBED;
if (import.meta.env.MODE !== 'embed') {
  const key = $<HTMLInputElement>('apikey'), select = $<HTMLSelectElement>('model'), says = $('ownSays');
  const run = async (button: HTMLButtonElement, job: () => Promise<string>) => {
    button.disabled = true; says.textContent = w().asking;
    try { says.textContent = await job(); } catch (e) { says.textContent = (e as Error).message; } finally { button.disabled = false; }
  };
  $('models').onclick = () => {
    if (!key.value.trim()) { says.textContent = w().needKey; return; }
    void run($<HTMLButtonElement>('models'), async () => {
      const { listModels } = await import('./model');
      select.replaceChildren(...(await listModels(key.value)).map((m) => new Option(m.name, m.id)));
      return '';
    });
  };
  $('own').onsubmit = (e) => {
    e.preventDefault();
    const text = sentence.value.trim();
    const missing = !key.value.trim() ? w().needKey : !select.value ? w().pickFirst : !text ? w().needSentence : '';
    if (missing) { says.textContent = missing; return; }
    void run($<HTMLButtonElement>('askModel'), async () => {
      const { askModel } = await import('./model');
      show(await askModel(key.value, select.value, text, lang), null);
      return w().done;
    });
  };
}

// ---- playing ----
const view = $<HTMLCanvasElement>('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let paused = calm, swing = false, lastTouch = -1e9, yours = false;
const keys = new Set<string>();
let finger: { id: number; x: number; y: number; from: number; fx: number; fy: number; moved: boolean } | null = null;

const spot = (e: PointerEvent) => { const b = view.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H }; };
const touched = () => { lastTouch = performance.now(); if (paused) { paused = false; drawPlay(); } };
view.onpointerdown = (e) => {
  if (finger) return;
  touched();
  try { view.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  const p = spot(e);
  finger = { id: e.pointerId, ...p, from: performance.now(), fx: e.clientX, fy: e.clientY, moved: false };
};
view.onpointermove = (e) => {
  if (finger?.id !== e.pointerId) return;
  touched();
  Object.assign(finger, spot(e));
  if (Math.hypot(e.clientX - finger.fx, e.clientY - finger.fy) > 10) finger.moved = true;
};
const lift = (e: PointerEvent) => {
  if (finger?.id !== e.pointerId) return;
  if (e.type === 'pointerup' && !finger.moved && performance.now() - finger.from < 260) swing = true;
  finger = null;
  touched();
};
view.onpointerup = lift; view.onpointercancel = lift; view.onlostpointercapture = lift;
view.oncontextmenu = (e) => e.preventDefault();
$('hit').onpointerdown = (e) => { e.preventDefault(); swing = true; touched(); };
$('hit').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); swing = true; touched(); } };
$('pause').onclick = () => { paused = !paused; drawPlay(); };
$('undo').onclick = () => { const p = past.pop(); if (p) put(p.monster, p.preset, true); };

const MOVES: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.target !== view && e.target !== document.body) return;
  // Arrow keys and space scroll the page, so only take them once the arena has focus.
  if (e.target !== view && !e.code.startsWith('Key')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (MOVES[e.code]) { keys.add(e.code); touched(); e.preventDefault(); }
  if (e.code === 'Space') { swing = true; touched(); e.preventDefault(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); finger = null; });

function wish(dt: number): Wish {
  if (finger || keys.size) lastTouch = performance.now();
  const mine = performance.now() - lastTouch < 5000;
  if (mine !== yours) { yours = mine; drawPlay(); }
  if (!mine) return understudy.wish(world, dt);
  let x = 0, y = 0;
  for (const k of keys) { x += MOVES[k][0]; y += MOVES[k][1]; }
  if (finger && (finger.moved || performance.now() - finger.from > 180)) {
    const dx = finger.x - world.hero.x, dy = finger.y - world.hero.y, d = Math.hypot(dx, dy);
    if (d > 0.15) { const k = Math.min(1, d / 0.6) / d; x = dx * k; y = dy * k; }
  }
  const out = { x, y, swing };
  // A swing aims at the nearest monster in reach, because a thumb cannot aim and hit at once.
  if (swing) {
    const near = world.mobs.filter((m) => !m.gone).map((m) => ({ m, d: Math.hypot(m.x - world.hero.x, m.y - world.hero.y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 2.2 && !x && !y) world.hero.facing = Math.atan2(near.m.y - world.hero.y, near.m.x - world.hero.x);
    swing = false;
  }
  return out;
}

function drawPlay(): void {
  $('pause').textContent = paused ? w().play : w().pause;
  $('who').textContent = yours ? w().yours : w().auto;
}

const g = view.getContext('2d');
let before = 0, owed = 0;
const STEP = 1 / 60;
function paint(): void {
  if (!g) return;
  const wide = Math.round(view.clientWidth * Math.min(3, devicePixelRatio || 1)) || 720;
  if (view.width !== wide) { view.width = wide; view.height = Math.round((wide * H) / W); }
  g.setTransform(view.width / W, 0, 0, view.width / W, 0, 0);
  drawWorld(g, world, lang, getComputedStyle(document.body).fontFamily);
}
function frame(now: number): void {
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if (!paused) { owed += dt; while (owed >= STEP) { owed -= STEP; world.step(STEP, wish(STEP)); } }
  paint();
  highlight();
  requestAnimationFrame(frame);
}

// ---- language ----
function speak(): void {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = (w() as Record<string, string>)[e.dataset.t!];
  $('lang').textContent = lang === 'zh' ? 'English' : '中文';
  view.setAttribute('aria-label', monster.name);
  sentence.placeholder = IDEAS[lang][0];
  $('ideas').replaceChildren(...IDEAS[lang].map((s) => { const b = make('button', s); b.type = 'button'; b.onclick = () => { sentence.value = s; fromSentence(); }; return b; }));
  drawPlay(); drawCard(); drawPresets(); drawMine(); drawExport();
}
$('lang').onclick = () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  const p = PRESETS.find((x) => x.id === preset);
  if (p) { monster = p.build(lang); world.retune(monster); }
  $('heard').replaceChildren();
  save(); speak();
};

buildPresets();
speak();
requestAnimationFrame(frame);
