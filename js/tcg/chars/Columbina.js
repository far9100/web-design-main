/* 哥倫比婭（技能說明：art/Invokation/Columbina/skills.js）
   wiki 只有英文：技能名稱是官方的，其他（說明、引力漣漪、月之領域）是自己翻的。
   敵方角色累計受到的月反應次數記在角色的 vars.lunar（月露潑降用） */
{
  const LUNAR_DAMAGE = { lunarCharged: 'electro', lunarBloom: 'dendro', lunarCrystallize: 'geo' };

  defineCharacter('Invokation/Columbina', {
    element: 'hydro', weapon: '法器',
    label: ch => `月反應：${Math.min(ch.vars.lunar || 0, 3)}/3`,
    skills: [
      { name: '月露潑降', type: 'normal', cost: [['hydro', 1], ['same', 2]],
        text: '造成1點水元素傷害。\n本場對局中，敵方角色累計受到3次月反應後：如果我方手牌中存在附著有費用降低的卡牌，則將隨機1張附著有費用降低的手牌置於牌庫頂，然後造成1點草元素傷害。（每回合1次）',
        use(c) {
          c.damage(1, 'hydro');
          if ((c.char.vars.lunar || 0) < 3) return;
          const marked = c.hand.filter(card => card.reduce > 0);
          if (!marked.length || !c.perRound('月露潑降')) return;
          c.moveToDeck(c.random(marked), 'top');
          c.damage(1, 'dendro');
        } },
      { name: '萬古潮汐', type: 'skill', cost: [['hydro', 3]],
        text: '造成1點水元素傷害，生成引力漣漪。\n\n引力漣漪\n出戰狀態\n結束階段：造成1點水元素傷害。\n可用次數：2',
        use(c) { c.damage(1, 'hydro'); c.addCombat('引力漣漪'); } },
      /* skills.js 的費用少了充能（wiki 的資料缺漏）：照遊戲是 3 點充能 */
      { name: '她的鄉愁', type: 'burst', cost: [['hydro', 3], ['energy', 3]],
        text: '造成3點水元素傷害，生成月之領域。\n\n月之領域\n出戰狀態\n敵方受到月感電反應時：額外賦予敵方隨機3張手牌電擊，我方月感電造成的傷害+2，並使我方雷暴雲造成的傷害改為3。\n敵方受到月綻放反應時：改為賦予我方隨機手牌費用降低3次。\n敵方受到月結晶反應時：生成的月光的諧律數量改為3。\n可用次數：3',
        use(c) { c.damage(3, 'hydro'); c.addCombat('月之領域'); } },
      { name: '月兆祝賜・借汝月光', type: 'passive',
        text: '【被動】本局遊戲中，敵方受到感電反應／綻放反應／水結晶反應時，改為月感電／月綻放／月結晶反應。\n敵方受到月感電／月綻放／月結晶反應時：造成1點雷元素傷害／草元素傷害／岩元素傷害。（每回合1次）',
        battleStart(c) { c.banner(); c.addCombat('借汝月光'); },
        reaction(c, d) {
          if (d.target.owner !== c.op || !LUNAR_DAMAGE[d.reaction]) return;
          c.char.vars.lunar = (c.char.vars.lunar || 0) + 1;
          if (!c.perRound('月兆')) return;
          c.banner();
          c.damage(1, LUNAR_DAMAGE[d.reaction]);
        } },
    ],
    entities: {
      '借汝月光': {
        kind: 'combat', hidden: true,
        text: '本局遊戲中，敵方受到感電、綻放、水結晶時，改為對應的月反應。',
        convertReaction(c, r) {
          if (r.target.owner !== c.op) return;
          if (r.reaction === 'electroCharged') r.reaction = 'lunarCharged';
          else if (r.reaction === 'bloom') r.reaction = 'lunarBloom';
          else if (r.reaction === 'crystallize' && r.with === 'hydro') r.reaction = 'lunarCrystallize';
        },
      },
      '引力漣漪': {
        kind: 'combat', usage: 2, element: 'hydro',
        text: '結束階段：造成1點水元素傷害。\n可用次數：2',
        endPhase(c) { c.damage(1, 'hydro'); c.consume(); },
      },
      '月之領域': {
        kind: 'combat', usage: 3, element: 'hydro',
        text: '敵方受到月感電反應時：額外賦予敵方隨機3張手牌電擊，我方月感電造成的傷害+2，並使我方雷暴雲造成的傷害改為3。\n敵方受到月綻放反應時：改為賦予我方隨機手牌費用降低3次。\n敵方受到月結晶反應時：生成的月光的諧律數量改為3。\n可用次數：3',
        damageBonus(c, d) { if (d.from === c.me && d.to === c.op && d.reaction === 'lunarCharged') d.add(2); },
        /* 反應本身已經做了 1 次（雷暴雲、1 次費用降低、1 張月光的諧律），這裡補上其餘的 */
        reaction(c, d) {
          if (d.target.owner !== c.op) return;
          if (d.reaction === 'lunarCharged') {
            for (const card of c.shuffle([...c.oppHand]).slice(0, 3)) c.shock(card);
            const cloud = c.find('雷暴雲');
            if (cloud) {
              cloud.vars.damage = 3;
              c.touch(cloud);
            }
          } else if (d.reaction === 'lunarBloom') {
            for (let k = 0; k < 2; k++) c.reduceCost(c.random(c.hand));
          } else if (d.reaction === 'lunarCrystallize') {
            for (let k = 0; k < 2; k++) c.createCard('月光的諧律');
          } else {
            return;
          }
          c.consume();
        },
      },
    },
  });
}
