/* 愛諾（技能說明：art/Invokation/Aino/skills.js）
   賦能由 c.empower(card) 賦予；費用顆數在萬能骰模式下不變，但條件和被動仍照常觸發。 */
{
  /* 敏捷切換：已經有（不管是誰生成的）就疊加上去 */
  const addAgile = (c, n) => {
    const old = c.me.combat.find(e => e.name === '敏捷切換');
    if (old) c.addUsage(n, old);
    else c.addCombat('敏捷切換', { usage: n });
  };

  defineCharacter('Invokation/Aino', {
    skills: [
      { name: '敲打修理法', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '妙思捕手', type: 'skill', cost: [['hydro', 3]],
        use(c) {
          c.damage(c.hand.some(card => card.vars.empowered) ? 3 : 2, 'hydro');
          addAgile(c, 1);
        } },
      { name: '精密水冷儀', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'hydro'); c.summon('冷靜一下鴨'); } },
      { name: '模組式高效運作', type: 'passive',
        cardMarked(c, e) {
          if (e.who !== c.me.who || e.kind !== 'empower' || !c.perRound('賦能')) return;
          c.banner();
          const duck = c.find('冷靜一下鴨');
          if (duck) c.addUsage(1, duck);
          else c.gainEnergy(1);
        } },
    ],
    cards: {
      '天才之為構造之責任': {
        kind: 'equip', cost: [['hydro', 3], ['energy', 2]], target: 'own', combat: true,
        text: '戰鬥行動：我方出戰角色為愛諾時，裝備此牌。立刻使用一次精密水冷儀。\n裝備者在場時，我方觸發感電、月感電、綻放、月綻放、結晶（水）或月結晶反應時：該次傷害+2，並賦予我方目前元素骰費用最高的1張手牌賦能。（每回合1次）',
        canPlay: c => c.active && c.active.path === 'Invokation/Aino' && c.active.energy >= 2 && !blocked(c.active),
        canTarget: (c, ch) => ch === c.active && ch.path === 'Invokation/Aino',
        play(c, ch) { c.loseEnergy(2, ch); c.useSkill('精密水冷儀', ch); },
        entity: {
          kind: 'equip', slot: 'talent',
          damageBonus(c, d) {
            const reaction = ['electroCharged', 'lunarCharged', 'bloom', 'lunarBloom'].includes(d.reaction)
              || (['crystallize', 'lunarCrystallize'].includes(d.reaction) && d.with === 'hydro');
            if (d.from !== c.me || !reaction || !c.perRound('賦能天賦')) return;
            d.add(2);
            const cards = c.hand;
            const max = Math.max(...cards.map(card => c.cardCost(card)));
            c.empower(c.random(cards.filter(card => c.cardCost(card) === max)));
          },
        },
      },
    },
    entities: {
      '敏捷切換': {
        kind: 'combat', usage: 1, stack: true,
        text: '我方下次執行「切換角色」行動時：將此次切換視為「快速行動」而非「戰鬥行動」。（可疊加，沒有上限)',
        cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.makeFast(() => c.consume()); },
      },
      '冷靜一下鴨': {
        kind: 'summon', usage: 2, element: 'hydro',
        text: '結束階段：造成2點水元素傷害。\n可用次數：2',
        endPhase(c) { c.damage(2, 'hydro'); c.consume(); },
      },
    },
  });
}
