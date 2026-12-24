import type { Lang } from './leaves';
import type { Target } from './export';
import type { SHAPES } from './monster';

export const WORDS = {
  en: {
    tagline: 'Say what the monster does. Watch it do it.',
    askLabel: 'Describe a monster', make: 'Make it',
    hit: 'Hit', auto: 'The hero is on autopilot. Drag in the arena to take over.', yours: 'You are the hero. Drag to walk, tap or press Hit to swing.',
    pause: 'Pause', play: 'Play', undo: 'Undo',
    rulesHint: 'The first rule that fits wins, over and over. Change a number and it counts at once.',
    when: 'When', always: 'Otherwise', and: 'and', not: 'not:', then: 'Then', every: 'At most once every {seconds} s', commit: 'Finishes once started',
    up: 'Move up', remove: 'Remove', never: 'Never runs, because “{by}” always goes first.', afterEndless: 'The steps after “{by}” never run, because it does not end.',
    edit: 'Edit rules and looks', addRule: '+ Add a rule', newRule: 'New rule', addWhen: '+ add a condition…', addDo: '+ add an action…', flip: 'Turn into the opposite',
    ruleName: 'Rule name', sayWhat: 'What it says', limit: 'limit how often', finish: 'finish once started', earlier: 'Do it earlier',
    bodyName: 'Name', shape: 'Shape', color: 'Color', size: 'Size', eyes: 'Eyes', horns: 'Horns', health: 'Health', count: 'How many',
    keep: 'Keep this one', kept: 'Kept below.', keptFail: 'This browser would not keep it. Copy the Goblinc JSON instead.', mine: 'Your monsters', forget: 'Remove {name}',
    zoo: 'Twenty to start from',
    take: 'Take it home', takeWhy: 'The runtime works out the moves. Your game tells it where everyone is and applies the speed and hits it answers with.',
    copy: 'Copy', copied: 'Copied', copyFail: 'Could not copy. Select the text instead.', download: 'Download',
    smart: 'For wilder ideas, use a language model',
    smartWhy: 'The box at the top only knows a fixed list of phrases. A model understands more. Its answer is checked before it runs, and it can only pick from the actions on this page.',
    chatTitle: 'With any chatbot, no key',
    chat1: 'Copy the instructions with your sentence in them.', copyPrompt: 'Copy instructions', chat2: 'Paste them into a chatbot you already use.', chat3: 'Paste its answer here.', load: 'Load it',
    ownTitle: 'With your own Anthropic API key',
    ownWhy: 'Uses the sentence at the top. The request goes from your browser straight to Anthropic, and the cost is on your account. The key stays in this tab’s memory and is gone when you reload.',
    ownKey: 'API key', ownModels: 'List my models', ownModel: 'Model', ownAsk: 'Ask the model', asking: 'Asking…', pickFirst: 'List your models first.', needKey: 'Type a key first.', needSentence: 'Describe a monster at the top first.', done: 'Done. Look at the arena.',
    foot: 'Goblinc is open source under the MIT license. The monsters and drawings are original.',
    heard: 'Understood', missed: 'Skipped', lost: 'None of those words are on my list. Try words like shy, throws, charges, hides or patrols, or use a model below.',
    broken: 'That does not work yet:',
  },
  zh: {
    tagline: '說牠會做什麼，馬上看牠做。',
    askLabel: '描述一隻怪物', make: '做出來',
    hit: '揮劍', auto: '主角自動示範中，在場地上拖曳就換你控制。', yours: '現在你是主角：拖曳走路，點一下或按「揮劍」攻擊。',
    pause: '暫停', play: '繼續', undo: '復原',
    rulesHint: '由上往下，第一條符合的規則先做，而且隨時重新判斷。改數字馬上生效。',
    when: '當', always: '其他時候', and: '而且', not: '不是：', then: '就', every: '最多每 {seconds} 秒一次', commit: '開始了就做完',
    up: '往上移', remove: '刪除', never: '永遠輪不到，因為「{by}」一定先做。', afterEndless: '「{by}」不會結束，後面的步驟做不到。',
    edit: '編輯規則和外觀', addRule: '＋ 加一條規則', newRule: '新規則', addWhen: '＋ 加條件…', addDo: '＋ 加動作…', flip: '改成相反',
    ruleName: '規則名稱', sayWhat: '喊什麼', limit: '限制多久一次', finish: '開始了就做完', earlier: '提前做',
    bodyName: '名字', shape: '外形', color: '顏色', size: '大小', eyes: '眼睛', horns: '角', health: '血量', count: '幾隻',
    keep: '留住這隻', kept: '放在下面了。', keptFail: '這個瀏覽器存不下來，請改用複製 Goblinc JSON。', mine: '你的怪物', forget: '移除 {name}',
    zoo: '20 隻現成怪物',
    take: '帶回你的遊戲', takeWhy: '執行檔會算出怪物想怎麼動。你的遊戲只要告訴它大家在哪裡，再套用它回答的速度和攻擊。',
    copy: '複製', copied: '已複製', copyFail: '沒辦法複製，請自己選取文字。', download: '下載',
    smart: '想法更怪？交給語言模型',
    smartWhy: '最上面的輸入框只認得固定的詞，模型懂得比較多。它的回答會先檢查才執行，而且只能用這頁有的動作。',
    chatTitle: '用任何聊天機器人，不用金鑰',
    chat1: '複製說明，裡面已經放好你的描述。', copyPrompt: '複製說明', chat2: '貼到你平常用的聊天機器人。', chat3: '把它的回答貼回這裡。', load: '載入',
    ownTitle: '用你自己的 Anthropic API 金鑰',
    ownWhy: '會用最上面的描述。請求從你的瀏覽器直接送到 Anthropic，費用算在你的帳戶。金鑰只放在這個分頁的記憶體，重新整理就沒了。',
    ownKey: 'API 金鑰', ownModels: '列出我能用的模型', ownModel: '模型', ownAsk: '問模型', asking: '詢問中…', pickFirst: '先列出能用的模型。', needKey: '先輸入金鑰。', needSentence: '先在最上面描述一隻怪物。', done: '好了，看看場地。',
    foot: 'Goblinc 用 MIT 授權開源，怪物和圖都是原創。',
    heard: '聽懂了', missed: '跳過了', lost: '這句話裡沒有我認得的詞。試試膽小、丟石頭、衝撞、躲起來、巡邏，或用下面的模型。',
    broken: '這樣還不行：',
  },
} satisfies Record<Lang, Record<string, string>>;

