/** Writes the frames of docs/goblinc.gif to out/. Any GIF maker can join them. */
import { createCanvas } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawWorld } from '../src/draw';
import { PRESETS } from '../src/presets';
import { H, Understudy, W, World } from '../src/world';

const S = 24, pick: [string, number, number][] = [['nips', 3, 2], ['grub', 5, 4], ['bonk', 7, 3], ['mossback', 9, 9]];
const sets = pick.map(([id, seed, skip]) => {
  const w = new World(PRESETS.find((p) => p.id === id)!.build('en')), u = new Understudy(seed);
  for (let k = 0; k < skip * 60; k++) w.step(1 / 60, u.wish(w, 1 / 60));
  return { w, u };
});
mkdirSync('out', { recursive: true });
for (let f = 0; f < 96; f++) {
  const c = createCanvas(W * S * 2 + 6, H * S * 2 + 6), g = c.getContext('2d') as unknown as CanvasRenderingContext2D;
  g.fillStyle = '#cbdc4e'; g.fillRect(0, 0, c.width, c.height);
  sets.forEach(({ w, u }, i) => {
    for (let k = 0; k < 5; k++) w.step(1 / 60, u.wish(w, 1 / 60));
    g.save();
    g.translate((i % 2) * (W * S + 6), Math.floor(i / 2) * (H * S + 6));
    g.scale(S, S); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    drawWorld(g, w, 'en', 'sans-serif');
    g.restore();
  });
  writeFileSync(`out/frame-${String(f).padStart(3, '0')}.png`, c.toBuffer('image/png'));
}
