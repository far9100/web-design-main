/* 胡桃（技能說明：art/Invokation/Hu_Tao/skills.js） */
defineCharacter('Invokation/Hu_Tao', {
  skills: [
    { name: '往生秘傳槍法', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '蝶引來生', type: 'skill', cost: [['pyro', 2]], use(c) { c.addStatus('彼岸蝶舞'); } },
    { name: '安神秘法', type: 'burst', cost: [['pyro', 3], ['energy', 3]],
      use(c) {
        const low = c.char.hp <= 6;                      // 生命值不多於6：傷害和治療各+1
        c.damage(low ? 5 : 4, 'pyro');
        c.heal(low ? 3 : 2);
      } },
  ],
  entities: {
    '彼岸蝶舞': {
      kind: 'status', duration: 2, element: 'pyro',
      text: '所附屬角色造成的物理傷害變為火元素傷害，且角色造成的火元素傷害+1。\n所附屬角色進行重擊時：目標角色附屬血梅香。\n持續回合：2',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('pyro'); },
      damageBonus(c, d) { if (d.by === c.char && d.element === 'pyro') d.add(1); },
      afterDamage(c, d) { if (d.by === c.char && d.skillType === 'normal' && d.charged) c.addStatus('血梅香', d.target); },
    },
    /* 放在敵方角色身上：c.me 是對方 */
    '血梅香': {
      kind: 'status', usage: 1, element: 'pyro',
      text: '結束階段：對所附屬角色造成1點火元素傷害。\n可用次數：1',
      endPhase(c) { c.damage(1, 'pyro', c.char); c.consume(); },
    },
  },
});
