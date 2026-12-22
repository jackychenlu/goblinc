/**
 * Every condition and action a monster can use.
 * Distances are tiles, speeds are tiles per second, times are seconds, angles are degrees,
 * and health is a percentage. The hero in the sandbox walks at 4.2 tiles per second.
 */
export type Lang = 'en' | 'zh';
export interface Param { min: number; max: number; def: number }
export interface Leaf {
  kind: 'check' | 'act';
  params: Record<string, Param>;
  /** Also takes a short line of text called `say`. */
  text?: boolean;
  /** `{name}` marks where the number goes. */
  label: Record<Lang, string>;
  /** Two or three words for the bubble over the monster's head. */
  short: Record<Lang, string>;
  /** Never finishes by itself, so nothing after it in the same rule can run. */
  endless?: boolean;
  /** Can fail, which lets a lower rule run. */
  canFail?: boolean;
}

const p = (def: number, min: number, max: number): Param => ({ def, min, max });
const check = (en: string, zh: string, params: Record<string, Param>): Leaf =>
  ({ kind: 'check', params, label: { en, zh }, short: { en, zh } });
const act = (short: [string, string], label: [string, string], params: Record<string, Param>, more: Partial<Leaf> = {}): Leaf =>
  ({ kind: 'act', params, label: { en: label[0], zh: label[1] }, short: { en: short[0], zh: short[1] }, ...more });

export const LEAVES = {
  sees_player: check('sees the hero within {range} tiles, in a {cone}° view', '{range} 格內看得到主角，視角 {cone}°', { range: p(7, 0.5, 30), cone: p(360, 10, 360) }),
  lost_player: check('lost sight of the hero less than {seconds} s ago', '跟丟主角還不到 {seconds} 秒', { seconds: p(4, 0.1, 60) }),
  player_within: check('hero is within {range} tiles', '主角在 {range} 格內', { range: p(2, 0.5, 30) }),
  player_watching: check('hero is looking this way, in a {cone}° view', '主角正看著牠，視角 {cone}°', { cone: p(90, 10, 360) }),
  health_below: check('health is below {percent}%', '血量低於 {percent}%', { percent: p(30, 1, 100) }),
  was_hit: check('was hit in the last {seconds} s', '{seconds} 秒內被打過', { seconds: p(1.5, 0.1, 60) }),
  far_from_home: check('is more than {range} tiles from home', '離家超過 {range} 格', { range: p(6, 0.5, 30) }),
  ally_within: check('has a friend within {range} tiles', '{range} 格內有同伴', { range: p(3, 0.5, 30) }),

  wander: act(['wandering', '閒晃'], ['wander around home at speed {speed}, up to {radius} tiles away', '在家附近 {radius} 格內閒晃，速度 {speed}'], { speed: p(1.2, 0.1, 12), radius: p(3, 0.5, 15) }, { endless: true }),
  patrol: act(['patrolling', '巡邏'], ['patrol a square around home at speed {speed}, {radius} tiles out', '繞著家巡邏，離家 {radius} 格，速度 {speed}'], { speed: p(1.6, 0.1, 12), radius: p(2.5, 0.5, 15) }, { endless: true }),
  chase: act(['chasing', '追'], ['chase the hero at speed {speed} until {reach} tiles away', '用速度 {speed} 追主角，追到 {reach} 格內'], { speed: p(3, 0.1, 15), reach: p(1, 0.3, 15) }),
  flee: act(['running away', '逃'], ['run away at speed {speed} until {range} tiles away', '用速度 {speed} 逃跑，逃到 {range} 格外'], { speed: p(3.5, 0.1, 15), range: p(7, 0.5, 30) }),
  circle: act(['circling', '繞圈'], ['circle the hero at speed {speed}, {range} tiles away', '離主角 {range} 格繞圈，速度 {speed}'], { speed: p(2.5, 0.1, 15), range: p(4, 0.5, 15) }, { endless: true }),
  search: act(['searching', '搜索'], ['go to where the hero was last seen at speed {speed}', '用速度 {speed} 走到最後看見主角的地方'], { speed: p(2, 0.1, 15) }, { canFail: true }),
  go_home: act(['going home', '回家'], ['go home at speed {speed}', '用速度 {speed} 回家'], { speed: p(2, 0.1, 15) }),
  hide: act(['hiding', '躲起來'], ['hide behind the nearest cover at speed {speed}', '用速度 {speed} 躲到最近的掩護後面'], { speed: p(3, 0.1, 15) }, { canFail: true }),
  strike: act(['striking', '攻擊'], ['wind up {windup} s, then hit for {damage} within {reach} tiles', '蓄力 {windup} 秒，打 {reach} 格內，傷害 {damage}'], { windup: p(0.4, 0.05, 5), damage: p(10, 0, 100), reach: p(1.3, 0.3, 6) }),
  shoot: act(['shooting', '發射'], ['aim {windup} s, then shoot for {damage} at speed {speed}', '瞄準 {windup} 秒後發射，傷害 {damage}，彈速 {speed}'], { windup: p(0.5, 0.05, 5), damage: p(8, 0, 100), speed: p(7, 0.5, 30) }),
  dash: act(['dashing', '衝刺'], ['wind up {windup} s, then dash {seconds} s at speed {speed}, hitting for {damage}', '蓄力 {windup} 秒，用速度 {speed} 衝 {seconds} 秒，撞到傷害 {damage}'], { windup: p(0.4, 0, 5), seconds: p(0.4, 0.05, 3), speed: p(10, 0.5, 30), damage: p(12, 0, 100) }),
  burst: act(['about to blow', '要爆了'], ['swell for {windup} s, then burst for {damage} within {reach} tiles', '膨脹 {windup} 秒後自爆，{reach} 格內傷害 {damage}'], { windup: p(0.8, 0.05, 5), damage: p(35, 0, 100), reach: p(2.2, 0.3, 8) }),
  rest: act(['healing', '回血'], ['stand still and heal {percent}% a second', '站著回血，每秒 {percent}%'], { percent: p(10, 0.1, 100) }),
  pause: act(['waiting', '停一下'], ['stand still for {seconds} s', '站著不動 {seconds} 秒'], { seconds: p(1, 0.05, 60) }, { text: true }),
} satisfies Record<string, Leaf>;

export type LeafName = keyof typeof LEAVES;
export const leaf = (name: string): Leaf => (LEAVES as Record<string, Leaf>)[name];
export const names = (kind: Leaf['kind']) => (Object.keys(LEAVES) as LeafName[]).filter((n) => leaf(n).kind === kind);
