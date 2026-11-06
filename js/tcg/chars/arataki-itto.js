/* 荒瀧一斗（技能說明：art/invokation/arataki-itto/skills.js） */
{
  const PATH = 'invokation/arataki-itto';
  /* 為荒瀧一斗附屬亂神之怪力（阿丑用；場上所有活著的荒瀧一斗） */
  const superstrength = c => {
    for (const ch of c.alive().filter(x => x.path === PATH)) c.addStatus('亂神之怪力', ch);
  };

  defineCharacter(PATH, {
    skills: [
      { name: '喧嘩屋傳說', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '魔殺絕技 · 赤牛發破！', type: 'skill', cost: [['geo', 3]],
        use(c) {
          c.damage(1, 'geo');
          c.summon('阿丑', { vars: { triggered: false } });     // 重新召喚時「可觸發1次」也重新算
          c.addStatus('亂神之怪力');
        } },
      { name: '最惡鬼王 · 一斗轟臨！！', type: 'burst', cost: [['geo', 3], ['energy', 3]],
        use(c) { c.damage(4, 'geo'); c.addStatus('怒目鬼王'); } },
    ],
    entities: {
      '亂神之怪力': {
        kind: 'status', usage: 1, stack: 3, element: 'geo',
        text: '所附屬角色進行重擊時：造成的傷害+1。如果可用次數至少為2，則少花費1個無色元素。\n可用次數：1（可疊加，最多疊加到3次）',
        cost(c, q) {
          if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && q.charged && c.usage >= 2) q.reduce(1);
        },
        damageBonus(c, d) {
          if (d.by === c.char && d.skillType === 'normal' && d.charged) {
            d.add(1);
            c.consume();
          }
        },
      },
      '阿丑': {
        kind: 'summon', usage: 1, keep: true, element: 'geo', vars: { triggered: false },
        text: '我方出戰角色受到傷害時：抵消1點傷害。\n可用次數：1，耗盡時不棄置此牌。\n此召喚物在場期間可觸發1次：我方角色受到傷害後，為荒瀧一斗附屬亂神之怪力。\n結束階段：棄置此牌，造成1點岩元素傷害，並為荒瀧一斗附屬亂神之怪力。',
        damageReduce(c, d) {
          if (d.to === c.me && d.target === c.active && c.usage > 0 && d.reduce(1) > 0) c.consume();
        },
        afterDamage(c, d) {
          if (d.to !== c.me || c.vars.triggered) return;
          c.vars.triggered = true;
          superstrength(c);
        },
        endPhase(c) {
          c.damage(1, 'geo');
          superstrength(c);
          c.remove();
        },
      },
      '怒目鬼王': {
        kind: 'status', duration: 2, element: 'geo',
        text: '所附屬角色普通攻擊造成的傷害+1，造成的物理傷害變為岩元素傷害。\n持續回合：2\n所附屬角色普通攻擊後：為其附屬亂神之怪力。（每回合1次）',
        damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('geo'); },
        damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
        afterSkill(c, e) {
          if (e.char === c.char && e.type === 'normal' && c.perRound('怪力')) c.addStatus('亂神之怪力');
        },
      },
    },
  });
}
