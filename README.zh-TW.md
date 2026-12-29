<div align="center">

<h1>Goblinc 👺</h1>

<p align="center">
  <img src="https://img.shields.io/badge/%E7%8F%BE%E6%88%90%E6%80%AA%E7%89%A9-20%20%E9%9A%BB-c0d72f?style=for-the-badge" alt="現成怪物: 20 隻">
  <img src="https://img.shields.io/badge/%E5%8C%AF%E5%87%BA-Godot%20%C2%B7%20C%23%20%C2%B7%20BehaviorTree.CPP%20%C2%B7%20JSON-1f3d2b?style=for-the-badge" alt="匯出: Godot · C# · BehaviorTree.CPP · JSON">
  <img src="https://img.shields.io/badge/node-22%2B-339933?style=for-the-badge" alt="node: 22+">
  <img src="https://img.shields.io/badge/%E6%8E%88%E6%AC%8A-MIT-ff5a4d?style=for-the-badge" alt="授權: MIT">
</p>

<h3><a href="README.md">English</a> | 繁體中文</h3>

說牠會做什麼，<b>馬上看牠做</b>，再把行為樹帶回你的遊戲。

<br>

![四隻怪物用各自的方式對付同一個小主角](docs/goblinc.gif)

</div>

> 膽小的哥布林，會丟石頭，受傷就逃跑

這句話會變成一串規則，規則變成行為樹。同一棵樹在沙盒、Godot、C# 裡，做出來的動作都一樣。

## 功能特色 🎯

- [x] **打一句話**就有一隻怪物，中文英文都可以。沒有用到模型，不用錢
- [x] **看牠怎麼想**：打鬥時，正在執行的規則會亮起來
- [x] **20 隻現成怪物**：膽小的、成群的、會裝雕像的、會爆炸的
- [x] **不用寫 JSON** 就能改規則、數字、名字、外形、顏色和血量
- [x] **匯出**成 Godot、C#、BehaviorTree.CPP 的 XML 或 JSON
- [x] **到哪裡行為都一樣**：頁面、Godot、C# 逐個 tick 比對過
- [x] **想法更怪**時可以交給語言模型，用任何聊天機器人或自己的金鑰都行

## 頁面長這樣 📺

![「很慢的巨魔，受傷就躲起來補血」變成四條規則，巨魔正在和主角打](docs/page-zh.png)

輸入框下面會標出聽懂了哪些字、跳過了哪些。右邊是規則，由上往下，第一條符合的就是牠現在做的事。每個數字都能一邊打一邊改。

## 從一句話到你的遊戲 🧭

```mermaid
flowchart LR
    A["一句話"] --> B["固定的詞句表"]
    A2["聊天機器人的回答"] --> C
    B --> C["規則<br>第一條符合的先做"]
    C --> D["行為樹"]
    D --> E["頁面上的沙盒"]
    D --> F["Godot<br>goblinc.gd"]
    D --> G["C#<br>Goblinc.cs"]
    D --> H["BehaviorTree.CPP<br>XML"]
```

在你的遊戲裡，每個 tick 是這樣走的：

```mermaid
sequenceDiagram
    participant G as 你的遊戲
    participant B as Goblinc
    G->>B: 大家的位置、血量、看不看得到
    B->>B: 找第一條符合的規則
    B-->>G: 要用什麼速度移動
    B-->>G: 事件：打、射、爆炸、說話
    G->>G: 移動角色，套用傷害
```

## 環境需求 📦

| 需要 | 用途 |
| :-- | :-- |
| Node 22 以上 | 頁面、測試、建置 |
| Godot 或 C# 專案 | 只有要用匯出檔時 |
| Anthropic API 金鑰 | 只有想在頁面上直接問模型時 |

## 快速開始 🚀

```shell
git clone https://github.com/jackychenlu/goblinc.git
cd goblinc
npm install
npm run dev
```

`npm run build` 會另外產生 `dist-embed/goblinc.html`，整個頁面就是這一個檔案。

## 頁面上能做什麼 🎮

