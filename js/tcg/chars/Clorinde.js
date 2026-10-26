/* 克洛琳德（技能說明：art/Invokation/Clorinde/skills.js） */
{
  const fromVigil = h => Boolean(h.skill && h.skill.name === '狩夜之巡' && h.skill.scope === 'Invokation/Clorinde');

  defineCharacter('Invokation/Clorinde', {
    skills: [
      { name: '逐影之誓', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(1); } },   // 附屬夜巡時少花費1個：寫在夜巡
      { name: '狩夜之巡', type: 'skill', cost: [['electro', 2]],
        use(c) {
          c.addStatus('夜巡');
          const bond = c.status('生命之契');
          const n = Math.min(4, bond ? bond.usage : 0);
          if (bond) c.remove(bond);
          /* 根據移除的層數造成傷害並治療自身（最多4點）；沒有移除就沒有傷害 */
          if (n > 0) {
            c.damage(n, 'electro');
            c.heal(n);
          }
        } },
      { name: '殘光將終', type: 'burst', cost: [['electro', 3], ['energy', 2]],
        use(c) { c.damage(3, 'electro'); c.addStatus('生命之契', c.char, { usage: 4 }); } },
    ],
    entities: {
      '夜巡': {
        kind: 'status', duration: 1, element: 'electro',
        text: '角色受到狩夜之巡以外的治療時，改為附屬等量的生命之契。\n所附屬角色使用普通攻擊時：造成的物理傷害變為雷元素傷害，並使自身附屬2層生命之契。\n持續回合：1',
        cost(c, q) {
          if (q.kind === 'skill' && q.char === c.char && q.skill.name === '逐影之誓') q.reduce(1);
        },
        healBonus(c, h) {
          if (h.target !== c.char || h.kind !== 'normal' || h.canceled || fromVigil(h)) return;
          const n = h.value;
          h.cancel();
          if (n > 0) c.addStatus('生命之契', c.char, { usage: n });
        },
        damageElement(c, d) {
          if (d.by === c.char && d.skillType === 'normal' && d.element === 'physical') d.setElement('electro');
        },
        afterSkill(c, e) {
          if (e.char === c.char && e.type === 'normal') c.addStatus('生命之契', c.char, { usage: 2 });
        },
      },
      '生命之契': {
        kind: 'status', usage: 1, stack: true,
        text: '所附屬角色受到治療時：此效果每有1次可用次數，就消耗1次，以抵消1點所受到的治療。（無法抵消復甦或分配生命值引發的治療）\n可用次數：1（可疊加，沒有上限）。',
        healBonus(c, h) {
          if (h.target !== c.char || h.kind !== 'normal' || h.canceled || !(h.value > 0)) return;
          if (c.status('夜巡') && !fromVigil(h)) return;              // 夜巡會把這次治療改成生命之契
          const n = Math.min(c.usage, h.value);
          h.add(-n);
          c.consume(n);
        },
      },
    },
  });
}
