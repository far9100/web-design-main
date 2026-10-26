/* 早柚（技能說明：art/Invokation/Sayu/skills.js） */
defineCharacter('Invokation/Sayu', {
  skills: [
    { name: '忍刀 · 終末番', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '嗚呼流 · 風隱急進', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        const d = c.damage(1, 'anemo');
        c.vars.kick = d && d.reaction === 'swirl' ? d.with : 'anemo';   // 引發了擴散：風風輪舞踢改為被擴散元素的傷害
        c.prepare('風風輪舞踢');
      } },
    { name: '嗚呼流 · 影貉繚亂', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'anemo'); c.summon('不倒貉貉'); } },
    { name: '風風輪舞踢', type: 'skill', prepared: true, use(c) { c.damage(2, c.vars.kick || 'anemo'); } },   // 需準備1個行動輪
  ],
  entities: {
    '不倒貉貉': {
      kind: 'summon', usage: 2, element: 'anemo',
      text: '結束階段：造成1點風元素傷害，治療我方受傷最多的角色2點。\n可用次數：2',
      endPhase(c) { c.damage(1, 'anemo'); c.heal(2, c.mostHurt()); c.consume(); },
    },
  },
});
