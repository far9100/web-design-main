/* 多莉（技能說明：art/invokation/dori/skills.js） */
defineCharacter('invokation/dori', {
  skills: [
    { name: '妙顯劍舞 · 改', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '鎮靈之燈 · 煩惱解決炮', type: 'skill', cost: [['electro', 3]],
      use(c) { c.damage(2, 'electro'); c.summon('售後服務彈'); } },
    { name: '卡薩扎萊宮的無微不至', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(1, 'electro'); c.summon('燈中幽精'); } },
  ],
  entities: {
    '售後服務彈': {
      kind: 'summon', usage: 1, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n可用次數：1',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
    },
    '燈中幽精': {
      kind: 'summon', usage: 2, element: 'electro',
      text: '結束階段：治療我方出戰角色2點，並使其獲得1點充能。\n可用次數：2',
      endPhase(c) {
        const active = c.active;
        const talent = c.find('酌盈劑虛');                 // 天賦：生命值不多於6的治療+1；沒有充能的充能+1
        const empty = active && active.energy === 0;
        c.heal(talent && active && active.hp <= 6 ? 3 : 2, active);
        c.gainEnergy(talent && empty ? 2 : 1, active);
        c.consume();
      },
    },
  },
});
