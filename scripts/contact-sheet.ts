/** Draws every monster in a moment of its fight to out/sheet.png, to look at the scenes without a browser. */
import { createCanvas } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawWorld } from '../src/draw';
import { PRESETS } from '../src/presets';
import { H, Understudy, W, World } from '../src/world';

const [only, seconds = '6', size = '26'] = process.env.SHEET?.split(',') ?? [];
const list = PRESETS.filter((p) => !only || only === '*' || p.id === only);
const S = Number(size), cols = Math.min(4, list.length);
const sheet = createCanvas(cols * (W * S + 8), Math.ceil(list.length / cols) * (H * S + 8));
const g = sheet.getContext('2d') as unknown as CanvasRenderingContext2D;
list.forEach((p, i) => {
  const w = new World(p.build('zh')), u = new Understudy();
  for (let k = 0; k < Number(seconds) * 60; k++) w.step(1 / 60, u.wish(w, 1 / 60));
  g.save();
  g.translate((i % cols) * (W * S + 8), Math.floor(i / cols) * (H * S + 8));
  g.scale(S, S);
  g.beginPath(); g.rect(0, 0, W, H); g.clip();
  drawWorld(g, w, 'zh', 'sans-serif');
  g.restore();
});
mkdirSync('out', { recursive: true });
writeFileSync('out/sheet.png', sheet.toBuffer('image/png'));
