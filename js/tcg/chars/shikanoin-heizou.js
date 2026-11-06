/* 鹿野院平藏（技能說明：art/invokation/shikanoin-heizou/skills.js）
   變格有2層時，勠心拳是快速行動（付錢時消耗2層），接著輪到我方行動就放出勠心拳 · 蓄力，傷害+1 */
defineCharacter('invokation/shikanoin-heizou', {
  skills: [
    { name: '不動流格鬥術', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '勠心拳', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        c.vars.boost = c.vars.boostPaid === true;       // 這次用了2層變格：此次蓄力傷害+1
        c.vars.boostPaid = false;
        c.prepare('勠心拳 · 蓄力');
      } },
    { name: '聚風蹴', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) {
        const d = c.damage(4, 'anemo');
        const foe = c.oppActive;
        if (d && d.reaction === 'swirl' && foe && foe.alive) c.addStatus('聚風真眼', foe, { vars: { element: d.with } });
      } },
    { name: '反論稽古', type: 'passive',
      reaction(c, d) { if (d.reaction === 'swirl' && d.from === c.me) c.addStatus('變格'); },   // 風元素相關反應＝擴散
      damageBonus(c, d) { if (d.by === c.char && d.tags.boost) d.add(1); } },
    { name: '勠心拳 · 蓄力', type: 'skill', prepared: true,
      use(c) {
        const boost = c.vars.boost === true;
        c.vars.boost = false;
        c.damage(4, 'anemo', c.oppActive, { tags: { boost } });
      } },
  ],
  entities: {
    /* 附屬在敵方出戰角色身上（屬於對方）：vars.element 是被擴散的元素 */
    '聚風真眼': {
      kind: 'status', usage: 1, element: 'anemo',
      text: '所在陣營選擇行動前：對所附屬角色造成1點對應元素傷害，可用次數1。',
      label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
      turnStart(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(1, c.vars.element || 'anemo', c.char);
        c.consume();
      },
    },
    '變格': {
      kind: 'status', usage: 1, stack: true, element: 'anemo',
      text: '如果此狀態有2層，則消耗2層此狀態，並且本角色下次勠心拳將視為快速行動，並且此次勠心拳 · 蓄力傷害+1。（可疊加，沒有上限）',
      cost(c, q) {
        if (q.kind !== 'skill' || q.char !== c.char || q.skill.name !== '勠心拳' || c.usage < 2) return;
        q.makeFast(() => {
          c.consume(2);
          c.char.vars.boostPaid = true;
        });
      },
    },
  },
});
