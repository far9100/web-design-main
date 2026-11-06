/* 無相之冰（技能說明：art/invokation/cryo-hypostasis/skills.js） */
{
  /* 敵方距離我方出戰角色最近的角色：位置最接近的，一樣近的取靠前的 */
  const nearest = c => {
    const at = c.active ? c.active.index : 0;
    return c.oppAlive().sort((a, b) => Math.abs(a.index - at) - Math.abs(b.index - at) || a.index - b.index)[0] || null;
  };

  defineCharacter('invokation/cryo-hypostasis', {
    skills: [
      { name: '冰錐迸射', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(1, 'cryo'); } },
      { name: '圓舞冰環', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(3, 'cryo'); c.addStatus('四迸冰錐'); } },
      { name: '冰稜轟墜', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
        use(c) { c.damage(2, 'cryo'); c.damageStandby(1); c.summon('刺擊冰稜'); } },
      { name: '冰晶核心', type: 'passive',
        battleStart(c) { c.banner(); c.addStatus('冰晶核心'); } },
    ],
    entities: {
      '四迸冰錐': {
        kind: 'status', usage: 1, element: 'cryo',
        text: '角色進行普通攻擊時：對所有敵方後臺角色造成1點穿透傷害。\n可用次數：1',
        afterSkill(c, e) {
          if (e.char !== c.char || e.type !== 'normal') return;
          c.damageStandby(1);
          c.consume();
        },
      },
      '刺擊冰稜': {
        kind: 'summon', usage: 2, element: 'cryo',
        text: '結束階段：對敵方距離我方出戰角色最近的角色造成1點冰元素傷害。\n可用次數：2',
        endPhase(c) {
          const target = nearest(c);
          if (target) c.damage(1, 'cryo', target);
          c.consume();
        },
      },
      '冰晶核心': {
        kind: 'status', element: 'cryo',
        text: '所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到1點生命值。',
        beforeDefeat(c, e) {
          if (e.char !== c.char || e.saved) return;
          e.prevent(1);
          c.remove();
        },
      },
    },
  });
}
