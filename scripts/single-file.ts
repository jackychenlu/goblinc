/** Folds the embed build into one HTML file that works anywhere. Only the web fonts come from outside. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'dist-embed', assets = readdirSync(`${dir}/assets`);
const read = (end: string) => {
  const found = assets.filter((f) => f.endsWith(end));
  if (found.length !== 1) throw new Error(`expected one ${end} file, found ${found.length}`);
  return readFileSync(`${dir}/assets/${found[0]}`, 'utf8');
};
const html = readFileSync(`${dir}/index.html`, 'utf8')
  .replace(/<script type="module"[^>]*src="\.\/assets[^>]*><\/script>\s*/, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/assets[^>]*>/, () => `<style>\n${read('.css')}</style>`)
  .replace('</title>', () => `</title>\n<meta name="claude:search" content="A playground for game monster AI. Type a sentence about a monster or pick one of twenty, watch it chase, hide, shoot or run from a little hero in a mossy arena, change the numbers in its rules, and copy its behavior tree for Godot, C# or BehaviorTree.CPP. Cartoon goblins on lime green and dark green.">`)
  .replace('</body>', () => `<script type="module">\n${read('.js').replaceAll('</script', '<\\/script')}</script>\n</body>`);
if (/\.\/assets/.test(html)) throw new Error('something still points at ./assets');
writeFileSync(`${dir}/goblinc.html`, html);
console.log(`${dir}/goblinc.html ${Math.round(html.length / 1024)} KB`);
