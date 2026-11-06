/* 鍍金旅團·熾沙敘事人（技能說明：art/invokation/eremite-scorching-loremaster/skills.js）
   魔蠍祝福是角色狀態（wiki 標「狀態」）：技能生成在自己身上，裝備生成在裝備的角色身上；我方任何角色用炙燒攻勢時都會結算 */
defineCharacter('invokation/eremite-scorching-loremaster', {
  skills: [
    { name: '燒蝕之光', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(1, 'pyro'); } },
    { name: '炎晶迸擊', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); c.addStatus('魔蠍祝福'); } },
    { name: '厄靈甦醒 · 炎之魔蠍', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) {
        c.damage(3, 'pyro');
        if (c.perMatch('炎之魔蠍')) c.createCard('厄靈 · 炎之魔蠍');      // 整場牌局限制1次
      } },
    { name: '厄靈之能', type: 'passive',
      afterDamage(c, d) {
        if (d.target === c.char && c.char.hp <= 7 && c.perRound('充能')) c.gainEnergy(1, c.char);
      } },
  ],
  entities: {
    '魔蠍祝福': {
      kind: 'status', usage: 1, stack: true, element: 'pyro',
      text: '我方使用厄靈 · 炎之魔蠍的特技時：移除此效果，每有1層「魔蠍祝福」，就使此特技造成的傷害+1。\n（「魔蠍祝福」的層數可疊加，沒有上限）',
      damageBonus(c, d) {
        const src = d.source;
        if (d.from !== c.me || !src || src.kind !== 'equip' || src.name !== '厄靈 · 炎之魔蠍') return;
        d.add(c.usage);
        c.remove();
      },
    },
  },
  cards: {
    '厄靈 · 炎之魔蠍': {
      kind: 'equip', cost: [['same', 0]], target: 'own',
      text: '所附屬角色受到傷害時：如可能，失去1點充能，以抵消1點傷害，然後生成魔蠍祝福。（每回合至多2次）\n特技：炙燒攻勢\n可用次數：1\n（角色最多裝備1個「特技」）',
      entity: {
        kind: 'equip', slot: 'technique', usage: 1, element: 'pyro',
        text: '所附屬角色受到傷害時：如可能，失去1點充能，以抵消1點傷害，然後生成魔蠍祝福。（每回合至多2次）\n特技：炙燒攻勢\n可用次數：1',
        damageReduce(c, d) {
          if (d.target !== c.char || d.value <= 0 || c.char.energy <= 0 || !c.perRound('抵消', 2)) return;
          c.loseEnergy(1, c.char);
          d.reduce(1);
          c.addStatus('魔蠍祝福', c.char);
        },
        technique: {
          name: '炙燒攻勢', cost: [['any', 2]],
          use(c) { c.damage(2, 'pyro'); c.consume(); },
        },
      },
    },
  },
});