export const SHAPE_NAMES: Record<Lang, Record<(typeof SHAPES)[number], string>> = {
  en: { blob: 'blob', egg: 'egg', spike: 'spike', brick: 'brick', wisp: 'wisp', drop: 'drop' },
  zh: { blob: '軟團', egg: '蛋', spike: '尖刺', brick: '方磚', wisp: '鬼火', drop: '水滴' },
};

export const IDEAS: Record<Lang, string[]> = {
  en: ['A shy goblin that throws stones and runs away when hurt', 'A huge slow troll that hides to heal when it is wounded', 'A statue that only moves when you look away', 'Three tiny wolves that circle you, then pounce', 'A sleeping bear that chases you if you hit it', 'A guard that patrols, yells and charges, and never runs away'],
  zh: ['膽小的哥布林，會丟石頭，受傷就逃跑', '巨大又慢的石頭人，受傷會躲起來回血', '你不看牠的時候才會靠近的雕像', '三隻小型的狼，繞著你轉，然後撲過來', '睡著的熊，被打才還手，會一直追你', '會巡邏的守衛，先大喊再衝撞，絕不逃跑'],
};

export const TARGET_NAMES: Record<Target, string> = { godot: 'Godot', csharp: 'C# / Unity', xml: 'BehaviorTree.CPP', json: 'Goblinc JSON' };
/** What was checked for each export, in the open. */
export const TARGET_NOTES: Record<Lang, Record<Target, string>> = {
  en: {
    godot: 'Put the three files in one folder. Exports were played in Godot 3.5.2 and match this sandbox. For Godot 4 only the syntax was checked.',
    csharp: 'Both files are plain C# with no engine types. Exports were run on .NET 10 and match this sandbox. They have not been run inside Unity.',
    xml: 'Holds the tree, not the moves: you write the leaf nodes. The XML was read back and matches, but it has not been loaded in BehaviorTree.CPP or Groot2.',
    json: 'The format this page reads. Paste it back further down to carry on later.',
  },
  zh: {
    godot: '三個檔案放在同一個資料夾。匯出檔在 Godot 3.5.2 實際跑過，行為和這個沙盒一致。Godot 4 只檢查過語法。',
    csharp: '兩個檔案都是純 C#，沒有用到引擎的型別。匯出檔在 .NET 10 實際跑過，行為和這個沙盒一致。還沒在 Unity 裡跑過。',
    xml: '只有樹，沒有動作：葉節點要自己寫。XML 讀回來比對過，內容一致，但還沒用 BehaviorTree.CPP 或 Groot2 開過。',
    json: '這個頁面讀得懂的格式，貼到下面就能接著改。',
  },
};
