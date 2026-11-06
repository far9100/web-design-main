/* 艾爾海森（技能說明：art/invokation/alhaitham/skills.js）
   琢光鏡疊加的是持續回合（最多 3），所以自己算好 duration 再加上去 */
defineCharacter('invokation/alhaitham', {
  skills: [
    { name: '溯因反繹法', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '共相 · 理式摹寫', type: 'skill', cost: [['dendro', 3]],
      use(c) {
        c.damage(2, 'dendro');
        const old = c.status('琢光鏡');
        c.addStatus('琢光鏡', c.char, { duration: Math.min(3, (old ? old.duration : 0) + 2) });
      } },
    { name: '殊境 · 顯像縛結', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) {
        const old = c.status('琢光鏡');
        const n = old ? old.duration : 0;                      // 消耗的持續回合：傷害 +n
        if (old) c.remove(old);
        c.damage(4 + n, 'dendro');
        if (c.status('正理') && n >= 1) c.addStatus('琢光鏡', c.char, { duration: 3 });   // 天賦「正理」：消耗了至少1回合就總是附屬3回合
        else if (n < 3) c.addStatus('琢光鏡', c.char, { duration: 3 - n });   // 0/1/2 → 附屬 3/2/1 回合
      } },
  ],
  entities: {
    '琢光鏡': {
      kind: 'status', duration: 2, element: 'dendro',
      text: '角色造成的物理傷害變為草元素傷害。\n角色普通攻擊後：造成1點草元素傷害。如果此技能為重擊，則使此狀態的持續回合+1。\n持續回合：2（可疊加，最多疊加到3回合）',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('dendro'); },
      afterSkill(c, e) {
        if (e.char !== c.char || e.type !== 'normal') return;
        c.damage(1, 'dendro');
        if (e.charged && c.entity.duration < 3) {
          c.entity.duration += 1;
          c.touch();
        }
      },
    },
  },
});
