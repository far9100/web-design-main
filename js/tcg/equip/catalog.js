/* ============================================================
   七聖召喚：事件骰子的裝備貼紙——還沒寫效果的卡先登記（2026-11-06 使用者：先把要求的卡全部顯示出來，之後再測試）
   照 data/equipment-cards.js（tools/fetch-equipment.py 從 wiki 產生）：weapons.js、artifacts.js 還沒寫到的武器、聖遺物，
   和天賦（效果下一輪做），都先登記成沒有效果的裝備（pending: true，貼紙詳情寫「效果製作中」）：編輯牌組看得到、也能貼，
   對局擲到一樣會撕下來裝上，只是還沒有效果。說明先用 wiki 的原文（繁中沒有的用英文）。
   決定不做的卡（靠手牌、「冒險」的，見 docs/tcg-rules.md 的「事件骰子的裝備貼紙」）不登記。
   要在 weapons.js、artifacts.js、data/equipment-cards.js 之後載入
   ============================================================ */
const EQUIP_SKIPPED = [
  // 武器：靠手牌、棄牌、打出牌
  'end-of-the-line', 'ultimate-overlords-mega-magic-sword', 'prospectors-drill', 'portable-power-saw', 'the-dockhands-assistant', 'starcallers-watch',
  // 聖遺物：靠抽牌、手牌；靠「冒險」；條件變成永遠成立
  'flowing-rings', 'heart-of-khvarenas-brilliance', 'shadow-of-the-sand-king', 'echoes-of-an-offering', 'fell-dragons-monocle', 'nymphs-dream', 'gladiators-triumphus',
];

/* 原文最後那一句裝備限制（「X」角色才能裝備、角色最多裝備1件、牌組中包含X才能加入）：畫面另外寫種類，這裡拿掉 */
function equipCatalogText(text) {
  return (text || '')
    .replace(/（[^（）]*(才能裝備|最多裝備|才能加入牌組)[^（）]*）/g, '')
    .replace(/\((Only [^()]*equip[^()]*|A character can equip[^()]*|You must have [^()]*)\)/gi, '')
    .replace(/\n{2,}/g, '\n').trim();
}

for (const card of (typeof window !== 'undefined' && window.EQUIPMENT_CARDS) || []) {
  if (EQUIPS[card.id] || EQUIP_SKIPPED.includes(card.id) || SHARED[card.name]) continue;   // 已經寫好效果的、不做的、和共用狀態撞名的
  defineEquip(card.id, {
    kind: card.kind, name: card.name, weapon: card.weapon || undefined, character: card.character || undefined,
    text: equipCatalogText(card.text || card.text_en), pending: true, entity: {},
  });
}
