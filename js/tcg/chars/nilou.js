/* 妮露（技能說明：art/invokation/nilou/skills.js） */
defineCharacter('invokation/nilou', {
  skills: [
    { name: '弦月舞步', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '七域舞步', type: 'skill', cost: [['hydro', 3]],
      use(c) {
        c.damage(3, 'hydro');
        const els = c.chars.map(ch => ch.element);         // 隊伍裡的角色（包含被擊倒的）
        if (els.includes('hydro') && els.includes('dendro') && els.every(el => el === 'hydro' || el === 'dendro')) c.addCombat('金杯的豐饋');
      } },
    { name: '浮蓮舞步 · 遠夢聆泉', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) {
        const d = c.damage(2, 'hydro');
        if (d) c.addStatus('永世流沔', d.target);
      } },
  ],
  entities: {
    '金杯的豐饋': {
      kind: 'combat', element: 'dendro',
      text: '敵方角色受到綻放反應時：我方不再生成草原核，而是改為召喚豐穰之核。',
      convertReaction(c, r) { if (r.reaction === 'bloom' && r.target.owner === c.op) r.noEffect = true; },
      reaction(c, d) { if (d.reaction === 'bloom' && d.target.owner === c.op) c.summon('豐穰之核'); },
    },
    '豐穰之核': {
      kind: 'summon', usage: 1, stack: 3, element: 'dendro',
      text: '結束階段：造成2點草元素傷害。\n可用次數：1（可疊加，最多疊加到3次）\n我方宣布結束時：如果此牌的可用次數至少為2，則造成2點草元素傷害。（需消耗可用次數）',
      endPhase(c) { c.damage(2, 'dendro'); c.consume(); },
      declareEnd(c, e) {
        if (e.who !== c.me.who || !(c.usage >= 2)) return;
        c.damage(2, 'dendro');
        c.consume();
      },
    },
    /* 附屬在敵方角色身上（屬於對方）：c.char 是被附屬的角色 */
    '永世流沔': {
      kind: 'status', usage: 1, element: 'hydro',
      text: '結束階段：對所附屬角色造成2點水元素傷害。\n可用次數：1',
      endPhase(c) {
        c.damage(2, 'hydro', c.char);
        c.consume();
      },
    },
  },
});
