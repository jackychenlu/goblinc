# Goblinc

[English](README.md)

說怪物會做什麼，馬上看牠做，再把行為樹帶回你的遊戲。

![四種怪物用不同的方式對付同一個主角](docs/goblinc.gif)

> 膽小的哥布林，會丟石頭，受傷就逃跑

這句話會變成一串規則，規則再變成行為樹。同一棵樹在沙盒、Godot 和 C# 裡的行為都一樣。

## 執行

需要 Node 22 以上。

```
npm install
npm run dev
```

`npm run build` 也會產生 `dist-embed/goblinc.html`，整個頁面就這一個檔案。

## 頁面上能做什麼

- **打一句話：** 中文和英文都可以。這裡用固定的詞彙表，沒有用模型，所以免費又即時。它會列出聽懂了哪些詞、跳過了哪些詞。
- **從 20 隻現成怪物開始：** 每隻示範一種想法，像是你不看才會動的雕像、輪流進攻的一群、膽小鬼、炸彈。
- **自己組一隻：** **編輯規則和外觀**可以從清單加規則、條件和動作，也能改名字、外形、顏色、血量和數量，不用碰 JSON。**留住這隻**會把怪物存在這個瀏覽器裡。
- **改數字、換規則順序：** 怪物當場改變行為，正在執行的規則會亮起來。
- **想法更怪就用語言模型：** 把說明複製到任何聊天機器人，再把回答貼回來；也可以用自己的 Anthropic API 金鑰。
- **匯出：** Godot、C#、BehaviorTree.CPP 的 XML 或 JSON。

## 放進你的遊戲

執行檔決定怪物想做什麼。你的遊戲告訴它大家在哪裡，再套用它回答的速度和攻擊。

```gdscript
var brain = preload("goblinc.gd").new(preload("grub.gd").TREE, randi())

func _physics_process(delta):
	brain.x = position.x / 32.0        # 還有 y、家、主角、血量、can_see……
	brain.tick(delta)
	velocity = Vector2(brain.vx, brain.vy) * 32.0
	move_and_slide()
	for e in brain.events: print(e)    # strike、shoot、burst、say
```

完整範例在 [`runtimes/godot/example_enemy.gd`](runtimes/godot/example_enemy.gd)。C# 執行檔只有一個檔案：[`runtimes/csharp/Goblinc.cs`](runtimes/csharp/Goblinc.cs)，沒有用到引擎的型別。

這裡沒有尋路。速度直直指向目標，沙盒只會繞過圓形的石頭。迷宮地形請用你自己的導航。

## 驗證過什麼，還沒驗證什麼

| 部分 | 驗證過 | 還沒驗證 |
| :-- | :-- | :-- |
| Godot 匯出 | 在 Godot 3.5.2 實際跑：20 隻怪物的實戰紀錄加 24 隻隨機怪物，逐個 tick 和沙盒比對 | 在 Godot 4 執行。只用 gdtoolkit 查過語法，`example_enemy.gd` 沒有實際跑過。 |
| C# 匯出 | 在 .NET 10 做同樣的比對，用 C# 9 編譯 | 在 Unity 或 Godot .NET 裡執行 |
| BehaviorTree.CPP 的 XML | 用 XML 解析器讀回，重建成同一棵樹，跑出來的結果也相同 | 用 BehaviorTree.CPP 或 Groot2 載入。葉節點要自己寫。 |
| 用金鑰問模型 | 用假的網路測過請求、錯誤和不合格的回答 | 真的模型。做出來的怪物品質沒有量過。 |
| 頁面 | 在 jsdom 測過操作 | 畫面和手感。還沒有真人親手試過，手機和電腦瀏覽器都沒有。 |

`npm test` 會把中間那一欄全部跑一遍。沒有裝 `godot3-server`、`gdtoolkit` 或 .NET 10 SDK 時，會跳過 Godot 和 C# 的部分。

## 金鑰和別人寫的內容

- API 金鑰只放在分頁的記憶體，只會放在請求標頭送到 `api.anthropic.com`。它不會進入儲存空間、網址、匯出檔或錯誤訊息。按一次只送一個請求，不會自動重試。
- 不管是模型、檔案還是人寫的內容，都當成資料來讀。名稱要在清單上，數字要在範圍內，不認得的欄位會被拒絕，也不會當成程式執行。

## 格式

```json
{
  "goblinc": 1,
  "name": "抖抖",
  "rules": [
    { "name": "太近了", "when": [{ "check": "player_within", "range": 3 }], "do": [{ "act": "flee", "speed": 3.9 }], "commit": true },
    { "name": "丟石頭", "when": [{ "check": "sees_player", "range": 9 }], "do": [{ "act": "shoot", "damage": 7 }], "every": 1.6 },
    { "name": "晃來晃去", "do": [{ "act": "wander" }] }
  ]
}
```

由上往下，第一條 `when` 成立的規則先做，每個 tick 都重新判斷。`commit` 是開始了就做完，`every` 是冷卻時間。一共有 8 種條件和 14 種動作，都在 [`src/leaves.ts`](src/leaves.ts)。

要新增動作，先加進 `src/leaves.ts`，再寫進 `src/brain.ts`、`goblinc.gd` 和 `Goblinc.cs`。三份結果一致，測試才會過。

## 類似的工具

- [Beehave](https://github.com/bitbrain/beehave) 和 [LimboAI](https://github.com/limbonaut/limboai) 是 Godot 的完整行為樹系統，有編輯器和除錯工具。想自己拉樹，就用它們。
- [Unity Behavior](https://docs.unity3d.com/Packages/com.unity.behavior@1.0/manual/gen-ai-behavior-graph.html) 能在 Unity 編輯器裡用文字產生分支。
- [LLMUnity](https://github.com/undreamai/LLMUnity) 在遊戲進行時跑語言模型。Goblinc 不會，匯出的只是資料。

## 授權

[MIT](LICENSE)。怪物、名字和圖都是原創。
