/* 愚人眾·藏鏡仕女（技能說明：art/invokation/mirror-maiden/skills.js） */
defineCharacter('invokation/mirror-maiden', {
  skills: [
    { name: '水彈', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '瀲波綻放', type: 'skill', cost: [['hydro', 3]],
      use(c) {
        const target = c.oppActive;
        c.damage(3, 'hydro', target);
        /* 同一方場上最多存在一個：先移除對方其他角色身上的 */
        for (const ch of c.oppChars) {
          const old = c.status('水光破鏡', ch);
          if (old && ch !== target) c.remove(old);
        }
        c.addStatus('水光破鏡', target);
      } },
    { name: '粼鏡折光', type: 'burst', cost: [['hydro', 3], ['energy', 2]], use(c) { c.damage(5, 'hydro'); } },
  ],
  entities: {
    '水光破鏡': {
      kind: 'status', duration: 2, element: 'hydro',
      text: '所附屬角色切換到其他角色時：需要多花費1個元素骰。\n持續回合：2\n（同一方場上最多存在一個此狀態）',
      cost(c, q) { if (q.kind === 'switch' && q.from === c.char) q.raise(1); },
    },
  },
});
