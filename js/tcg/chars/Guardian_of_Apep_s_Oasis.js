/* 阿佩普的綠洲守望者（技能說明：art/Invokation/Guardian_of_Apep_s_Oasis/skills.js） */
{
  const isAwaken = (c, card) => c.cardName(card) === '喚醒眷屬';

  defineCharacter('Invokation/Guardian_of_Apep_s_Oasis', {
    label: ch => (ch.vars.awakened ? null : `增殖生命體 ${ch.vars.summoned || 0}/4`),
    skills: [
      { name: '失鄉重擊', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '生命流束', type: 'skill', cost: [['dendro', 3]],
        use(c) {
          c.damage(2, 'dendro');
          c.drawWhere(card => isAwaken(c, card), 1);
          c.addCombat('綠洲之滋養');
        } },
      { name: '終景迸落', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) {
          c.damage(4, 'dendro');
          c.drawWhere(card => isAwaken(c, card), 1);
          c.addCombat('綠洲之滋養', { usage: 2 });
        } },
      { name: '增殖感召', type: 'passive',
        battleStart(c) {
          c.banner();
          for (let k = 0; k < 5; k++) c.createCard('喚醒眷屬', 'deck');
        },
        /* 我方召喚4個增殖生命體後（召喚物滿了沒召喚出來的不算）：附屬重燃的綠洲之心、獲得1點護盾 */
        entityAdded(c, e) {
          const ch = c.char;
          if (e.who !== c.me.who || e.entity.name !== '增殖生命體' || ch.vars.awakened) return;
          ch.vars.summoned = (ch.vars.summoned || 0) + 1;
          if (ch.vars.summoned < 4) return;
          ch.vars.awakened = true;
          c.banner();
          c.addStatus('重燃的綠洲之心');
          c.addCombat('護盾');
        } },
    ],
    entities: {
      '綠洲之滋養': {
        kind: 'combat', usage: 1, stack: 3, element: 'dendro',
        text: '我方打出喚醒眷屬時：少花費1個元素骰。\n可用次數：1（可疊加到3）',
        cost(c, q) {
          if (q.kind === 'card' && q.who === c.me.who && q.def.name === '喚醒眷屬') q.reduce(1, () => c.consume());
        },
      },
      '增殖生命體': {
        kind: 'summon', usage: 1, multi: true, element: 'dendro',
        text: '結束階段：造成1點草元素傷害。\n可用次數：1',
        endPhase(c) { c.damage(1, 'dendro'); c.consume(); },
      },
      '重燃的綠洲之心': {
        kind: 'status', element: 'dendro',
        text: '所附屬角色造成的傷害+3。\n所附屬角色使用技能後：移除我方場上的綠洲之滋養，每移除1層就治療所附屬角色1點。',
        damageBonus(c, d) { if (d.by === c.char) d.add(3); },
        afterSkill(c, e) {
          if (e.char !== c.char) return;
          const nourish = c.find('綠洲之滋養');
          if (!nourish) return;
          const n = nourish.usage;
          c.remove(nourish);
          c.heal(n, c.char);
        },
      },
      '護盾': {
        kind: 'combat', usage: 1, stack: true, shield: true,
        text: '為我方出戰角色提供1點護盾。（可疊加）',
      },
    },
    cards: {
      '喚醒眷屬': {
        kind: 'event', cost: [['dendro', 2]],
        text: '打出此牌或捨棄此牌時：召喚一個獨立的增殖生命體。',
        play(c) { c.summon('增殖生命體'); },
        onDiscard(c) { c.summon('增殖生命體'); },
      },
    },
  });
}
