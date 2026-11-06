/* 五郎（技能說明：art/invokation/gorou/skills.js） */
{
  /* 生成大將旗指物：已經在場的話持續回合 +2（最多疊加到 3 回合） */
  const raiseBanner = c => {
    const old = c.find('大將旗指物');
    c.addCombat('大將旗指物', { duration: Math.min(3, (old ? old.duration : 0) + 2) });
  };

  defineCharacter('invokation/gorou', {
    skills: [
      { name: '呲牙裂扇箭', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '犬坂吠吠方圓陣', type: 'skill', cost: [['geo', 3]], use(c) { c.damage(2, 'geo'); raiseBanner(c); } },
      { name: '獸牙逐突形勝戰法', type: 'burst', cost: [['geo', 3], ['energy', 2]],
        use(c) { c.damage(2, 'geo'); raiseBanner(c); c.summon('大將威儀'); } },
    ],
    entities: {
      '大將旗指物': {
        kind: 'combat', duration: 2, element: 'geo',
        text: '我方角色造成的岩元素傷害+1。\n持續回合：２（可疊加，最多疊加到3回合）',
        damageBonus(c, d) { if (d.by && d.from === c.me && d.element === 'geo') d.add(1); },
      },
      '大將威儀': {
        kind: 'summon', usage: 2, element: 'geo',
        text: '結束階段：造成1點岩元素傷害；如果隊伍中存在2名岩元素角色，則生成結晶。\n可用次數：2',
        endPhase(c) {
          c.damage(1, 'geo');
          if (c.alive().filter(ch => ch.element === 'geo').length >= 2) c.addCombat('結晶');
          c.consume();
        },
      },
    },
  });
}
