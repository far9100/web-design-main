/* ============================================================
   七聖召喚：事件骰子的裝備貼紙（2026-11-06 使用者訂的）——共用的小工具和狀態
   武器在 weapons.js、聖遺物在 artifacts.js（defineEquip，js/tcg/engine.js）；天賦之後做。
   名稱、圖照官方 wiki（tools/fetch-equipment.py；原文在 docs/equipment-wiki.json），效果改寫成這個遊戲的規則：
     · 生成「萬能元素」→ 獲得 6 點的骰子；「此角色類型」「X元素」的元素骰 → 隨機 4～6 點；「隨機類型」→ 1～6 點
     · 「少花費1個X元素」：所附屬角色是 X 元素角色時才有效，少花費 1 個骰子（點數門檻也少一顆元素骰，q.reduceElement）；
       「少花費1個元素骰／無色元素」→ 少花費 1 個骰子
     · 「2個元素骰初始總是擲出X元素」→ 2 個骰子初始總是擲出 6 點
     · 抽牌、「或裝備天賦」的那一句拿掉；整張都靠手牌、棄牌、「冒險」的卡不做
     · 入場時的效果寫 onEquip：進入行動階段時才生效（擲骰階段只是裝上）
   要在 js/tcg/engine.js 之後，weapons.js、artifacts.js 之前載入
   ============================================================ */

/* ---------- 給骰子 ---------- */
const omniDice = (c, n = 1) => c.gainDice(n, Array(n).fill(6));                                                   // 萬能元素
const elementDice = (c, n = 1) => c.gainDice(n, Array.from({ length: n }, () => 4 + Math.floor(c.g.rand() * 3)));   // 某種元素的元素骰
const anyDice = (c, n = 1) => c.gainDice(n);                                                                        // 隨機類型的元素骰

/* ---------- 判斷 ---------- */
const ownHit = (c, d) => d.by === c.char;                                        // 所附屬角色造成的傷害
const ownSkill = (c, e, type) => e.char === c.char && (!type || e.type === type);  // afterSkill／beforeSkill：所附屬角色使用了 type 技能
const ELEMENT_NAMES = { cryo: '冰', hydro: '水', pyro: '火', electro: '雷', anemo: '風', geo: '岩', dendro: '草' };

/* ---------- 減費 ----------
   cost(c, q) 裡呼叫：所附屬角色使用 types 技能（不寫是任何技能）時少花費 n 個骰子；element 寫了就只在角色是那種元素時有效
   （而且少的是元素骰，點數門檻也降）；每回合最多 max 次（key 分開計數）。真的付了才算一次（commit） */
function costCut(c, q, { types = null, element = null, n = 1, key = 'cut', max = 1 } = {}) {
  if (q.kind !== 'skill' || q.char !== c.char || (types && !types.includes(q.type))) return false;
  if (element && c.char.element !== element) return false;
  if (c.usedThisRound(key) >= max) return false;
  const commit = () => c.perRound(key, max);
  return element ? q.reduceElement(n, commit) : q.reduce(n, commit);
}

/* 擲骰階段：n 個骰子初始總是擲出 6 點（rollPhase 的 fixed） */
function fixSixes(c, r, n = 2) {
  if (r.who !== c.me.who) return;
  for (let k = 0; k < n && r.fixed.length < r.count; k++) r.fixed.push(6);
}

/* ---------- 共用的狀態 ---------- */
/* 生命之契：以前阿蕾奇諾、克洛琳德、霜役人、希格雯各自定義一份（不同角色給的不會疊在一起、互相找不到），
   現在全部用這一份（純水流華、異想零落的圓舞、諧律異想斷章也是）。
   受到治療時：每 1 層抵消 1 點治療（復甦、分配生命值不算：h.kind 不是 normal）；
   角色身上有會把治療改成別的東西的狀態（克洛琳德的夜巡：def.divertsHeal(h) 為真）時，交給那個狀態處理 */
defineShared('生命之契', {
  kind: 'status', usage: 1, stack: true,
  text: '所附屬角色受到治療時：此效果每有1次可用次數，就消耗1次，以抵消1點所受到的治療。（無法抵消復甦或分配生命值引發的治療）\n可用次數：1（可疊加，沒有上限）',
  healBonus(c, h) {
    if (h.target !== c.char || h.kind !== 'normal' || h.canceled || !(h.value > 0) || !(c.usage > 0)) return;
    if (c.char.statuses.some(x => x.def.divertsHeal && x.def.divertsHeal(h))) return;
    const n = Math.min(c.usage, h.value);
    if (n >= h.value) h.cancel();
    else h.add(-n);
    c.consume(n);
  },
});

defineShared('千岩長槍的護盾', {
  kind: 'status', shield: true, usage: 1, stack: 3,
  text: '千岩長槍提供的護盾，保護所附屬的角色。（最多3點）',
});
