/* 溫迪（技能說明：art/invokation/venti/skills.js） */
defineCharacter('invokation/venti', {
  skills: [
    { name: '神代射術', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '高天之歌', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(2, 'anemo'); c.addCombat('風域'); } },
    { name: '風神之詩', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(2, 'anemo'); c.summon('暴風之眼'); } },
  ],
  entities: {
    '風域': {
      kind: 'combat', usage: 2, element: 'anemo',
      text: '我方執行「切換角色」行動時：少花費1個元素骰。\n可用次數：2',
      cost(c, q) {
        if (q.kind !== 'switch' || q.who !== c.me.who) return;
        q.reduce(1, () => {
          /* 緒風之擁（天賦）：風域觸發後，本回合我方角色下次普通攻擊少花費1個骰子（記在天賦的 vars.on） */
          const talent = c.find('緒風之擁');
          if (talent) { talent.vars.on = true; c.touch(talent); }
          c.consume();
        });
      },
    },
    '暴風之眼': {
      kind: 'summon', usage: 2, element: 'anemo',
      text: '結束階段：造成2點風元素傷害，對方切換到距離我方出戰角色最近的角色。\n可用次數：2\n我方角色或召喚物引發擴散反應後：轉換此牌的元素類型，改為造成被擴散的元素類型的傷害。（離場前僅限一次）',
      label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
      endPhase(c) {
        c.damage(2, c.vars.element || 'anemo');
        /* 對方切換到位置離我方出戰角色最近的角色（一樣近的取靠前的）；出戰角色被擊倒的話由對方自己選 */
        const mine = c.active;
        const foe = c.oppActive;
        if (mine && foe && foe.alive) {
          const near = c.oppAlive().sort((a, b) => Math.abs(a.index - mine.index) - Math.abs(b.index - mine.index) || a.index - b.index)[0];
          c.switchTo(near, c.op);
        }
        c.consume();
      },
      /* 我方角色（技能）或召喚物引發擴散後：轉換為被擴散的元素（只轉換一次） */
      reaction(c, d) {
        if (c.vars.element || d.reaction !== 'swirl' || d.from !== c.me || !(d.by || d.summon)) return;
        c.vars.element = d.with;
        c.touch();
      },
    },
  },
});
