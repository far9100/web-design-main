/* 納西妲（技能說明：art/invokation/nahida/skills.js）
   蘊種印放在敵方角色身上，屬於敵方（handler 裡 c.me 是被附屬的那一方） */
defineCharacter('invokation/nahida', {
  skills: [
    { name: '行相', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(1, 'dendro'); } },
    { name: '所聞遍計', type: 'skill', cost: [['dendro', 3]],
      use(c) {
        const target = c.oppActive;
        const had = Boolean(c.status('蘊種印', target));         // 附屬前已經有蘊種印：改為所有敵方角色附屬
        c.damage(2, 'dendro', target);
        for (const ch of had ? c.oppAlive() : [target]) c.addStatus('蘊種印', ch);
      } },
    { name: '所聞遍計 · 真如', type: 'skill', cost: [['dendro', 5]],
      use(c) {
        c.damage(3, 'dendro');
        for (const ch of c.oppAlive()) c.addStatus('蘊種印', ch);
      } },
    { name: '心景幻成', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) { c.damage(4, 'dendro'); c.addCombat('摩耶之殿'); } },
  ],
  entities: {
    '蘊種印': {
      kind: 'status', usage: 2, element: 'dendro',
      text: '任意具有「蘊種印」的所在陣營角色受到元素反應傷害後：對所附屬角色造成1點穿透傷害。\n可用次數：2',
      /* 受傷的角色身上有蘊種印就記在這次傷害上（被擊倒時狀態會先被移除，所以先記） */
      damageBonus(c, d) { if (d.target === c.char && d.reaction) d.tags.seed = true; },
      afterDamage(c, d) {
        if (d.to !== c.me || !d.reaction || !d.tags.seed) return;
        c.damage(1, 'piercing', c.char);
        c.consume();
      },
    },
    '摩耶之殿': {
      kind: 'combat', duration: 2, element: 'dendro',
      text: '我方引發元素反應時：傷害額外+1。\n持續回合：2',
      damageBonus(c, d) { if (d.from === c.me && d.to === c.op && d.reaction) d.add(1); },
    },
  },
});
