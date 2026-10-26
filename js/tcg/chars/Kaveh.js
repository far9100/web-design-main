/* 卡維（技能說明：art/Invokation/Kaveh/skills.js） */
{
  /* 我方場上的草原核，或妮露的豐穰之核（妮露的規則檔不在時 c.find 會丟錯，所以包 try） */
  const coreOf = c => {
    const dendroCore = c.find('草原核');
    if (dendroCore) return dendroCore;
    try { return c.find('Invokation/Nilou/豐穰之核'); } catch (error) { return null; }
  };

  defineCharacter('Invokation/Kaveh', {
    skills: [
      { name: '旋規設矩', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '畫則巧施', type: 'skill', cost: [['dendro', 3]], use(c) { c.damage(2, 'dendro'); c.addCombat('迸發掃描'); } },
      { name: '繁繪隅穹', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) {
          c.damage(3, 'dendro');
          c.addStatus('梅赫拉克的助力');
          c.addCombat('迸發掃描', { usage: 2 });
        } },
    ],
    entities: {
      '迸發掃描': {
        kind: 'combat', usage: 1, stack: 3, element: 'dendro',
        text: '雙方選擇行動前：如果我方場上存在草原核或豐穰之核，則使其可用次數-1，並捨棄我方牌庫頂部的1張卡牌。然後，造成所捨棄卡牌目前元素骰費用+1的草元素傷害。\n可用次數：1（可疊加，最多疊加到3次）',
        turnStart(c) {
          const core = coreOf(c);
          if (!core) return;
          c.consume(1, core);
          const [card] = c.mill(1);
          c.damage((card ? c.cardCost(card) : 0) + 1, 'dendro');
          c.consume();
        },
      },
      '梅赫拉克的助力': {
        kind: 'status', duration: 2, element: 'dendro',
        text: '角色「普通攻擊」造成的傷害+1，且造成的物理傷害變為草元素傷害。\n角色普通攻擊後：生成迸發掃描。\n持續回合：2',
        damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('dendro'); },
        damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
        afterSkill(c, e) { if (e.char === c.char && e.type === 'normal') c.addCombat('迸發掃描'); },
      },
    },
  });
}
