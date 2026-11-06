/* 無相之水（技能說明：art/invokation/hydro-hypostasis/skills.js）
   wiki 只有英文：技能、狀態、召喚物的名稱和說明是自己翻的 */
defineCharacter('invokation/hydro-hypostasis', {
  element: 'hydro', weapon: '其他武器',
  skills: [
    { name: '水滴迸散', type: 'normal', cost: [['hydro', 1], ['same', 2]],
      text: '造成1點水元素傷害。',
      use(c) { c.damage(1, 'hydro'); } },
    { name: '洶湧潮汐', type: 'skill', cost: [['hydro', 3]],
      text: '造成2點水元素傷害，然後準備技能：漫溢。\n\n漫溢\n元素戰技\n造成1點水元素傷害。',
      use(c) { c.damage(2, 'hydro'); c.prepare('漫溢'); } },
    { name: '災厄潮汐', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      text: '造成3點水元素傷害，召喚水滴。\n\n水滴\n召喚物\n結束階段：如果我方無相之水沒有附屬水晶核心，則使其附屬水晶核心；否則，造成2點水元素傷害。\n可用次數：2',
      use(c) { c.damage(3, 'hydro'); c.summon('水滴'); } },
    { name: '水晶核心', type: 'passive',
      text: '【被動】戰鬥開始時，初始附屬水晶核心。水晶核心被消耗時，如果水滴在場：重新附屬水晶核心，並使水滴的可用次數-1。\n\n水晶核心\n狀態\n所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到1點生命值。',
      battleStart(c) { c.addStatus('水晶核心'); },
      entityRemoved(c, e) {
        if (e.host !== c.char || e.entity.def !== c.def('水晶核心')) return;
        const drop = c.find('水滴');
        if (!drop) return;
        c.banner();
        c.addStatus('水晶核心');
        c.consume(1, drop);
      } },
    { name: '漫溢', type: 'skill', prepared: true, text: '造成1點水元素傷害。', use(c) { c.damage(1, 'hydro'); } },
  ],
  entities: {
    '水晶核心': {
      kind: 'status', element: 'hydro',
      text: '所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到1點生命值。',
      beforeDefeat(c, e) {
        if (e.char !== c.char || e.saved) return;
        e.prevent(1);
        c.remove();
      },
    },
    '水滴': {
      kind: 'summon', usage: 2, element: 'hydro',
      text: '結束階段：如果我方無相之水沒有附屬水晶核心，則使其附屬水晶核心；否則，造成2點水元素傷害。\n可用次數：2',
      endPhase(c) {
        const host = c.chars.find(ch => ch.path === 'invokation/hydro-hypostasis' && ch.alive);
        if (host && c.status('水晶核心', host)) c.damage(2, 'hydro');
        else if (host) c.addStatus('水晶核心', host);
        c.consume();
      },
    },
  },
});
