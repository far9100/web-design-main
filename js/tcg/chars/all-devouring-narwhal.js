/* 吞星之鯨（技能說明：art/invokation/all-devouring-narwhal/skills.js）
   吞噬的牌記在深噬之域的 vars：eaten 每張被吞噬時的目前元素骰費用、group 正在湊 3 張的那一組、grow 回合結束時要加的最大生命；
   無盡食慾提供的額外最大生命累計在角色的 vars.extraHp。所有骰子都是萬能骰子、沒有調和，所以只會吞噬捨棄的手牌 */
{
  const WHALE = 'invokation/all-devouring-narwhal';

  /* 目前元素骰費用最高的手牌（一樣高的隨機挑一張） */
  const priciest = c => {
    if (!c.hand.length) return null;
    const top = Math.max(...c.hand.map(card => c.cardCost(card)));
    return c.random(c.hand.filter(card => c.cardCost(card) === top));
  };

  /* 黑色幻影入場時：攻擊力 = 已吞噬卡牌中最高的費用，可用次數 = 那個費用的已吞噬卡牌數量 */
  const shadowSetup = c => {
    const field = c.me.combat.find(e => e.name === '深噬之域');
    const eaten = field ? field.vars.eaten : [];
    const atk = eaten.length ? Math.max(...eaten) : 0;
    c.vars.atk = atk;
    c.usage = eaten.filter(cost => cost === atk).length;
    if (!c.usage) c.remove();
  };

  defineCharacter(WHALE, {
    skills: [
      { name: '碎濤旋躍', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '迸落星雨', type: 'skill', cost: [['hydro', 3]],
        use(c) {
          c.damage(1 + Math.min(3, Math.floor((c.char.vars.extraHp || 0) / 3)), 'hydro');
          const card = priciest(c);
          if (card) c.discard(card);
        } },
      { name: '橫噬鯨吞', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) { c.damage(1, 'hydro'); c.damageStandby(1); c.summon('黑色幻影'); } },
      { name: '無盡食慾', type: 'passive', battleStart(c) { c.banner(); c.addCombat('深噬之域'); } },
    ],
    entities: {
      '深噬之域': {
        kind: 'combat', element: 'hydro',
        text: '我方從手牌中捨棄或調和的卡牌，會被吞噬。\n每吞噬3張牌：吞星之鯨在回合結束時獲得1點額外最大生命。如果其中存在目前元素骰費用相同的牌，則額外獲得1點；如果3張均相同，再額外獲得1點。',
        label: e => `${(e.vars.group || []).length}/3`,
        onAdd(c) { Object.assign(c.vars, { eaten: [], group: [], grow: 0 }); },
        discarded(c, e) {
          if (e.who !== c.me.who || e.from === 'deck') return;
          const cost = c.cardCost(e.card);
          c.vars.eaten.push(cost);
          c.vars.group.push(cost);
          if (c.vars.group.length >= 3) {
            const kinds = new Set(c.vars.group).size;          // 3 種費用 +1、有 2 張相同 +2、3 張都相同 +3
            c.vars.grow += 4 - kinds;
            c.vars.group = [];
          }
          c.touch();
        },
        roundEnd(c) {
          const whale = c.chars.find(ch => ch.path === WHALE && ch.alive);
          if (whale && c.vars.grow > 0) {
            c.addMaxHp(c.vars.grow, whale, { heal: true });
            whale.vars.extraHp = (whale.vars.extraHp || 0) + c.vars.grow;
          }
          c.vars.grow = 0;
        },
      },
      '黑色幻影': {
        kind: 'summon', element: 'electro',
        text: '入場時：獲得我方已吞噬卡牌中目前元素骰費用的「攻擊力」，獲得該費用的已吞噬卡牌數量的可用次數。\n結束階段：造成此牌「攻擊力」值的雷元素傷害。\n我方出戰角色受到傷害時：抵消1點傷害，然後此牌可用次數-2。',
        label: e => `攻擊力${e.vars.atk || 0}`,
        onAdd(c) { shadowSetup(c); },
        onStack(c) { shadowSetup(c); },                         // 已經在場上又召喚：重新入場
        damageReduce(c, d) {
          if (d.to !== c.me || d.target !== c.active || !(d.value > 0) || !(c.usage > 0)) return;
          d.reduce(1);
          c.consume(2);
        },
        endPhase(c) {
          c.damage(c.vars.atk || 0, 'electro');
          c.consume();
        },
      },
    },
  });
}
