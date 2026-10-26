/* 麗莎（技能說明：art/Invokation/Lisa/skills.js） */
{
  /* 附屬引雷：第一次是2層，重複附屬時只疊加1層（最多4層） */
  const conduct = (c, target) => {
    if (!target) return;
    const old = c.status('引雷', target);
    if (old) c.addUsage(1, old);
    else c.addStatus('引雷', target);
  };

  defineCharacter('Invokation/Lisa', {
    skills: [
      { name: '指尖雷暴', type: 'normal', cost: [['electro', 1], ['same', 2]],
        use(c) { c.damage(1, 'electro'); conduct(c, c.oppActive); } },
      { name: '蒼雷', type: 'skill', cost: [['electro', 3]],
        use(c) {
          c.damage(2, 'electro');
          /* 傷害移除了引雷之後再看：敵方出戰角色沒有引雷就附屬 */
          if (c.oppActive && !c.status('引雷', c.oppActive)) c.addStatus('引雷', c.oppActive);
        } },
      { name: '薔薇的雷光', type: 'burst', cost: [['electro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'electro'); c.summon('薔薇雷光'); conduct(c, c.oppActive); } },
    ],
    entities: {
      '引雷': {
        kind: 'status', usage: 2, stack: 4, element: 'electro',
        text: '此狀態初始具有2層「引雷」；重複附屬時，疊加1層「引雷」。「引雷」最多可以疊加到4層。\n結束階段：疊加1層「引雷」。\n所附屬角色受到蒼雷或薔薇雷光的傷害時：移除此狀態，每層「引雷」使此傷害+1。',
        endPhase(c) { c.addUsage(1); },
        damageBonus(c, d) {
          if (d.target !== c.char) return;
          const bySkill = d.skill && d.skill.name === '蒼雷' && d.skill.scope === 'Invokation/Lisa';
          const bySummon = d.source && d.source.def === c.def('薔薇雷光');
          if (!bySkill && !bySummon) return;
          d.add(c.usage);
          c.remove();
        },
      },
      '薔薇雷光': {
        kind: 'summon', usage: 2, element: 'electro',
        text: '結束階段：造成2點雷元素傷害。\n可用次數：2',
        endPhase(c) { c.damage(2, 'electro'); c.consume(); },
      },
    },
  });
}
