/* 楓原萬葉（技能說明：art/Invokation/Kaedehara_Kazuha/skills.js）
   亂嵐撥止的「直接使用普通攻擊」借用準備技能：所附屬角色成為出戰角色（或輪到我方行動）時準備我流劍術，輪到我方行動就放出來 */
{
  const directAttack = c => {
    if (!c.isActive || c.status('準備技能') || c.char.statuses.some(s => s.def.blockSkills)) return;
    c.prepare('我流劍術');
  };

  defineCharacter('Invokation/Kaedehara_Kazuha', {
    skills: [
      { name: '我流劍術', type: 'normal', cost: [['anemo', 1], ['same', 2]],
        use(c) {
          c.damage(2);
          if (c.info.prepared) c.gainEnergy(1);          // 亂嵐撥止直接使用的普通攻擊不是準備技能：照樣獲得充能
        } },
      { name: '千早振', type: 'skill', cost: [['anemo', 3]],
        use(c) {
          const d = c.damage(1, 'anemo');
          const st = c.addStatus('亂嵐撥止');
          if (st) {
            st.vars.element = d && d.reaction === 'swirl' ? d.with : 'anemo';   // 引發了擴散：轉換為被擴散的元素
            st.vars.fastUsed = false;
            c.touch(st);
          }
          c.switchNext();                                // 此技能結算後：我方切換到後一個角色
        } },
      { name: '萬葉之一刀', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
        use(c) { c.damage(1, 'anemo'); c.summon('流風秋野'); } },
    ],
    entities: {
      '亂嵐撥止': {
        kind: 'status', element: 'anemo', vars: { element: 'anemo', fastUsed: false },
        text: '我方下次透過「切換角色」行動切換到所附屬角色時：將此次切換視為「快速行動」而非「戰鬥行動」。\n如果所附屬角色為「出戰角色」，則所附屬角色將在下次行動時直接使用「普通攻擊」；本次「普通攻擊」造成的物理傷害變為風元素傷害，結算後移除此效果。',
        label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
        cost(c, q) {
          if (q.kind === 'switch' && q.who === c.me.who && q.to === c.char && !c.vars.fastUsed) q.makeFast(() => { c.vars.fastUsed = true; });
        },
        turnStart(c, e) { if (e.who === c.me.who) directAttack(c); },
        afterSwitch(c, e) { if (e.who === c.me.who && e.to === c.char) directAttack(c); },
        damageElement(c, d) {
          if (d.by === c.char && d.skillType === 'normal' && d.element === 'physical') d.setElement(c.vars.element || 'anemo');
        },
        afterDamage(c, d) { if (d.by === c.char && d.skillType === 'normal') c.remove(); },
      },
      '流風秋野': {
        kind: 'summon', usage: 3, element: 'anemo',
        text: '結束階段：造成1點風元素傷害。\n可用次數：3\n我方角色或召喚物引發擴散反應後：轉換此牌的元素類型，改為造成被擴散的元素類型的傷害。(離場前僅限一次)',
        label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
        endPhase(c) { c.damage(1, c.vars.element || 'anemo'); c.consume(); },
        /* 我方角色（技能）或召喚物引發擴散後：轉換為被擴散的元素（只轉換一次） */
        reaction(c, d) {
          if (c.vars.element || d.reaction !== 'swirl' || d.from !== c.me || !(d.by || d.summon)) return;
          c.vars.element = d.with;
          c.touch();
        },
      },
    },
  });
}
