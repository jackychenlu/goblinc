/**
 * Turns a sentence into a monster with a fixed list of phrases, in English and Chinese.
 * There is no model in here, so it is free, instant and always gives the same answer. It also
 * misses a lot, and says so: `ignored` holds the words it could not use.
 */
import type { Lang } from './leaves';
import { SHAPES, parseMonster, type Act, type Check, type Monster, type Rule } from './monster';

interface Trait { id: string; means: [en: string, zh: string]; en: RegExp; zh: RegExp }
const t = (id: string, en: string, zh: string, reEn: RegExp, reZh: RegExp): Trait => ({ id, means: [en, zh], en: reEn, zh: reZh });

const HURT = '(?:hurt|wounded|injured|low|weak(?:ened)?|dying|damaged|bleeding)';
const HURT_ZH = '(?:受傷|受重傷|殘血|快死|血量?低|血少|沒血)';
/** Order matters: a longer idea claims its words before a shorter one can. */
const TRAITS: Trait[] = [
  t('hideHurt', 'hides to heal when hurt', '受傷就躲起來回血', new RegExp(`\\bhid(?:e|es|ing)\\b[^,.;]{0,18}\\b(?:when|if|once|after)\\b[^,.;]{0,12}\\b${HURT}\\b|\\b(?:when|if|once)\\b[^,.;]{0,12}\\b${HURT}\\b[^.;]{0,16}\\bhid(?:e|es)\\b`), new RegExp(`${HURT_ZH}[^。；]{0,6}(?:躲|藏)起?來?`)),
  t('rageHurt', 'goes wild when hurt', '受傷就發狂', new RegExp(`\\b(?:rages?|berserk|enraged|furious|wild|angry|faster)\\b[^,.;]{0,18}\\b${HURT}\\b|\\b${HURT}\\b[^.;]{0,18}\\b(?:rages?|berserk|enraged|furious|wild|angry|faster)\\b`), new RegExp(`${HURT_ZH}[^。；]{0,6}(?:暴走|發狂|抓狂|生氣|狂暴|變快|發飆)`)),
  t('fleeHurt', 'runs away when hurt', '受傷就逃', new RegExp(`\\b(?:runs?(?: away)?|flees?|escapes?|retreats?|backs? off)\\b[^,.;]{0,18}\\b(?:when|if|once|after)\\b[^,.;]{0,12}\\b${HURT}\\b|\\b(?:when|if|once)\\b[^,.;]{0,12}\\b${HURT}\\b[^.;]{0,16}\\b(?:runs?(?: away)?|flees?|escapes?|retreats?)\\b`), new RegExp(`${HURT_ZH}[^。；]{0,6}(?:逃跑|逃走|逃|跑掉|跑|撤退)`)),
  t('fleeLook', 'runs when you look at it', '被看到就逃', /\b(?:runs?(?: away)?|flees?|hides?)\b[^,.;]{0,14}\b(?:when|if)\b[^,.;]{0,14}\blook(?:ed)?(?: at)?\b/, /被(?:你|玩家|主角)?看(?:到|見)?[^。；]{0,3}(?:逃跑|逃走|逃|跑)/),
  t('statue', 'only moves when you look away', '你不看牠才動', /\b(?:only )?(?:moves?|creeps?|sneaks?|comes?|attacks?)?[^,.;]{0,16}\b(?:when|while|if)\b[^,.;]{0,10}(?:look(?:ing)? away|turn(?:ed)?(?: away| around| your back)|(?:not|n't|n’t|stop) look(?:ing)?|back is turned)|\b(?:freezes?|stands? still)\b[^,.;]{0,24}\b(?:look(?:ed)?(?: at)?|watch(?:ed)?|see)\b|\bstatue\b/, /(?:你|玩家|主角)?(?:轉身|背對|不看|沒看|沒在看|移開視線)[^，。；]{0,6}(?:動|靠近|過來|攻擊)?|(?:被看|看著|盯著)[^。；]{0,5}(?:不動|停住|定住|停下來?)|石像|雕像/),
  t('hitRun', 'hits and runs', '打了就跑', /\bhits?[- ]and[- ]runs?\b|\bdarts? in\b(?:[^,.;]{0,12}\bout\b)?/, /打(?:了|完)就跑|咬(?:了|完)就跑|打帶跑/),
  t('provoked', 'fights back only if you hit it', '被打才還手', /\b(?:only|until|unless|if|when)\b[^,.;]{0,24}\b(?:attacked|provoked|hit|punched|hurt first)\b|\bfights? back\b|\bneutral\b/, /(?:被打|被攻擊|被惹|惹牠|打牠)[^，。；]{0,2}(?:才|就)[^，。；]{0,2}(?:還手|反擊|攻擊|打|生氣)?|還手|反擊|中立/),
  t('peaceful', 'never attacks', '不攻擊', /\b(?:peaceful|harmless|gentle|friendly|pacifist)\b/, /和平|溫和|溫馴|友善|無害/),
  t('pack', 'brave only with friends around', '有同伴才勇敢', /\b(?:in )?(?:packs?|groups?|swarms?|gangs?)\b|\bwith (?:its |their )?friends\b|\b(?:afraid|scared) (?:when )?alone\b/, /成群(?:結隊)?|結伴|一群|同伴|落單[^，。；]{0,4}(?:怕|逃|跑)?/),
  t('asleep', 'sleeps until you wake it', '睡到被吵醒', /\b(?:sleeps?|asleep|sleepy|sleeping|naps?|dozing)\b|\buntil (?:you )?(?:wake|woken)\b/, /睡著|睡覺|睡|打瞌睡|吵醒/),
  t('guard', 'guards one spot', '守著一個地方', /\b(?:guards?|guarding|defends?|protects?|territorial)\b|\b(?:goes|returns?|comes) (?:back )?home\b/, /守護|守衛|看守|守著|守|地盤|保護|不會?離開/),
  t('patrol', 'patrols', '巡邏', /\bpatrol(?:s|ling)?\b|\bwalks? (?:a|its) (?:beat|route)\b/, /巡邏|巡視|來回走/),
  t('burst', 'blows itself up', '自爆', /\b(?:explodes?|exploding|kamikaze|blows? (?:itself )?up|bursts?|bomb)\b/, /自爆|爆炸|炸|爆/),
  t('shoot', 'attacks from afar', '遠距離攻擊', /\b(?:throws?|throwing|shoots?|shooting|spits?|fires?|hurls?|snipes?|ranged|archer|sniper|arrows?|stones?|rocks?)\b/, /丟(?:石頭|東西)?|投擲|射擊|射箭|射|吐(?:口水|火)?|遠程|遠距離?|開槍|弓箭/),
  t('dash', 'charges at you', '衝撞', /\b(?:charges?|charging|dash(?:es)?|leaps?|pounces?|rams?|lunges?|jumps? at)\b/, /衝撞|衝刺|猛衝|撲過來|撲|撞|跳過來/),
  t('circle', 'keeps its distance and circles', '保持距離繞圈', /\b(?:circles?|circling|orbits?|kites?|keeps? (?:its |their )?distance|dances? around)\b/, /繞著?(?:你|圈|主角|玩家)?轉?|轉圈|保持距離|風箏/),
  t('hide', 'hides behind cover', '躲在掩護後面', /\b(?:hides?|hiding|lurks?|lurking|ambush(?:es)?|sneaks?|sneaky)\b/, /躲(?:在|起來)?(?:石頭|牆|掩護)?(?:後面)?|藏|埋伏|偷襲|潛伏/),
  t('coward', 'runs when you get close', '你靠近就逃', /\b(?:cowardly|cowards?|timid|shy|scared|afraid|fearful|nervous|skittish)\b|\b(?:runs? away|flees?|escapes?|keeps? away)\b(?:[^,.;]{0,12}\b(?:close|near|approach)\w*)?/, /(?:看到|見到|遇到)[^，。；]{0,3}就(?:逃跑|逃走|逃|跑)|膽小鬼?|害羞|怕(?:你|人|生)?|害怕|靠近[^，。；]{0,2}(?:逃跑|逃走|逃|跑)|逃跑|逃走|逃/),
  t('search', 'looks for you when it loses you', '跟丟會找你', /\b(?:search(?:es)?|tracks?|hunts?|looks? for (?:you|the hero)|investigates?)\b/, /搜索|搜尋|找你|追蹤|狩獵/),
  t('heal', 'heals itself', '會回血', /\b(?:heals?|healing|regenerat\w+|recovers?)\b/, /回血|恢復|再生|補血|自癒/),
  t('shout', 'yells first', '先大喊', /\b(?:shouts?|yells?|screams?|roars?|warns?|growls?|howls?)\b/, /大喊|大叫|吼叫?|尖叫|警告|咆哮|喊/),
  t('melee', 'hits up close', '近身打', /\b(?:bites?|biting|hits?|punch(?:es)?|smash(?:es)?|slams?|stabs?|slash(?:es)?|claws?|swords?|clubs?|melee|attacks?|kicks?|stings?)\b/, /咬|打|砍|揍|捶|重擊|近戰|攻擊|抓|刺|踢|叮/),
  t('chase', 'comes after you', '會追你', /\b(?:chas(?:es?|ing)|follows?|pursues?|runs? (?:at|after|towards?)|comes? (?:at|after)|aggressive|angry|creeps?|goes? (?:wild|berserk|mad)|rages?|berserk)\b/, /追|跟著?|衝過來|衝|跑過來|靠近|過來|兇|凶/),
  t('wander', 'wanders about', '到處晃', /\b(?:wanders?|wandering|roams?|strolls?|grazes?)\b/, /閒晃|遊蕩|散步|到處走|晃來晃去|吃草/),
  t('fast', 'fast', '快', /\b(?:very |really )?(?:fast|quick|speedy|swift|agile|nimble)\b/, /很?(?:快|敏捷|靈活)/),
  t('slow', 'slow', '慢', /\b(?:very |really )?(?:slow(?:ly)?|sluggish|lumbering|heavy)\b/, /很?(?:慢吞吞|緩慢|慢|笨重)/),
  t('big', 'big', '大隻', /\b(?:big|huge|giant|large|massive|enormous)\b/, /巨大|巨型|高大|大隻|大型|巨/),
  t('small', 'small', '小隻', /\b(?:small|tiny|little|mini)\b/, /小隻|迷你|嬌小|小小的?|小型/),
  t('tough', 'takes a lot of hits', '耐打', /\b(?:tough|armou?red|tanky|sturdy|thick[- ]skinned)\b/, /耐打|皮厚|血(?:很)?厚|硬|裝甲/),
  t('frail', 'goes down easily', '一碰就倒', /\b(?:fragile|frail|squishy|delicate)\b/, /脆弱|很?脆|虛弱/),
  t('strong', 'hits hard', '很痛', /\b(?:strong|powerful|deadly|brutal|hard)\b/, /強壯|很?強|很?痛|力氣大|致命/),
  t('blind', 'sees badly', '眼睛不好', /\b(?:blind|short[- ]sighted|bad eyes(?:ight)?|poor eyesight)\b/, /眼睛不好|近視|瞎|看不清楚?/),
  t('keen', 'sees far', '眼睛很尖', /\b(?:sharp|keen)[- ]?(?:eyes|eyed|sighted)\b|\beagle[- ]eyed\b/, /眼尖|眼睛很?尖|視力好|看得很?遠/),
];

const COUNTS: [RegExp, number][] = [[/\b(?:two|pair of|twins?)\b|兩隻|雙胞胎|一對/, 2], [/\b(?:three|trio)\b|三隻/, 3], [/\bfour\b|四隻/, 4]];
const COLORS: [RegExp, string][] = [
  [/\bred\b|紅色?/, '#d9483b'], [/\borange\b|橘色?|橙色?/, '#e8862e'], [/\byellow\b|黃色?/, '#e6c23a'], [/\bgreen\b|綠色?/, '#6fae4a'],
  [/\bblue\b|藍色?/, '#4a86c9'], [/\bpurple\b|紫色?/, '#8a63b8'], [/\bpink\b|粉紅色?/, '#ee8aa8'], [/\bwhite\b|白色?/, '#e9e6dc'], [/\bblack\b|黑色?/, '#45434d'], [/\bbrown\b|棕色?|咖啡色/, '#94653c'],
];
/** Words that carry no behavior, so nobody needs to hear that they were skipped. */
const FILLER = /\b(?:a|an|the|it|its|it's|is|are|be|and|or|but|then|that|which|who|when|while|if|with|of|to|at|in|on|from|for|by|you|your|you're|hero|player|monster|creature|enemy|will|would|always|very|really|just|also|has|have|goblins?|away|close|near|up|back|very|they|their|them|gets?|you’re|it’s)\b|怪物|怪獸|敵人|哥布林|主角|玩家|牠|他|你|會|就|的|了|很|一隻|一個|一|隻|個|時候|時|當|如果|然後|而且|但是|但|和|跟|才|在|是|有|又|也|都|到|來|去|後|先|再|把|被|讓|看|見|得|著|起/g;

export interface Reading { monster: Monster; understood: { words: string; means: string }[]; ignored: string[] }

export function understand(sentence: string, lang: Lang): Reading | null {
  const source = sentence.slice(0, 400);
  let rest = source.toLowerCase();
  const on = new Set<string>(), understood: Reading['understood'] = [];
  const L = lang === 'en' ? 0 : 1;
  const claim = (re: RegExp): { words: string; no: boolean } | null => {
    const m = re.exec(rest);
    if (!m || !m[0].trim()) return null;
    const before = rest.slice(0, m.index);
    const neg = /(?:\b(?:never|not|no|without|won't|won’t|doesn't|doesn’t|don't|don’t|can't|can’t|cannot)\s+(?:\w+\s+)?|不會|絕不|從不|不|沒有|別)$/.exec(before);
    const from = neg ? neg.index : m.index, to = m.index + m[0].length;
    rest = rest.slice(0, from) + '\u0001'.repeat(to - from) + rest.slice(to);
    return { words: source.slice(from, to).trim(), no: !!neg };
  };
  for (const trait of TRAITS) {
    for (let guard = 0; guard < 5; guard++) {
      const hit = claim(trait.en) ?? claim(trait.zh);
      if (!hit) break;
      const denied = hit.no && trait.id !== 'chase';
      if (!denied) on.add(trait.id);
      if (hit.no && (trait.id === 'melee' || trait.id === 'chase')) on.add(trait.id === 'melee' ? 'peaceful' : 'still');
      const means = trait.means[L];
      understood.push({ words: hit.words, means: hit.no ? (L ? `不：${means}` : `not: ${means}`) : means });
    }
  }
  let count = 0, color = '';
  for (const [re, n] of COUNTS) { const c = !count && claim(re); if (c) { count = n; understood.push({ words: c.words, means: `× ${n}` }); } }
  for (const [re, hex] of COLORS) { const c = !color && claim(re); if (c) { color = hex; understood.push({ words: c.words, means: hex }); } }
  if (!on.size) return null;

  const ignored = rest.replace(FILLER, ' ').split(/[^\p{L}\p{N}'’-]+/u).filter((w) => (/\p{Script=Han}/u.test(w) ? w.length > 1 : w.length > 2));
  return { monster: build(on, sentence, count, color, lang), understood, ignored: [...new Set(ignored)].slice(0, 12) };
}

function build(on: Set<string>, sentence: string, count: number, color: string, lang: Lang): Monster {
  const has = (...ids: string[]) => ids.some((i) => on.has(i));
  const say = (en: string, zh: string) => (lang === 'en' ? en : zh);
  const pace = has('fast') ? 1.4 : has('slow') ? 0.6 : 1, force = has('strong') ? 1.7 : 1;
  const sight = has('blind') ? 3 : has('keen') ? 12 : 8;
  const v = (n: number) => Math.round(n * pace * 100) / 100, hurt = (n: number) => Math.round(n * force);
  const rules: Partial<Rule>[] = [];
  const add = (en: string, zh: string, when: Check[], steps: Act[], more: Partial<Rule> = {}) => rules.push({ name: say(en, zh), when, do: steps, ...more });
  const check = (name: Check['check'], params: Record<string, number> = {}): Check => ({ check: name, ...params });
  const act = (name: Act['act'], params: Record<string, number> = {}): Act => ({ act: name, ...params });
  const strike = act('strike', { windup: 0.35, damage: hurt(12), reach: 1.5 }), breath = act('pause', { seconds: 0.35 });

  const woken = has('asleep', 'provoked');
  const angry: Check = woken ? check('was_hit', { seconds: 6 }) : check('sees_player', { range: sight });
  const fights = has('shoot', 'dash', 'burst', 'melee', 'hitRun', 'statue', 'rageHurt') || (!has('peaceful', 'coward', 'fleeLook', 'hide') && (woken || has('chase', 'pack', 'guard', 'patrol', 'search', 'circle', 'shout', 'fast', 'slow', 'big', 'small', 'tough', 'frail', 'strong', 'blind', 'keen', 'fleeHurt', 'hideHurt', 'heal')));
  const calm = has('peaceful') || !(fights || has('hide'));
  const melee = !calm && (has('melee', 'statue') || !has('shoot', 'dash', 'burst', 'hitRun', 'hide'));

  if (has('guard')) add('Back to my post', '回崗位', [check('far_from_home', { range: 4.5 })], [act('go_home', { speed: v(3) })], { commit: true });
  if (has('hideHurt')) add('Hide and heal', '躲起來回血', [check('health_below', { percent: 40 }), { ...check('player_within', { range: 1.5 }), not: true }], [act('hide', { speed: v(3.4) }), act('rest', { percent: 10 })]);
  if (has('fleeHurt')) add('Hurt! Run!', '受傷了，快逃', [check('health_below', { percent: 40 })], [act('flee', { speed: v(3.6), range: 8 })]);
  if (has('heal') && !has('hideHurt')) add('Heal up', '回血', [check('health_below', { percent: 60 }), { ...check('player_within', { range: 4 }), not: true }], [act('rest', { percent: 10 })]);
  if (has('fleeLook')) add('Do not look at me', '別看我', [check('player_watching', { cone: 100 }), check('player_within', { range: 7 })], [act('flee', { speed: v(3.6), range: 7 })]);
  if (has('statue')) add('Freeze', '不動', [check('player_watching', { cone: 130 })], [act('pause', { seconds: 0.3 })]);
  if (has('pack')) add('Alone! Run!', '落單了，快逃', [{ ...check('ally_within', { range: 6 }), not: true }, check('player_within', { range: 6 })], [act('flee', { speed: v(3.6), range: 7 })]);
  if (has('coward')) add('Too close!', '太近了', [check('player_within', { range: 3 })], [act('flee', { speed: v(3.8), range: 6 })], { commit: true });
  if (has('peaceful')) add('Leave me alone', '別打我', [check('was_hit', { seconds: 4 })], [act('flee', { speed: v(3.4), range: 8 })]);

  if (!calm) {
    if (has('burst')) add('Pop', '爆', [...(woken ? [angry] : []), check('player_within', { range: 1.5 })], [act('burst', { windup: 0.7, damage: hurt(35), reach: 2.1 })], { commit: true });
    if (has('rageHurt')) add('Go wild', '發狂', [check('health_below', { percent: 50 }), check('sees_player', { range: sight })], [act('dash', { windup: 0.25, seconds: 0.35, speed: v(10), damage: hurt(14) }), act('pause', { seconds: 0.3 })], { commit: true });
    if (has('dash')) add('Charge', '衝撞', [angry, ...(woken ? [check('player_within', { range: 6 })] : [])], [...(has('shout') ? [shoutStep(say)] : []), act('dash', { windup: has('shout') ? 0.15 : 0.5, seconds: 0.5, speed: v(10), damage: hurt(18) }), act('pause', { seconds: 0.8 })], { every: 2.4, commit: true });
    else if (has('shout')) add('Yell first', '先大喊', [angry], [shoutStep(say)], { every: 5, commit: true });
    if (has('hitRun')) add('Hit and run', '打了就跑', [angry], [act('chase', { speed: v(5), reach: 0.9 }), act('strike', { windup: 0.1, damage: hurt(8), reach: 1.2 }), act('flee', { speed: v(5), range: 4 })], { every: 2.6, commit: true });
    if (melee) add('Hit', '打', [...(woken ? [angry] : []), check('player_within', { range: 1.4 })], [strike, breath], { commit: true });
    if (has('shoot')) add('Shoot', '發射', [angry], [act('shoot', { windup: 0.5, damage: hurt(8), speed: 7 })], { every: 1.6, commit: true });
    if (has('hide')) {
      if (!has('shoot', 'dash', 'burst', 'melee', 'hitRun')) add('Jump out', '跳出來', [check('player_within', { range: 2.8 })], [act('dash', { windup: 0.2, seconds: 0.35, speed: v(10), damage: hurt(14) })], { every: 2.5, commit: true });
      add('Hide', '躲起來', [], [act('hide', { speed: v(3.6) }), act('pause', { seconds: 0.3 })]);
    } else if (has('circle')) add('Circle', '繞圈', [angry], [act('circle', { speed: v(2.7), range: has('shoot') ? 4.5 : 2.8 })]);
    else if (!has('still') && (melee || has('burst', 'dash', 'hitRun', 'chase'))) add('Come closer', '靠近', [has('statue') ? check('player_within', { range: 12 }) : angry], [act('chase', { speed: v(has('statue') ? 3.8 : 3), reach: 1.2 })]);
    else if (has('shoot') && !has('coward', 'still')) add('Get in range', '走進射程', [angry], [act('chase', { speed: v(2.4), reach: 5 })]);
  } else if (has('hide')) add('Hide', '躲起來', [], [act('hide', { speed: v(3.6) }), act('pause', { seconds: 0.3 })]);
  else if (has('chase')) add('Follow', '跟著', [check('sees_player', { range: sight })], [act('chase', { speed: v(2.4), reach: 1.8 })]);
  else if (has('circle')) add('Circle', '繞圈', [check('sees_player', { range: sight })], [act('circle', { speed: v(2.7), range: 3.5 })]);

  if (has('search')) add('Look for you', '找你', [check('lost_player', { seconds: 6 })], [act('search', { speed: v(2.4) })]);
  if (has('asleep')) {
    add('Back to bed', '回去睡', [check('far_from_home', { range: 0.5 })], [act('go_home', { speed: v(1.6) })]);
    add('Sleep', '睡覺', [], [{ act: 'pause', seconds: 2.4, say: 'Zzz' }]);
  } else if (has('patrol')) add('Patrol', '巡邏', [], [act('patrol', { speed: v(1.7), radius: 2.3 })]);
  else if (has('guard')) add('Stand at my post', '站崗', [check('far_from_home', { range: 0.5 })], [act('go_home', { speed: v(1.8) })]);
  else if (!has('still')) add('Wander', '閒晃', [], [act('wander', { speed: v(1.2), radius: 2.5 })]);
  if (!rules.length) add('Stand still', '站著', [], [act('pause', { seconds: 1 })]);

  let h = 7;
  for (const c of sentence) h = (h * 31 + c.codePointAt(0)!) % 99991;
  const palette = ['#8fb84a', '#d9773f', '#58a9d4', '#b26fa8', '#e0a458', '#3f9e6d', '#d0467a', '#7c6fb0'];
  return parseMonster({
    goblinc: 1, name: nameOf(sentence, lang), about: sentence.trim().slice(0, 200),
    look: { shape: SHAPES[h % SHAPES.length], color: color || palette[(h >> 3) % palette.length], size: has('big') ? 1.8 : has('small') ? 0.65 : 1, eyes: 1 + (h % 3), horns: (h >> 5) % 3 },
    health: has('tough') ? 140 : has('frail') ? 24 : has('big') ? 100 : has('small') ? 36 : 60,
    count: count || (has('pack') ? 3 : 1),
    rules,
  });
}

const shoutStep = (say: (en: string, zh: string) => string): Act => ({ act: 'pause', seconds: 0.6, say: say('RAAH!', '哇啊！') });

function nameOf(sentence: string, lang: Lang): string {
  const en = /^\s*(?:an?|the|two|three|four)?\s*([A-Za-z][A-Za-z' -]{1,40}?)\s+(?:that|who|which|with|and|runs|hides|sleeps|throws|shoots|charges|circles|is)\b|^\s*(?:an?|the)\s+([A-Za-z][A-Za-z' -]{1,40}?)\s*(?:[,.]|$)/i.exec(sentence)?.slice(1).find(Boolean);
  if (en && !/^(?:it|he|she|they|that|this)\b/i.test(en)) { const w = en.trim().split(/\s+/).slice(-3).join(' '); return w[0].toUpperCase() + w.slice(1); }
  const zh = /^\s*(?:一隻|一個|兩隻|三隻|四隻)?([\p{Script=Han}]{2,8}?)(?:[，,。：:]|會|很|$)/u.exec(sentence)?.[1];
  if (zh && !/^[你牠它他會看被不]/.test(zh)) return zh;
  return (lang === 'en' ? 'New monster' : '新怪物');
}