- **打一句話：** 中文和英文都可以。這裡用固定的詞彙表，沒有用模型，所以免費又即時。它會列出聽懂了哪些詞、跳過了哪些詞。
- **從 20 隻現成怪物開始：** 每隻示範一種想法，像是你不看才會動的雕像、輪流進攻的一群、膽小鬼、炸彈。
- **自己組一隻：** **編輯規則和外觀**可以從清單加規則、條件和動作，也能改名字、外形、顏色、血量和數量，不用碰 JSON。**留住這隻**會把怪物存在這個瀏覽器裡。
- **改數字、換規則順序：** 怪物當場改變行為，正在執行的規則會亮起來。
- **想法更怪就用語言模型：** 把說明複製到任何聊天機器人，再把回答貼回來；也可以用自己的 Anthropic API 金鑰。
- **匯出：** Godot、C#、BehaviorTree.CPP 的 XML 或 JSON。

## 放進你的遊戲 🕹️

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

## 格式 🧩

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

## 驗證過什麼，還沒驗證什麼 ✅

| 部分 | 驗證過 | 還沒驗證 |
| :-- | :-- | :-- |
| Godot 匯出 | 在 Godot 3.5.2 實際跑：20 隻怪物的實戰紀錄加 24 隻隨機怪物，逐個 tick 和沙盒比對 | 在 Godot 4 執行。只用 gdtoolkit 查過語法，`example_enemy.gd` 沒有實際跑過。 |
| C# 匯出 | 在 .NET 10 做同樣的比對，用 C# 9 編譯 | 在 Unity 或 Godot .NET 裡執行 |
| BehaviorTree.CPP 的 XML | 用 XML 解析器讀回，重建成同一棵樹，跑出來的結果也相同 | 用 BehaviorTree.CPP 或 Groot2 載入。葉節點要自己寫。 |
| 用金鑰問模型 | 用假的網路測過請求、錯誤和不合格的回答 | 真的模型。做出來的怪物品質沒有量過。 |
| 頁面 | 在 jsdom 測過操作。在 Linux 的 Chromium 158 也能打開和執行，上面的截圖就是這樣拍的 | 手感。還沒有真人親手試過，手機和電腦瀏覽器都沒有。 |

`npm test` 會把中間那一欄全部跑一遍。沒有裝 `godot3-server`、`gdtoolkit` 或 .NET 10 SDK 時，會跳過 Godot 和 C# 的部分。

## 金鑰和別人寫的內容 🔒

- API 金鑰只放在分頁的記憶體，只會放在請求標頭送到 `api.anthropic.com`。它不會進入儲存空間、網址、匯出檔或錯誤訊息。按一次只送一個請求，不會自動重試。
- 不管是模型、檔案還是人寫的內容，都當成資料來讀。名稱要在清單上，數字要在範圍內，不認得的欄位會被拒絕，也不會當成程式執行。

## 常見問題 🤔

### ❓ 我的句子有一半被跳過

輸入框只認得固定的詞句，下面那一行會標出用到哪些。換簡單一點的說法、在**編輯規則和外觀**補上那條規則，或交給語言模型。

### ❓ 怪物一直撞牆

裡面沒有尋路，速度會直直指向目標。有迷宮的話，請用你自己的導航來帶路。

### ❓ 匯出後的遊戲需要語言模型嗎？

不需要。匯出的是單純的資料，加上一個讀它的小檔案。

## 類似的工具 🧰

- [Beehave](https://github.com/bitbrain/beehave) 和 [LimboAI](https://github.com/limbonaut/limboai) 是 Godot 的完整行為樹系統，有編輯器和除錯工具。想自己拉樹，就用它們。
- [Unity Behavior](https://docs.unity3d.com/Packages/com.unity.behavior@1.0/manual/gen-ai-behavior-graph.html) 能在 Unity 編輯器裡用文字產生分支。
- [LLMUnity](https://github.com/undreamai/LLMUnity) 在遊戲進行時跑語言模型。Goblinc 不會，匯出的只是資料。

## 授權 📝

[MIT](LICENSE)。怪物、名字和圖都是原創。
