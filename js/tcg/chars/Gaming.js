/* 嘉明（技能說明：art/Invokation/Gaming/skills.js）
   舞獸之法：嘉明是出戰角色、我方要選擇行動前，用準備技能的方式放出踏雲獻瑞（取代這次行動）。
   輪到我方時（turnStart）和切換到嘉明時（快速行動切換後也還是我方選擇行動前）都會準備 */
{
  const ready = c => { if (!c.status('準備技能')) c.prepare('踏雲獻瑞'); };

  defineCharacter('Invokation/Gaming', {
    skills: [
      { name: '刃爪懸星', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '瑞獸登高樓', type: 'skill', cost: [['pyro', 3]],
        use(c) { c.damage(1, 'pyro'); c.addStatus('舞獸之法'); c.switchNext(); } },
      { name: '璨焰金猊舞', type: 'burst', cost: [['pyro', 3], ['energy', 3]],
        use(c) { c.damage(2, 'pyro'); c.addStatus('猊獸 · 文仔'); } },
      { name: '踏雲獻瑞', type: 'normal', prepared: true,
        use(c) {
          c.info.plunging = true;            // 此技能視為下落攻擊
          c.info.charged = false;
          c.damage(2, 'pyro');
          const dance = c.status('舞獸之法');
          if (dance) c.remove(dance);
        } },
    ],
    entities: {
      '舞獸之法': {
        kind: 'status', element: 'pyro',
        text: '我方選擇行動前，如果所附屬角色為出戰角色，則使用技能踏雲獻瑞。',
        turnStart(c, e) { if (e.who === c.me.who && c.isActive) ready(c); },
        afterSwitch(c, e) { if (e.who === c.me.who && e.to === c.char) ready(c); },
      },
      '猊獸 · 文仔': {
        kind: 'status', usage: 2, element: 'pyro',
        text: '所附屬角色的「元素戰技」少花費1個元素骰，造成的傷害+1。\n所附屬角色使用「元素戰技」時：如果當前生命值不低於5，則不消耗可用次數，改為對所附屬角色造成1點穿透傷害。\n可用次數：2',
        cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'skill') q.reduce(1); },
        damageBonus(c, d) { if (d.by === c.char && d.skillType === 'skill') d.add(1); },
        /* 技能結算完才扣次數（先扣的話最後一次的 +1 會沒有） */
        afterSkill(c, e) {
          if (e.char !== c.char || e.type !== 'skill') return;
          if (c.char.hp >= 5) c.damage(1, 'piercing', c.char);
          else c.consume();
        },
      },
    },
  });
}
