/* 夏沃蕾（技能說明：art/invokation/chevreuse/skills.js） */
defineCharacter('invokation/chevreuse', {
  skills: [
    { name: '線列槍刺 · 改', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '近迫式急促攔射', type: 'skill', cost: [['pyro', 3]],
      use(c) {
        c.damage(2, 'pyro');
        /* 此技能結算後：手牌有超量裝藥彈頭就捨棄1張（被捨棄時會造成傷害）並治療受傷最多的角色 */
        const shell = c.hand.find(card => c.cardName(card) === '超量裝藥彈頭');
        if (shell) {
          c.discard(shell);
          c.heal(1, c.mostHurt());
        }
      } },
    { name: '圓陣擲彈爆轟術', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'pyro'); c.addOppCombat('二重毀傷彈'); } },
    { name: '縱陣武力統籌', type: 'passive',
      afterDamage(c, d) {
        if (d.to === c.op && d.reaction === 'overloaded' && c.perRound('彈頭')) c.createCard('超量裝藥彈頭');
      } },
  ],
  entities: {
    /* 放在敵方場上：c.me 是敵方 */
    '二重毀傷彈': {
      kind: 'combat', usage: 2, element: 'pyro',
      text: '所在陣營切換角色後：對切換到的角色造成1點火元素傷害。\n可用次數：2',
      afterSwitch(c, e) {
        if (e.who !== c.me.who || !e.to.alive) return;
        c.consume();                       // 先扣次數：傷害引發超載又切換時，次數才對
        c.damage(1, 'pyro', e.to);
      },
    },
  },
  cards: {
    '超量裝藥彈頭': {
      kind: 'event', cost: [['pyro', 2]], combat: true,
      text: '戰鬥行動：對敵方「出戰角色」造成1點火元素傷害。\n此牌被捨棄時：對敵方「出戰角色」造成1點火元素傷害。',
      play(c) { c.damage(1, 'pyro'); },
      onDiscard(c) { c.damage(1, 'pyro'); },
    },
  },
});
