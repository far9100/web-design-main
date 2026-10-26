/* 芭芭拉（技能說明：art/Invokation/Barbara/skills.js） */
defineCharacter('Invokation/Barbara', {
  skills: [
    { name: '水之淺唱', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '演唱，開始♪', type: 'skill', cost: [['hydro', 3]], use(c) { c.damage(1, 'hydro'); c.summon('歌聲之環'); } },
    { name: '閃耀奇跡♪', type: 'burst', cost: [['hydro', 3], ['energy', 3]], use(c) { c.healAll(4); } },
  ],
  entities: {
    '歌聲之環': {
      kind: 'summon', usage: 2, element: 'hydro',
      text: '結束階段：治癒所有我方角色1點，然後對我方出戰角色附著水元素。\n可用次數：2',
      endPhase(c) {
        c.healAll(1);
        c.apply('hydro', c.active);
        c.consume();
      },
    },
  },
});
