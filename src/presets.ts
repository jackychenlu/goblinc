/** Twenty monsters to start from. Each one shows off a different idea. All of them are made up for Goblinc. */
import { parseMonster, type Act, type Check, type Look, type Monster, type Rule } from './monster';
import type { Lang, LeafName } from './leaves';

type Two = [en: string, zh: string];
export interface Preset { id: string; name: Record<Lang, string>; about: Record<Lang, string>; build(lang: Lang): Monster }

const is = (check: LeafName, params: Record<string, number> = {}): Check => ({ check, ...params });
const no = (check: LeafName, params: Record<string, number> = {}): Check => ({ check, not: true, ...params });
const go = (act: LeafName, params: Record<string, number> = {}): Act => ({ act, ...params });
type Draft = { name: Two; when?: Check[]; do: (Act | { pause: number; say?: Two })[]; every?: number; commit?: boolean };
const rule = (name: Two, when: Check[], steps: Draft['do'], more: Partial<Draft> = {}): Draft => ({ name, when, do: steps, ...more });
const wait = (pause: number, say?: Two) => ({ pause, say });

const preset = (id: string, name: Two, about: Two, look: Partial<Look>, body: { health?: number; count?: number }, rules: Draft[]): Preset => ({
  id, name: { en: name[0], zh: name[1] }, about: { en: about[0], zh: about[1] },
  build(lang) {
    const say = (t: Two) => t[lang === 'en' ? 0 : 1];
    return parseMonster({
      goblinc: 1, name: say(name), about: say(about), look, ...body,
      rules: rules.map((r): Partial<Rule> => ({
        ...r, name: say(r.name),
        do: r.do.map((s) => ('pause' in s ? { act: 'pause', seconds: s.pause as number, ...(s.say ? { say: say(s.say as Two) } : {}) } : s as Act)),
      })),
    });
  },
});

