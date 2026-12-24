// @vitest-environment jsdom
/** The real page code in jsdom. This checks behavior, not layout: jsdom does not draw. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRESETS } from '../src/presets';

const html = readFileSync(join(import.meta.dirname, '../index.html'), 'utf8');
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const text = (id: string) => $(id).textContent!;
let tick: (now: number) => void, clock = 0, copied = '';
const play = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) tick((clock += 1000 / 60)); };

beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  copied = '';
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*/, '').replace(/<script[\s\S]*?<\/script>/g, '');
  vi.stubGlobal('requestAnimationFrame', (f: typeof tick) => { tick = f; return 1; });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  HTMLElement.prototype.scrollIntoView = () => {};
  HTMLCanvasElement.prototype.setPointerCapture = () => {};
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied = t; } } });
  Object.defineProperty(navigator, 'language', { configurable: true, value: 'en-US' });
  await import('../src/main');
});
const say = (s: string) => { $<HTMLTextAreaElement>('sentence').value = s; $('ask').dispatchEvent(new Event('submit', { cancelable: true })); };
const later = () => new Promise((r) => setTimeout(r, 0));

describe('the page', () => {
  it('opens on a monster that is already moving, with its rule lit', () => {
    expect(text('name')).toBe('Grub');
    play(0.2);
    expect(document.querySelectorAll('#rules > li.now')).toHaveLength(1);
    expect(document.querySelectorAll('#presets button')).toHaveLength(20);
    for (const e of document.querySelectorAll('[data-t]')) expect(e.textContent, e.outerHTML).not.toBe('');
  });
  it('loads every preset in both languages', () => {
    for (const p of PRESETS) {
      ([...document.querySelectorAll<HTMLElement>('#presets button')].find((b) => b.title === p.about.en))!.click();
      expect(text('name')).toBe(p.name.en);
      play(0.5);
      $('lang').click(); expect(text('name')).toBe(p.name.zh);
      $('lang').click(); expect(text('name')).toBe(p.name.en);
    }
  });
  it('makes a monster from a sentence, and undoes it', () => {
    say('A huge troll that charges');
    expect(text('name')).toBe('Huge troll');
    expect(text('heard')).toContain('charges');
    $('undo').click();
    expect(text('name')).toBe('Grub');
    say('opera taxes');
    expect(text('name')).toBe('Grub');
    expect(text('heard')).toMatch(/None of those words/);
  });
  it('uses an edited number at once, and refuses a bad one', () => {
    const field = () => $<HTMLInputElement>('r0w0-range');
    field().value = '9'; field().dispatchEvent(new Event('change'));
    expect(field().value).toBe('9');
    expect(text('code')).toContain('"player_within", {"range": 9.0}');
    field().value = '999'; field().dispatchEvent(new Event('change'));
    expect(field().value).toBe('9');
    expect(text('oops')).toMatch(/from 0\.5 to 30/);
    field().value = ''; field().dispatchEvent(new Event('change'));
    expect(field().value).toBe('9');
  });
  it('moves and removes rules, and warns about ones that never run', () => {
    const names = () => [...document.querySelectorAll('#rules strong')].map((e) => e.textContent!.slice(3));
    document.querySelectorAll<HTMLElement>('#rules li')[2].querySelector('button')!.click();
    expect(names()).toEqual(['Too close!', 'Hang around', 'Throw a stone']);
    expect(document.querySelector('.warn')!.textContent).toMatch(/Never runs, because “Hang around”/);
    [...document.querySelectorAll<HTMLElement>('#rules li')[1].querySelectorAll('button')].at(-1)!.click();
    expect(names()).toEqual(['Too close!', 'Throw a stone']);
    play(1);
  });
  it('builds a monster from lists: rules, conditions, actions and looks', () => {
    const change = (id: string, value: string) => { const e = $<HTMLInputElement>(id); e.value = value; e.dispatchEvent(new Event('change')); };
    const rules = () => document.querySelectorAll<HTMLElement>('#rules > li');
    const pick = (rule: number, which: number, value: string) => { const s = rules()[rule].querySelectorAll('select')[which]; s.value = value; s.dispatchEvent(new Event('change')); };
    const press = (rule: number, label: RegExp) => [...rules()[rule].querySelectorAll('button')].find((b) => label.test(b.getAttribute('aria-label')!))!.click();
    const tree = () => { document.querySelectorAll<HTMLElement>('#targets button')[3].click(); return JSON.parse(text('code')); };
    expect($('addRule').hidden).toBe(true);
    $('edit').click();
    $('addRule').click();
    expect(rules()).toHaveLength(4);
    expect(document.activeElement!.id).toBe('r2-name'); // in front of the rule that always fits
    change('r2-name', 'Panic');
    pick(2, 0, 'health_below');
    press(2, /^Turn into the opposite/);
    pick(2, 1, 'pause');
    change('r2d1-say', 'Mama!');
    press(2, /^Do it earlier/);
    $<HTMLInputElement>('r2-commit').click();
    $<HTMLInputElement>('r2-every').click();
    change('b-name', 'Wobble'); change('b-shape', 'wisp'); change('b-color', '#112233'); change('b-count', '3');
    const m = tree();
    expect(m).toMatchObject({ name: 'Wobble', count: 3, look: { shape: 'wisp', color: '#112233' } });
    expect(m.rules[2]).toEqual({ name: 'Panic', when: [{ check: 'player_within', not: true, range: 2 }, { check: 'health_below', percent: 30 }], do: [{ act: 'pause', seconds: 1, say: 'Mama!' }, { act: 'chase', speed: 3, reach: 1 }], every: 2, commit: true });
    play(3);
    press(2, /^Remove: hero is within/); press(2, /^Remove: chase/);
    expect(tree().rules[2]).toMatchObject({ when: [{ check: 'health_below' }], do: [{ act: 'pause' }] });
    expect([...rules()[2].querySelectorAll('button')].some((b) => /^Remove: stand still/.test(b.getAttribute('aria-label')!))).toBe(false); // the last action stays
    change('b-eyes', '99');
    expect(text('oops')).toMatch(/from 1 to 5/);
    for (let i = 0; i < 20; i++) if (!$('addRule').hidden) $('addRule').click();
    expect(rules()).toHaveLength(12);
    $('edit').click();
    expect(document.querySelectorAll('#rules select, #body *')).toHaveLength(0);
    for (let i = 0; i < 30; i++) $('undo').click();
    expect(text('name')).toBe('Grub');
    expect(rules()).toHaveLength(3);
  });
  it('keeps monsters of your own for next time', async () => {
    const names = () => [...document.querySelectorAll('#mine div > button:first-child')].map((b) => b.textContent);
    expect($('mineBox').hidden).toBe(true);
    $('keep').click();
    say('A huge troll that charges'); $('keep').click();
    say('A huge troll that charges and hides'); $('keep').click();
    expect(names()).toEqual(['Huge troll', 'Grub']);
    document.querySelectorAll<HTMLElement>('#mine button')[2].click();
    expect(text('name')).toBe('Grub');
    const kept = JSON.parse(localStorage.getItem('goblinc-mine')!);
    localStorage.setItem('goblinc-mine', JSON.stringify([{ rules: 'broken' }, ...kept]));
    vi.resetModules();
    await import('../src/main');
    expect(names()).toEqual(['Huge troll', 'Grub']);
    document.querySelectorAll<HTMLElement>('#mine button')[1].click();
    expect(names()).toEqual(['Grub']);
  });
  it('hands the controls over and takes them back', () => {
    const v = $('view');
    v.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 100 }) as DOMRect;
    const touch = (type: string, x: number, y: number) => v.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, clientX: x, clientY: y }));
    play(0.1);
    expect(text('who')).toMatch(/autopilot/);
    touch('pointerdown', 60, 50); touch('pointermove', 90, 50); play(0.5);
    expect(text('who')).toMatch(/You are the hero/);
    touch('pointerup', 90, 50); play(6);
    expect(text('who')).toMatch(/autopilot/);
    $('pause').click(); expect(text('pause')).toBe('Play');
  });
  it('shows every file of every export and copies the one on screen', async () => {
    const press = (box: string, i: number) => document.querySelectorAll<HTMLElement>(`#${box} button`)[i].click();
    for (const [i, first, files] of [[0, 'const TREE', 3], [1, 'class Grub', 2], [2, 'BTCPP_format="4"', 1], [3, '"goblinc": 1', 1]] as const) {
      press('targets', i);
      expect(text('code')).toContain(first);
      expect(document.querySelectorAll('#files button')).toHaveLength(files);
    }
    press('targets', 0); press('files', 2);
    expect(text('code')).toContain('preload("grub.gd")');
    $('copy').click(); await later();
    expect(copied).toBe(text('code'));
  });
  it('takes a pasted answer, and shows text as text', async () => {
    say('a goblin that bites');
    $('copyPrompt').click(); await later();
    expect(copied).toContain('"a goblin that bites"');
    const box = $<HTMLTextAreaElement>('paste');
    box.value = 'Here: {"name":"<img src=x onerror=alert(1)>","rules":[{"name":"<b>x","do":[{"act":"pause","say":"<i>hi"}]}]}';
    $('load').click();
    expect(text('name')).toBe('<img src=x onerror=alert(1)>');
    expect(document.querySelector('#card img, #card b, #card i')).toBeNull();
    box.value = '{"rules":[{"do":[{"act":"fly"}]}]}';
    $('load').click();
    expect(text('pasteOops')).toMatch(/"fly" is not one of/);
  });
  it('remembers the monster but never the key', async () => {
    const key = 'test-key-not-real-456';
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ data: [{ type: 'model', id: 'm1', display_name: 'M One', created_at: '2026-01-01T00:00:00Z' }], has_more: false }), { headers: { 'content-type': 'application/json' } }));
    $<HTMLInputElement>('apikey').value = key;
    $('models').click();
    await vi.waitFor(() => expect($<HTMLSelectElement>('model').value).toBe('m1'));
    say('a goblin that bites');
    expect(localStorage.getItem('goblinc')).toContain('Goblin');
    expect(JSON.stringify({ ...localStorage })).not.toContain(key);
    expect(document.documentElement.outerHTML + location.href).not.toContain(key);
  });
});
