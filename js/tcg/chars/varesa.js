/* 瓦雷莎（技能說明：art/invokation/varesa/skills.js） */
defineCharacter('invokation/varesa', {
  skills: [
    { name: '角力搏摔', type: 'normal', cost: [['electro', 1], ['same', 2]],
      use(c) {
        if (!c.plunging) { c.damage(1, 'electro'); return; }
        c.damage(2, 'electro');                                    // 下落攻擊：傷害+1，進入夜魂加持
        c.enterNightsoul(1);
      } },
    { name: '夜虹逐躍', type: 'skill', cost: [['electro', 3]],
      use(c) {
        c.damage(2, 'electro');
        c.addStatus('突馳烈進');
        c.enterNightsoul(1);
        c.switchNext();
      } },
    { name: '閃烈降臨！', type: 'burst', cost: [['electro', 3], ['energy', 3]],
      use(c) { c.damage(3, 'electro'); c.addStatus('極限驅動'); } },
    { name: '連勢，三重騰躍！', type: 'passive',
      afterSkill(c, e) {
        if (e.char !== c.char || c.nightsoul() !== 2) return;
        c.useNightsoul(2);
        c.addStatus('極限驅動');
        if (c.status('正義英雄的凱旋')) c.gainEnergy(1);   // 正義英雄的凱旋（天賦）：觸發後獲得1點充能
      } },
    { name: '閃烈降臨 · 大火山崩落', type: 'burst', prepared: true,
      use(c) {
        c.info.plunging = true;                                    // 此技能視為下落攻擊
        c.damage(3, 'electro');
      } },
  ],
  entities: {
    '突馳烈進': {
      kind: 'status', element: 'electro',
      text: '我方下次行動前，將所附屬角色切換為出戰角色。',
      turnStart(c, e) {
        if (e.who !== c.me.who) return;
        c.remove();
        c.switchTo(c.char);
      },
    },
    '極限驅動': {
      kind: 'status', usage: 1, element: 'electro',
      text: '瓦雷莎切換為「出戰角色」後：準備技能：閃烈降臨 · 大火山崩落。\n可用次數：1',
      afterSwitch(c, e) {
        if (e.to !== c.char) return;
        c.consume();
        c.prepare('閃烈降臨 · 大火山崩落');
      },
    },
  },
});
