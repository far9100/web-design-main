/* 夢見月瑞希（技能說明：art/invokation/yumemizuki-mizuki/skills.js） */
defineCharacter('invokation/yumemizuki-mizuki', {
  skills: [
    { name: '夢我夢心', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '秋沙歌枕巡禮', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(2, 'anemo'); c.addStatus('夢浮'); } },
    { name: '安樂秘湯療法', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(3, 'anemo'); c.createCard('夢見風名物點心', 'top'); c.summon('小貘'); } },
  ],
  entities: {
    '夢浮': {
      kind: 'status', usage: 1, element: 'anemo',
      text: '我方宣布結束時：將所附屬角色切換為出戰角色，並造成1點風元素傷害。\n可用次數：1',
      declareEnd(c, e) {
        if (e.who !== c.me.who) return;
        c.switchTo(c.char);
        c.damage(1, 'anemo');
        c.consume();
      },
    },
    '小貘': {
      kind: 'summon', usage: 3, element: 'anemo',
      text: '結束階段：生成1張夢見風名物點心，將其置於我方牌組頂部。\n可用次數：3',
      endPhase(c) { c.createCard('夢見風名物點心', 'top'); c.consume(); },
    },
  },
  cards: {
    '夢見風名物點心': {
      kind: 'event', cost: [['same', 0]],
      text: '此卡牌進入手牌時：如果我方出戰角色生命值大於5，則造成1點風元素傷害；否則治療我方出戰角色2點。效果結算後抽1張牌，隨後棄置此卡牌。',
      onEnterHand(c, card) {
        const mine = c.active;
        if (mine && mine.hp > 5) c.damage(1, 'anemo');
        else if (mine) c.heal(2, mine);
        c.draw(1);
        c.discard(card);
      },
    },
  },
});
