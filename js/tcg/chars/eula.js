/* 優菈（技能說明：art/invokation/eula/skills.js）
   光降之劍在場時優菈的普通攻擊、元素戰技不獲得充能，所以這兩個技能自己決定要不要 +1 充能 */
defineCharacter('invokation/eula', {
  skills: [
    { name: '西風劍術 · 宗室', type: 'normal', cost: [['cryo', 1], ['same', 2]], noEnergy: true,
      use(c) {
        c.damage(2);
        if (!c.find('光降之劍')) c.gainEnergy(1);
      } },
    { name: '冰潮的渦旋', type: 'skill', cost: [['cryo', 3]], noEnergy: true,
      use(c) {
        c.damage(2, 'cryo');                                   // 有冷酷之心的話這次 +3，並移除
        if (!c.status('冷酷之心')) c.addStatus('冷酷之心');
        if (!c.find('光降之劍')) c.gainEnergy(1);
      } },
    { name: '凝浪之光劍', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.damage(2, 'cryo'); c.summon('光降之劍'); } },
  ],
  entities: {
    '冷酷之心': {
      kind: 'status', element: 'cryo',
      text: '所附屬角色使用冰潮的渦旋時：移除此狀態，使本次傷害+3。',
      damageBonus(c, d) {
        if (d.by === c.char && d.skill && d.skill.name === '冰潮的渦旋') {
          d.add(3);
          c.remove();
        }
      },
    },
    /* 能量層數就是可用次數（一開始 0，到 0 也不移除） */
    '光降之劍': {
      kind: 'summon', usage: 0, keep: true,
      text: '優菈使用「普通攻擊」或「元素戰技」時：此牌累積2點「能量層數」，但是優菈不會獲得充能。\n結束階段：棄置此牌，造成4點物理傷害；每有1點「能量層數」，都使此傷害+1.\n（影響此牌「可用次數」的效果會生效於「能量層數」。）',
      afterSkill(c, e) {
        if (e.who === c.me.who && e.char.path === 'invokation/eula' && (e.type === 'normal' || e.type === 'skill')) c.addUsage(2);
      },
      damageBonus(c, d) { if (d.source === c.entity) d.add(c.usage || 0); },
      endPhase(c) {
        c.damage(4);
        c.remove();
      },
    },
  },
});