export const PRESETS: Preset[] = [
  preset('grub', ['Grub', '抖抖'], ['A coward who throws stones from far away and runs when you come close.', '膽小鬼，離得遠就丟石頭，你一靠近就逃。'],
    { shape: 'blob', color: '#8fb84a', eyes: 2, horns: 2, size: 0.9 }, { health: 48 }, [
      rule(['Too close!', '太近了'], [is('player_within', { range: 3 })], [wait(0.15, ['Eek!', '噫！']), go('flee', { speed: 3.9, range: 5.5 })], { commit: true }),
      rule(['Throw a stone', '丟石頭'], [is('sees_player', { range: 9 })], [go('shoot', { windup: 0.6, damage: 7, speed: 6 })], { every: 1.6, commit: true }),
      rule(['Hang around', '晃來晃去'], [], [go('wander', { speed: 1.2, radius: 2.5 })]),
    ]),
  preset('bonk', ['Bonk', '撞撞'], ['Charges in a straight line, then sits there dizzy.', '直直衝過來，衝完會頭暈。'],
    { shape: 'brick', color: '#d9773f', eyes: 2, horns: 2, size: 1.4 }, { health: 90 }, [
      rule(['Charge', '衝撞'], [is('sees_player', { range: 8 })], [go('dash', { windup: 0.8, seconds: 0.7, speed: 11, damage: 22 }), wait(1.6, ['@_@', '好暈'])], { commit: true }),
      rule(['Graze', '吃草'], [], [go('wander', { speed: 0.9, radius: 2.5 })]),
    ]),
  preset('stoneface', ['Stoneface', '石面'], ['Freezes while you look at it. Creeps up the moment you turn away.', '你看著牠就不動，一轉身牠就靠過來。'],
    { shape: 'egg', color: '#a9b3b5', eyes: 2, size: 1.3 }, { health: 120 }, [
      rule(['Play statue', '裝石像'], [is('player_watching', { cone: 130 })], [wait(0.3)]),
      rule(['Got you', '抓到了'], [is('player_within', { range: 1.3 })], [go('strike', { windup: 0.25, damage: 25, reach: 1.5 })], { every: 1.2 }),
      rule(['Creep closer', '偷偷靠近'], [is('player_within', { range: 11 })], [go('chase', { speed: 3.8, reach: 1.1 })]),
    ]),
  preset('mossback', ['Old Mossback', '老苔'], ['Slow and heavy. Hides behind a rock to heal when it is badly hurt.', '又慢又重，傷重時會躲到石頭後面回血。'],
    { shape: 'brick', color: '#5f8f5a', eyes: 1, horns: 0, size: 1.8 }, { health: 150 }, [
      rule(['Hide and heal', '躲起來回血'], [is('health_below', { percent: 40 }), no('player_within', { range: 1.8 })], [go('hide', { speed: 2.4 }), go('rest', { percent: 12 })]),
      rule(['Slam', '重擊'], [is('player_within', { range: 1.7 })], [go('strike', { windup: 0.9, damage: 34, reach: 1.9 }), wait(0.7)], { commit: true }),
      rule(['Lumber over', '慢慢走來'], [is('sees_player', { range: 8 })], [go('chase', { speed: 1.5, reach: 1.4 })]),
      rule(['Potter about', '隨便走走'], [], [go('wander', { speed: 0.7, radius: 2 })]),
    ]),
  preset('nips', ['The Nips', '咬咬幫'], ['Three of them. They circle you and take turns to bite.', '三隻一群，圍著你轉，輪流衝上來咬。'],
    { shape: 'spike', color: '#c9b23c', eyes: 2, horns: 2, size: 0.7 }, { health: 24, count: 3 }, [
      rule(['Dart in and bite', '衝上去咬'], [is('sees_player', { range: 6 }), is('ally_within', { range: 6 })], [go('chase', { speed: 5, reach: 0.9 }), go('strike', { windup: 0.12, damage: 6, reach: 1.1 }), go('flee', { speed: 4.4, range: 2.8 })], { every: 3, commit: true }),
      rule(['Circle', '繞圈'], [is('sees_player', { range: 9 })], [go('circle', { speed: 2.8, range: 3 })]),
      rule(['Roam', '遊蕩'], [], [go('wander', { speed: 1.6, radius: 3 })]),
    ]),
  preset('fizz', ['Fizz', '滋滋'], ['Runs at you, swells up and bursts.', '衝過來，膨脹，然後爆炸。'],
    { shape: 'drop', color: '#e2574c', eyes: 2, size: 0.9 }, { health: 30, count: 2 }, [
      rule(['Pop', '爆'], [is('player_within', { range: 1.4 })], [go('burst', { windup: 0.7, damage: 40, reach: 2 })], { commit: true }),
      rule(['Run at the hero', '衝向主角'], [is('sees_player', { range: 9 })], [go('chase', { speed: 3.4, reach: 1.2 })]),
      rule(['Simmer', '冒泡'], [], [go('wander', { speed: 1, radius: 2 })]),
    ]),
  preset('tollkeeper', ['Toll Keeper', '收費員'], ['Warns you first. Attacks if you stay, and never strays far from its post.', '先警告你，不走就打，但不會離崗太遠。'],
    { shape: 'brick', color: '#7c6fb0', eyes: 2, horns: 1, size: 1.3 }, { health: 110 }, [
      rule(['Back to my post', '回崗位'], [is('far_from_home', { range: 4 })], [go('go_home', { speed: 3 })], { commit: true }),
      rule(['Whack', '打'], [is('player_within', { range: 1.5 })], [go('strike', { windup: 0.4, damage: 18, reach: 1.7 }), wait(0.4)], { commit: true }),
      rule(['Chase them off', '趕走'], [is('sees_player', { range: 3 })], [go('chase', { speed: 3.2, reach: 1.2 })]),
      rule(['Shout a warning', '喊話警告'], [is('sees_player', { range: 5.5 })], [wait(0.8, ['Pay the toll!', '過路費！'])], { every: 3 }),
      rule(['Stand at my post', '站崗'], [is('far_from_home', { range: 0.5 })], [go('go_home', { speed: 1.8 })]),
    ]),
  preset('spitter', ['Puddle', '水窪'], ['Keeps its distance, circles, and spits.', '保持距離，一邊繞一邊吐口水。'],
    { shape: 'drop', color: '#4aa6a0', eyes: 3, size: 1 }, { health: 54 }, [
      rule(['Spit', '吐口水'], [is('sees_player', { range: 7 })], [go('shoot', { windup: 0.3, damage: 8, speed: 7 })], { every: 1.4, commit: true }),
      rule(['Keep moving', '繞著走'], [is('sees_player', { range: 9 })], [go('circle', { speed: 2.6, range: 4.5 })]),
      rule(['Slosh about', '晃蕩'], [], [go('wander', { speed: 1.1, radius: 3 })]),
    ]),
  preset('snooze', ['Snooze', '呼嚕'], ['Fast asleep. Wake it and you will be sorry.', '睡得很熟，吵醒牠你會後悔。'],
    { shape: 'blob', color: '#6d7fc2', eyes: 2, size: 1.6 }, { health: 100 }, [
      rule(['Smash whoever woke me', '打吵醒我的人'], [is('was_hit', { seconds: 6 }), is('player_within', { range: 1.6 })], [go('strike', { windup: 0.3, damage: 24, reach: 1.8 }), wait(0.25)], { commit: true }),
      rule(['Rage', '抓狂'], [is('was_hit', { seconds: 6 })], [go('chase', { speed: 4.4, reach: 1.3 })]),
      rule(['Back to bed', '回去睡'], [is('far_from_home', { range: 0.5 })], [go('go_home', { speed: 1.4 })]),
      rule(['Sleep', '睡覺'], [], [wait(2.4, ['Zzz', 'Zzz'])]),
    ]),
  preset('peek', ['Peek', '躲貓貓'], ['Hides behind rocks and jumps out when you walk past.', '躲在石頭後面，你經過就跳出來。'],
    { shape: 'wisp', color: '#b26fa8', eyes: 1, size: 0.9 }, { health: 40 }, [
      rule(['Boo!', '嚇！'], [is('player_within', { range: 2.6 })], [go('dash', { windup: 0.2, seconds: 0.35, speed: 10, damage: 14 })], { every: 2.5, commit: true }),
      rule(['Hide again', '再躲起來'], [], [go('hide', { speed: 4 }), wait(0.3)]),
    ]),
  preset('sentry', ['Clank', '鏗鏗'], ['Walks a beat. Chases on sight, searches when it loses you, then goes back to work.', '照路線巡邏，看到就追，跟丟會搜，找不到就回去巡邏。'],
    { shape: 'brick', color: '#8a8f98', eyes: 1, horns: 1, size: 1.1 }, { health: 80 }, [
      rule(['Stab', '刺'], [is('player_within', { range: 1.3 })], [go('strike', { windup: 0.35, damage: 14, reach: 1.5 }), wait(0.3)], { commit: true }),
      rule(['Chase', '追'], [is('sees_player', { range: 6, cone: 110 })], [go('chase', { speed: 3.4, reach: 1.1 })]),
      rule(['Look around', '四處找'], [is('lost_player', { seconds: 5 })], [go('search', { speed: 2.6 }), wait(1, ['Hm?', '人呢？'])]),
      rule(['Walk the beat', '巡邏'], [], [go('patrol', { speed: 1.7, radius: 2.2 })]),
    ]),
  preset('dapple', ['Dapple', '花花'], ['Minds its own business. Fights back only if you hit it.', '不惹事，被打才還手。'],
    { shape: 'egg', color: '#e0a458', eyes: 2, horns: 2, size: 1.2 }, { health: 70 }, [
      rule(['Kick', '踢'], [is('was_hit', { seconds: 4 }), is('player_within', { range: 1.4 })], [go('strike', { windup: 0.25, damage: 12, reach: 1.6 })], { every: 0.9, commit: true }),
      rule(['Get even', '討回來'], [is('was_hit', { seconds: 4 })], [go('chase', { speed: 3.6, reach: 1.2 })]),
      rule(['Nibble grass', '啃草'], [], [go('wander', { speed: 1, radius: 3 })]),
    ]),
  preset('needle', ['Needle', '針針'], ['Darts in, stings once, and is gone before you swing.', '衝進來叮一下，你還沒揮到牠就跑了。'],
    { shape: 'spike', color: '#d0467a', eyes: 2, size: 0.6 }, { health: 24 }, [
      rule(['Sting', '叮'], [is('sees_player', { range: 8 })], [go('chase', { speed: 6, reach: 0.8 }), go('strike', { windup: 0.05, damage: 5, reach: 1 }), go('flee', { speed: 6, range: 4.5 })], { every: 2.2, commit: true }),
      rule(['Buzz around', '嗡嗡飛'], [], [go('circle', { speed: 3.4, range: 5 })]),
    ]),
  preset('stump', ['Stump', '樹樁'], ['Rooted to the spot. Fires three seeds, then has to rest.', '長在原地，連射三顆種子後要休息。'],
    { shape: 'egg', color: '#9a6b43', eyes: 1, horns: 3, size: 1.5 }, { health: 90 }, [
      rule(['Three seeds', '三顆種子'], [is('sees_player', { range: 10 })], [go('shoot', { windup: 0.7, damage: 7, speed: 8 }), go('shoot', { windup: 0.15, damage: 7, speed: 8 }), go('shoot', { windup: 0.15, damage: 7, speed: 8 }), wait(1.5)], { commit: true }),
      rule(['Rustle', '沙沙'], [], [wait(1)]),
    ]),
  preset('ember', ['Ember', '火爆'], ['Calm at first. Below half health it goes wild.', '一開始很冷靜，血量剩一半就發狂。'],
    { shape: 'spike', color: '#ef7b2e', eyes: 2, horns: 2, size: 1.2 }, { health: 100 }, [
      rule(['Wild leap', '亂跳'], [is('health_below', { percent: 50 }), is('sees_player', { range: 7 })], [go('dash', { windup: 0.25, seconds: 0.35, speed: 11, damage: 15 }), wait(0.3)], { commit: true }),
      rule(['Swipe', '抓'], [is('player_within', { range: 1.4 })], [go('strike', { windup: 0.5, damage: 12, reach: 1.6 }), wait(0.6)], { commit: true }),
      rule(['Stroll over', '走過來'], [is('sees_player', { range: 8 })], [go('chase', { speed: 1.8, reach: 1.2 })]),
      rule(['Smoulder', '悶燒'], [], [go('wander', { speed: 0.8, radius: 2 })]),
    ]),
  preset('blush', ['Blush', '臉紅紅'], ['Runs away when you look at it, and follows you when you do not.', '被你看到就逃，你不看就跟著你。'],
    { shape: 'wisp', color: '#f08ba6', eyes: 2, size: 1 }, { health: 40 }, [
      rule(['Too shy', '太害羞'], [is('player_watching', { cone: 100 }), is('player_within', { range: 6 })], [go('flee', { speed: 3.4, range: 6 })]),
      rule(['Say hello', '打招呼'], [is('player_within', { range: 1.8 })], [wait(1.2, ['Hi…', '嗨…'])], { every: 2.5 }),
      rule(['Follow', '跟著'], [is('player_within', { range: 12 })], [go('chase', { speed: 2.4, reach: 1.6 })]),
    ]),
  preset('chums', ['The Chums', '好朋友'], ['Brave together, terrified alone.', '在一起很勇敢，落單就嚇壞。'],
    { shape: 'blob', color: '#58a9d4', eyes: 2, horns: 1, size: 1 }, { health: 40, count: 2 }, [
      rule(['Alone! Run!', '落單了，快逃'], [no('ally_within', { range: 5 }), is('player_within', { range: 6 })], [go('flee', { speed: 3.8, range: 7 })]),
      rule(['Bop', '捶'], [is('player_within', { range: 1.3 })], [go('strike', { windup: 0.35, damage: 10, reach: 1.5 }), wait(0.3)], { commit: true }),
      rule(['Get them!', '上啊'], [is('sees_player', { range: 8 })], [go('chase', { speed: 2.9, reach: 1.1 })]),
      rule(['Stick together', '待在一起'], [], [go('wander', { speed: 1.2, radius: 1.5 })]),
    ]),
  preset('bellow', ['Bellow', '大嗓門'], ['Always yells before it attacks, so listen.', '出手前一定大喊，注意聽。'],
    { shape: 'egg', color: '#3f9e6d', eyes: 2, horns: 0, size: 1.5 }, { health: 90 }, [
      rule(['Yell, then leap', '大喊再撲'], [is('sees_player', { range: 6 })], [wait(0.7, ['RAAH!', '哇啊！']), go('dash', { windup: 0.1, seconds: 0.45, speed: 10, damage: 20 }), wait(0.9)], { every: 3.2, commit: true }),
      rule(['Stomp closer', '踏步靠近'], [is('sees_player', { range: 9 })], [go('chase', { speed: 1.7, reach: 1.8 })]),
      rule(['Hum', '哼歌'], [], [go('wander', { speed: 1, radius: 2 })]),
    ]),
  preset('longshot', ['Longshot', '遠遠'], ['Peeks out from behind a rock for one careful shot, then ducks back.', '從石頭後面探頭，瞄準開一槍再縮回去。'],
    { shape: 'drop', color: '#4b6fae', eyes: 1, size: 1 }, { health: 36 }, [
      rule(['Get off me', '別靠近'], [is('player_within', { range: 2 })], [go('flee', { speed: 4, range: 4.5 })], { commit: true }),
      rule(['Peek and shoot', '探頭開槍'], [no('player_within', { range: 2 })], [go('chase', { speed: 2.4, reach: 7 }), go('shoot', { windup: 0.9, damage: 20, speed: 13 })], { every: 4, commit: true }),
      rule(['Take cover', '找掩護'], [], [go('hide', { speed: 3.4 }), wait(0.2)]),
      rule(['Nowhere to hide', '沒地方躲'], [], [wait(0.5)]),
    ]),
  preset('jig', ['Jig', '跳跳舞'], ['Dances around you and lunges on the beat.', '繞著你跳舞，照著拍子撲過來。'],
    { shape: 'wisp', color: '#efc94c', eyes: 3, size: 1 }, { health: 60 }, [
      rule(['Lunge', '撲'], [is('player_within', { range: 4 })], [go('dash', { windup: 0.18, seconds: 0.3, speed: 11, damage: 10 })], { every: 2, commit: true }),
      rule(['Dance', '跳舞'], [is('player_within', { range: 10 })], [go('circle', { speed: 4.2, range: 2.6 })]),
      rule(['Warm up', '暖身'], [], [go('wander', { speed: 2, radius: 1.5 })]),
    ]),
];
