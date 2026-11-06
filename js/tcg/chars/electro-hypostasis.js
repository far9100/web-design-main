/* 無相之雷（技能說明：art/invokation/electro-hypostasis/skills.js） */
defineCharacter('invokation/electro-hypostasis', {
  skills: [
    { name: '雷晶投射', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(1, 'electro'); } },
    { name: '猜拳三連擊', type: 'skill', cost: [['electro', 5]],
      use(c) { c.damage(2, 'electro'); c.prepare('猜拳三連擊 · 剪刀'); } },     // 剪刀放出來後再準備布
    { name: '靂霆鎮鎖', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'electro'); c.summon('雷鎖鎮域'); } },
    { name: '雷晶核心', type: 'passive', battleStart(c) { c.addStatus('雷晶核心'); } },
    { name: '猜拳三連擊 · 剪刀', type: 'skill', prepared: true,
      use(c) { c.damage(2, 'electro'); c.prepare('猜拳三連擊 · 布'); } },
    { name: '猜拳三連擊 · 布', type: 'skill', prepared: true, use(c) { c.damage(3, 'electro'); } },
  ],
  entities: {
    '雷鎖鎮域': {
      kind: 'summon', usage: 2, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n可用次數：2\n此召喚物在場時：敵方執行「切換角色」行動的元素骰費用+1。（每回合1次）',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
      cost(c, q) {
        if (q.kind !== 'switch' || q.who !== c.op.who || c.usedThisRound('加費')) return;
        q.raise(1);
        q.commits.push(() => c.perRound('加費'));                 // 真的切換了才算用掉這回合的次數
      },
    },
    '雷晶核心': {
      kind: 'status', element: 'electro',
      text: '所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到1點生命值。',
      beforeDefeat(c, e) {
        if (e.char !== c.char || e.saved) return;
        e.prevent(1);
        c.remove();
      },
    },
  },
});
