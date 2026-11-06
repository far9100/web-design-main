/* 丘丘岩盔王（技能說明：art/invokation/stonehide-lawachurl/skills.js；技能名稱官方就是丘丘語） */
defineCharacter('invokation/stonehide-lawachurl', {
  skills: [
    { name: 'Plama Lawa', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: 'Movo Lawa', type: 'skill', cost: [['geo', 3]], use(c) { c.damage(3); } },
    { name: 'Upa Shato', type: 'burst', cost: [['geo', 3], ['energy', 2]], use(c) { c.damage(5); } },
    { name: '魔化：岩盔', type: 'passive',
      battleStart(c) { c.addStatus('岩盔'); c.addStatus('堅岩之力'); } },
  ],
  entities: {
    '岩盔': {
      kind: 'status', usage: 3, element: 'geo',
      text: '所附屬角色受到傷害時：抵消1點傷害。抵消岩元素傷害時，需額外消耗一次可用次數。\n可用次數：3',
      damageReduce(c, d) {
        if (d.target === c.char && d.reduce(1) > 0) c.consume(d.element === 'geo' ? 2 : 1);
      },
    },
    '堅岩之力': {
      kind: 'status', element: 'geo',
      text: '角色造成的物理傷害變為岩元素傷害。\n每回合一次：角色造成的傷害+1。\n角色所附屬的「岩盔」被移除後：也移除此狀態。',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('geo'); },
      damageBonus(c, d) { if (d.by === c.char && c.perRound('增傷')) d.add(1); },
      entityRemoved(c, e) { if (e.host === c.char && e.entity.name === '岩盔') c.remove(); },
    },
  },
});
