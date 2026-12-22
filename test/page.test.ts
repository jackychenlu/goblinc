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
