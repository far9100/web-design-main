/* 愚人眾·冰螢術士（技能說明：art/Invokation/Fatui_Cryo_Cicin_Mage/skills.js） */
defineCharacter('Invokation/Fatui_Cryo_Cicin_Mage', {
  skills: [
    { name: '冰螢稜錐', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(1, 'cryo'); } },
    { name: '霧虛搖喚', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(1, 'cryo'); c.summon('冰螢'); } },
    { name: '冰枝白花', type: 'burst', cost: [['cryo', 3], ['energy', 3]],
      use(c) {
        c.damage(5, 'cryo');
        c.apply('cryo', c.char);
        const fly = c.find('冰螢');
        c.addCombat('流螢護罩', { usage: 1 + Math.min(3, fly ? fly.usage : 0) });
      } },
  ],
  entities: {
    '冰螢': {
      kind: 'summon', usage: 2, stack: 3, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害。\n可用次數：2（可疊加，至多疊加3層）\n愚人眾 · 冰螢術士「普通攻擊」後：此牌可用次數+1。\n愚人眾 · 冰螢術士受到發生元素反應的傷害後：此牌可用次數-1。',
      afterSkill(c, e) {
        if (e.who === c.me.who && e.char.path === 'Invokation/Fatui_Cryo_Cicin_Mage' && e.type === 'normal') c.addUsage(1);
      },
      afterDamage(c, d) {
        if (d.to === c.me && d.target.path === 'Invokation/Fatui_Cryo_Cicin_Mage' && d.reaction) c.consume();
      },
      endPhase(c) { c.damage(1, 'cryo'); c.consume(); },
    },
    '流螢護罩': {
      kind: 'combat', usage: 1, shield: true, element: 'cryo',
      text: '為我方出戰角色提供1點護盾。\n創建時：如果我方場上存在冰螢，則額外提供其可用次數的護盾（最多額外提供3點護盾）',
    },
  },
});
