/* 基尼奇（技能說明：art/invokation/kinich/skills.js） */
{
  /* 最近的敵方角色：和附屬角色位置（第幾位）最近的活著的敵方角色；一樣近的取左邊的 */
  const nearestFoe = c => {
    const at = c.char.index;
    return c.oppAlive().sort((a, b) => Math.abs(a.index - at) - Math.abs(b.index - at) || a.index - b.index)[0] || null;
  };

  defineCharacter('invokation/kinich', {
    skills: [
      { name: '夜陽鬥技', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '懸獵 · 遊騁高狩', type: 'skill', cost: [['dendro', 3]],
        use(c) {
          c.addStatus('鉤索連接');
          c.enterNightsoul(0);
          c.damage(1, 'dendro');
          /* 選一個我方角色（照位置排；選自己就不換），然後交換位置 */
          const list = c.alive();
          if (list.length < 2) return;
          c.pick(list.map(ch => ch.name), (c2, name) => {
            const other = c2.chars.find(ch => ch.name === name);
            if (other && other !== c2.char && other.alive && c2.char.alive) c2.swapPositions(c2.char, other);
          });
        } },
      { name: '向偉大聖龍致意', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) { c.damage(1, 'dendro'); c.summon('偉大聖龍阿喬'); } },
    ],
    entities: {
      '鉤索連接': {
        kind: 'status', duration: 2, element: 'dendro',
        text: '敵方受到燃燒反應傷害或我方其他角色使用特技後：附屬角色獲得1點「夜魂值」。\n當夜魂值等於2點時：附屬角色附屬鉤索準備，隨後消耗2點「夜魂值」。（附屬鉤索準備後，我方角色選擇行動前，若附屬角色為出戰角色：對最近的敵方角色造成3點草元素傷害）\n持續回合：2',
        afterDamage(c, d) { if (d.to === c.op && d.reaction === 'burning') c.gainNightsoul(1); },
        afterTechnique(c, e) { if (e.who === c.me.who && e.char !== c.char) c.gainNightsoul(1); },
        nightsoulGain(c, e) {
          if (e.char !== c.char || c.nightsoul() < 2) return;
          c.addStatus('鉤索準備');
          c.useNightsoul(2);
        },
      },
      '鉤索準備': {
        kind: 'status', usage: 1, element: 'dendro',
        text: '我方角色選擇行動前，若附屬角色為出戰角色：對最近的敵方角色造成3點草元素傷害。',
        turnStart(c, e) {
          if (e.who !== c.me.who || !c.isActive) return;
          const target = nearestFoe(c);
          if (!target) return;
          c.damage(3, 'dendro', target);
          c.consume();
        },
      },
      '偉大聖龍阿喬': {
        kind: 'summon', usage: 2, element: 'dendro',
        text: '結束階段：造成1點草元素傷害，然後對敵方下一個角色造成1點草元素傷害。\n可用次數：2',
        endPhase(c) {
          const first = c.oppActive;
          c.damage(1, 'dendro', first);
          const next = first ? c.next(first) : null;
          if (next) c.damage(1, 'dendro', next);
          c.consume();
        },
      },
    },
  });
}
