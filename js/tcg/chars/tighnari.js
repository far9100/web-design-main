/* 提納里（技能說明：art/invokation/tighnari/skills.js） */
defineCharacter('invokation/tighnari', {
  skills: [
    { name: '藏蘊破障', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '識果種雷', type: 'skill', cost: [['dendro', 3]], use(c) { c.damage(2, 'dendro'); c.addStatus('通塞識'); } },
    { name: '造生纏藤箭', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) { c.damage(4, 'dendro'); c.damageStandby(1); } },
  ],
  entities: {
    '通塞識': {
      kind: 'status', usage: 2, element: 'dendro',
      text: '所附屬角色進行重擊時：造成的物理傷害變為草元素傷害，並且會在技能結算後召喚藏蘊花矢。\n可用次數：2',
      damageElement(c, d) {
        if (d.by === c.char && d.skillType === 'normal' && d.charged && d.element === 'physical') d.setElement('dendro');
      },
      afterSkill(c, e) {
        if (e.char !== c.char || e.type !== 'normal' || !e.charged) return;
        c.summon('藏蘊花矢');
        c.consume();
      },
    },
    '藏蘊花矢': {
      kind: 'summon', usage: 1, stack: 2, element: 'dendro',
      text: '結束階段：造成1點草元素傷害。\n可用次數：1（可疊加，最多疊加到2次）',
      endPhase(c) { c.damage(1, 'dendro'); c.consume(); },
    },
  },
});
