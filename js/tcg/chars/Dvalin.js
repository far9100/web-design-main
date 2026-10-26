/* 特瓦林（技能說明：art/Invokation/Dvalin/skills.js）
   風龍滌流 → 準備長延滌流 → 準備終幕滌流（各需準備1個行動輪） */
defineCharacter('Invokation/Dvalin', {
  skills: [
    { name: '裂爪橫擊', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '暴風轟擊', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        const d = c.damage(2, 'anemo');
        if (d && d.target.alive) c.addStatus('坍毀', d.target);
      } },
    { name: '風龍滌流', type: 'skill', cost: [['anemo', 5]], use(c) { c.damage(2, 'anemo'); c.prepare('長延滌流'); } },
    /* wiki 的 kind 是空的（資料錯誤），照官方是元素爆發 */
    { name: '終天閉幕曲', type: 'burst', cost: [['anemo', 4], ['energy', 2]],
      use(c) {
        c.damage(5, 'anemo');
        for (const ch of c.oppStandby()) c.addStatus('坍毀', ch);
      } },
    { name: '長延滌流', type: 'skill', prepared: true,
      use(c) {
        /* 下一個敵方後臺角色（沒有後臺角色就打出戰角色） */
        c.damage(1, 'anemo', c.oppStandby().length ? c.next(c.oppActive) : c.oppActive);
        c.prepare('終幕滌流');
      } },
    { name: '終幕滌流', type: 'skill', prepared: true,
      use(c) { c.damage(2, 'anemo', c.oppStandby().length ? c.prev(c.oppActive) : c.oppActive); } },   // 上一個敵方後臺角色
  ],
  entities: {
    /* 附屬在敵方角色身上（屬於對方） */
    '坍毀': {
      kind: 'status', usage: 1, element: 'anemo',
      text: '所附屬角色受到的物理傷害或風元素傷害+2。\n可用次數：1',
      damageBonus(c, d) {
        if (d.target !== c.char || (d.element !== 'physical' && d.element !== 'anemo')) return;
        d.add(2);
        c.consume();
      },
    },
  },
});
