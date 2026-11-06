/* 深淵詠者·紫電（技能說明：art/invokation/abyss-lector-violet-lightning/skills.js）
   雷之新生觸發過的話記在角色的 vars.reborn：之後雷元素傷害+1（寫在被動技能） */
defineCharacter('invokation/abyss-lector-violet-lightning', {
  label: ch => (ch.vars.reborn ? '雷元素傷害+1' : null),
  skills: [
    { name: '淵藪落雷', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(1, 'electro'); } },
    { name: '秘淵虛霆', type: 'skill', cost: [['electro', 3]],
      use(c) {
        const target = c.oppActive;
        const charged = Boolean(target && target.aura.includes('electro'));    // 打之前已附著雷元素
        c.damage(3, 'electro', target);
        if (!charged || !target.alive || target.energy <= 0) return;
        /* 奪取1點充能：自己充能已滿就給下一個充能未滿的角色 */
        c.loseEnergy(1, target);
        let to = c.char;
        for (let k = 0; k < c.chars.length && to && to.energy >= to.maxEnergy; k++) to = c.next(to);
        if (to && to.energy < to.maxEnergy) c.gainEnergy(1, to);
      } },
    { name: '狂迸駭雷', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(c.oppActive.energy <= 1 ? 5 : 3, 'electro'); } },     // 目標充能不多於1：傷害+2
    { name: '雷之新生', type: 'passive',
      battleStart(c) { c.addStatus('雷之新生'); },
      damageBonus(c, d) { if (c.char.vars.reborn && d.by === c.char && d.element === 'electro') d.add(1); } },
  ],
  entities: {
    '雷之新生': {
      kind: 'status', element: 'electro',
      text: '所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到4點生命值。此效果觸發後，角色造成的雷元素傷害+1。',
      beforeDefeat(c, e) {
        if (e.char !== c.char || e.saved) return;
        e.prevent(4);
        c.char.vars.reborn = true;
        c.remove();
      },
    },
  },
});
