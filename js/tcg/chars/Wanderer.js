/* 流浪者（技能說明：art/Invokation/Wanderer/skills.js） */
defineCharacter('Invokation/Wanderer', {
  skills: [
    { name: '行幡鳴弦', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '羽畫 · 風姿華歌', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(2, 'anemo'); c.addStatus('優風傾姿'); } },
    { name: '狂言 · 式樂五番', type: 'burst', cost: [['anemo', 3], ['energy', 3]],
      use(c) {
        const st = c.status('優風傾姿');
        if (st) c.remove(st);                            // 附屬有優風傾姿：移除並使此傷害+1
        c.damage(st ? 8 : 7, 'anemo');
      } },
  ],
  entities: {
    '優風傾姿': {
      kind: 'status', usage: 2, element: 'anemo',
      text: '所附屬角色進行「普通攻擊」時：造成的傷害+2；如果敵方存在後臺角色，則此技能改為對下一個敵方後臺角色造成傷害。\n可用次數：2',
      damageTarget(c, d) {
        if (d.by === c.char && d.skillType === 'normal' && c.oppStandby().length) d.target = c.next(c.oppActive);
      },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(2); },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal') c.consume(); },
    },
  },
});
