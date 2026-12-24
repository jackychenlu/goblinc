# Goblinc

[繁體中文](README.zh-TW.md)

Say what a monster does, watch it do it, then take its behavior tree home.

![Four monsters fighting the same little hero, each in its own way](docs/goblinc.gif)

> A shy goblin that throws stones and runs away when hurt

That sentence becomes a list of rules. The rules become a behavior tree. The tree runs in the sandbox, in Godot or in C#, and acts the same in all three.

## Run it

You need Node 22 or later.

```
npm install
npm run dev
```

`npm run build` also writes `dist-embed/goblinc.html`, the whole page in one file.

## What you can do on the page

- **Type a sentence.** English and Chinese work. This uses a fixed list of phrases and no model, so it is free and instant. It shows which words it used and which it skipped.
- **Start from one of 20 monsters.** Each one shows a different idea: a statue that moves only when you look away, a pack that takes turns, a coward, a bomb.
- **Build it yourself.** **Edit rules and looks** adds rules, conditions and actions from lists, and changes the name, shape, color, health and number. No JSON needed. **Keep this one** puts a monster on your own shelf, in this browser.
- **Change the numbers and the order of the rules.** The monster changes its mind while you watch, and the rule it is on lights up.
- **Use a language model for wilder ideas.** Copy the instructions into any chatbot and paste the answer back, or use your own Anthropic API key.
- **Export** to Godot, C#, BehaviorTree.CPP XML or JSON.

## Use a monster in your game

The runtime decides what the monster wants. Your game says where everyone is, then applies the speed and the hits that come back.

```gdscript
var brain = preload("goblinc.gd").new(preload("grub.gd").TREE, randi())

func _physics_process(delta):
	brain.x = position.x / 32.0        # and y, home, player, health, can_see …
	brain.tick(delta)
	velocity = Vector2(brain.vx, brain.vy) * 32.0
	move_and_slide()
	for e in brain.events: print(e)    # strike, shoot, burst, say
```

A full example is in [`runtimes/godot/example_enemy.gd`](runtimes/godot/example_enemy.gd). The C# runtime is one file, [`runtimes/csharp/Goblinc.cs`](runtimes/csharp/Goblinc.cs), with no engine types in it.

There is no pathfinding. The speed points straight at the goal, and the sandbox slides around round rocks. In a maze, steer with your own navigation.

## What has been checked, and what has not

| Part | Checked | Not checked |
| :-- | :-- | :-- |
| Godot export | Played in Godot 3.5.2: 20 monsters in recorded fights and 24 random ones, compared with the sandbox tick by tick | Running in Godot 4. Only the syntax was checked, with gdtoolkit. `example_enemy.gd` has never been run. |
| C# export | The same comparison on .NET 10, compiled as C# 9 | Running inside Unity or Godot .NET |
| BehaviorTree.CPP XML | Read back with an XML parser, rebuilt into the same tree, and played with the same result | Loading it in BehaviorTree.CPP or Groot2. You write the leaf nodes yourself. |
| Asking a model with a key | The request, the errors and bad answers, with a stand-in for the network | A real model. Nobody has measured how good the monsters are. |
| The page | Its behavior, in jsdom | How it looks and feels. No person has tried it by hand yet, on a phone or in a desktop browser. |

`npm test` runs everything in the middle column. The Godot and C# parts are skipped if `godot3-server`, `gdtoolkit` or the .NET 10 SDK are missing.

## Your key and other people's text

- The API key stays in the memory of the tab. It goes to `api.anthropic.com` in a request header and nowhere else: not into storage, links, exports or error messages. One press sends one request, and there are no automatic retries.
- Whatever a model, a file or a person writes is read as data. Names must be on the list, numbers must be in range, and unknown fields are refused. Nothing is run as code.

## The format

```json
{
  "goblinc": 1,
  "name": "Grub",
  "rules": [
    { "name": "Too close!", "when": [{ "check": "player_within", "range": 3 }], "do": [{ "act": "flee", "speed": 3.9 }], "commit": true },
    { "name": "Throw a stone", "when": [{ "check": "sees_player", "range": 9 }], "do": [{ "act": "shoot", "damage": 7 }], "every": 1.6 },
    { "name": "Hang around", "do": [{ "act": "wander" }] }
  ]
}
```

The first rule whose `when` holds gets to act, and that is checked again on every tick. `commit` finishes what was started. `every` is a cooldown. There are 8 conditions and 14 actions, all in [`src/leaves.ts`](src/leaves.ts).

To add an action, put it in `src/leaves.ts` and write it in `src/brain.ts`, `goblinc.gd` and `Goblinc.cs`. The tests fail until all three agree.

## Similar tools

- [Beehave](https://github.com/bitbrain/beehave) and [LimboAI](https://github.com/limbonaut/limboai) are full behavior tree systems for Godot, with editors and debuggers. If you build trees by hand, use one of them.
- [Unity Behavior](https://docs.unity3d.com/Packages/com.unity.behavior@1.0/manual/gen-ai-behavior-graph.html) can generate a branch from text inside the Unity editor.
- [LLMUnity](https://github.com/undreamai/LLMUnity) runs a language model while the game plays. Goblinc never does: what you export is plain data.

## License

[MIT](LICENSE). The monsters, names and drawings are original.
