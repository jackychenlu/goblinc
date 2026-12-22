/** Writes a monster out for other places. Every number and name here went through parseMonster first. */
import { LEAVES, leaf, type LeafName } from './leaves';
import type { Monster } from './monster';
import { compile, type Tree } from './tree';

export const TARGETS = ['godot', 'csharp', 'xml', 'json'] as const;
export type Target = (typeof TARGETS)[number];

/** A safe identifier. Names in other scripts have no ASCII letters, so those fall back to a plain word. */
export function ident(name: string): string {
  const words = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const id = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('').replace(/^[0-9]+/, '');
  const out = (id || 'Monster').slice(0, 40);
  return TAKEN.has(out.toLowerCase()) ? `${out}Monster` : out;
}
/** Names that already mean something in one of the exports. */
const TAKEN = new Set(['tree', 'brain', 'spot', 'happening', 'goblinc', 'goblincruntime', 'grow', 'health', 'system', 'string', 'object', 'exampleenemy', 'root', 'behaviortree', 'subtree', 'selector', 'reactive', 'every', 'not', 'inverter', 'sequence', 'fallback', 'reactivefallback', 'reactivesequence', ...Object.keys(LEAVES).map((n) => n.replace(/_/g, ''))]);
const snake = (id: string) => id.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

export function fileName(m: Monster, target: Target): string {
  const id = ident(m.name);
  return { godot: `${snake(id)}.gd`, csharp: `${id}.cs`, xml: `${snake(id)}.xml`, json: `${snake(id)}.goblin.json` }[target];
}

export function exportMonster(m: Monster, target: Target): string {
  return { godot, csharp, xml, json }[target](m);
}

const json = (m: Monster) => JSON.stringify(m, null, 2) + '\n';

/** Always with a decimal point, because 1 / 2 is 0 in GDScript and C#. */
const float = (n: number) => (Number.isInteger(n) ? `${n}.0` : String(n));
/** JSON escapes are valid in GDScript and C# strings. Everything outside printable ASCII and letters stays readable. */
const quote = (s: string) => JSON.stringify(s);
const comment = (m: Monster) => [m.name, ...(m.about ? [m.about] : [])];

function godot(m: Monster): string {
  const line = (t: Tree, d: number): string => {
    const pad = '\t'.repeat(d);
    const params = Object.entries(t.params).map(([k, v]) => `"${k}": ${typeof v === 'number' ? float(v) : quote(v)}`).join(', ');
    const note = t.name && d > 1 ? `${pad}# ${t.name}\n` : '';
    if (!t.kids.length) return `${note}${pad}["${t.type}", {${params}}, []],`;
    return `${note}${pad}["${t.type}", {${params}}, [\n${t.kids.map((k) => line(k, d + 1)).join('\n')}\n${pad}]],`;
  };
  return `${comment(m).map((c) => `# ${c}`).join('\n')}
# Made with Goblinc. Needs goblinc.gd, and example_enemy.gd shows how to use it.

const HEALTH = ${float(m.health)}
const TREE = ${line(compile(m), 0).slice(0, -1)}
`;
}

function csharp(m: Monster): string {
  const line = (t: Tree, d: number): string => {
    const pad = '    '.repeat(d);
    const params = Object.entries(t.params).map(([k, v]) => (typeof v === 'number' ? `.With("${k}", ${float(v)})` : v ? `.Saying(${quote(v)})` : '')).join('');
    const note = t.name && d > 3 ? `${pad}// ${t.name}\n` : '';
    return `${note}${pad}new Tree("${t.type}"${t.kids.length ? `,\n${t.kids.map((k) => line(k, d + 1)).join(',\n')}` : ''})${params}`;
  };
  return `${comment(m).map((c) => `// ${c}`).join('\n')}
// Made with Goblinc. Needs Goblinc.cs. Use it like this:
//   var brain = new Brain(${ident(m.name)}.Grow(), seed);
//   every frame: fill in brain.X, brain.PlayerX and the rest, call brain.Tick(dt), then use brain.Vx, brain.Vy and brain.Events.
using GoblincRuntime;

public static class ${ident(m.name)}
{
    public const double Health = ${float(m.health)};

    /// <summary>A fresh tree. Every monster needs its own.</summary>
    public static Tree Grow()
    {
        return
${line(compile(m), 3)};
    }
}
`;
}

const pascal = (s: string) => s.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
/** Braces would turn a value into a blackboard pointer in BehaviorTree.CPP. */
const attr = (s: string) => s.replace(/[{}]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const XML_NODES: Record<string, string> = { selector: 'ReactiveFallback', reactive: 'ReactiveSequence', sequence: 'Sequence', not: 'Inverter' };

function xml(m: Monster): string {
  const used = new Set<string>();
  const line = (t: Tree, d: number): string => {
    const pad = '  '.repeat(d), name = t.name ? ` name="${attr(t.name)}"` : '';
    if (XML_NODES[t.type]) return `${pad}<${XML_NODES[t.type]}${name}>\n${t.kids.map((k) => line(k, d + 1)).join('\n')}\n${pad}</${XML_NODES[t.type]}>`;
    used.add(t.type);
    const ports = Object.entries(t.params).map(([k, v]) => ` ${k}="${attr(String(v))}"`).join('');
    return `${pad}<${kind(t.type)} ID="${pascal(t.type)}"${ports}/>`;
  };
  const id = ident(m.name);
  const body = line(compile(m), 2);
  const model = [...used].sort().map((n) => {
    const ports = n === 'every' ? ['seconds'] : [...Object.keys(leaf(n).params), ...(leaf(n).text ? ['say'] : [])];
    return `    <${kind(n)} ID="${pascal(n)}">\n${ports.map((k) => `      <input_port name="${k}" type="${k === 'say' ? 'std::string' : 'double'}"/>`).join('\n')}\n    </${kind(n)}>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Made with Goblinc for BehaviorTree.CPP 4. You write the leaf nodes. "Every" is a condition that succeeds at most once in that many seconds. -->
<root BTCPP_format="4" main_tree_to_execute="${id}">
  <BehaviorTree ID="${id}">
${body}
  </BehaviorTree>
  <TreeNodesModel>
${model}
  </TreeNodesModel>
</root>
`;
}
const kind = (n: string) => (n === 'every' || LEAVES[n as LeafName].kind === 'check' ? 'Condition' : 'Action');
