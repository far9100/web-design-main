/* 杜林（技能說明：art/Invokation/Durin/skills.js）
   wiki 只有英文：技能、狀態的名稱和說明是自己翻的。
   兩個元素爆發同時只有一個能用：記在角色的 vars.burst（一開始是純淨之理，普通攻擊後換晦暗之理、元素戰技後換回純淨之理） */
defineCharacter('Invokation/Durin', {
  element: 'pyro', weapon: '單手劍',
  init(ch) { ch.vars.burst = '純淨'; },
  label: ch => `元素爆發：${ch.vars.burst === '晦暗' ? '晦暗之理' : '純淨之理'}`,
  skills: [
    { name: '輝翼斬', type: 'normal', cost: [['pyro', 1], ['same', 2]],
      text: '造成2點物理傷害。',
      use(c) { c.damage(2); } },
    { name: '二元形態・聚合與分離', type: 'skill', cost: [['pyro', 3]],
      text: '造成3點火元素傷害，本角色附屬本質嬗變。\n\n本質嬗變\n狀態\n所附屬角色使用普通攻擊時：造成1點火元素傷害。\n所附屬角色使用元素戰技時：生成1層高效切換。',
      use(c) { c.damage(3, 'pyro'); c.addStatus('本質嬗變'); } },
    { name: '純淨之理・隨光流轉', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      text: '造成1點火元素傷害，生成純淨之證。\n\n純淨之證\n出戰狀態\n我方角色使用技能後：造成1點火元素傷害。\n可用次數：4',
      available: c => c.char.vars.burst !== '晦暗',
      use(c) { c.damage(1, 'pyro'); c.addCombat('純淨之證'); } },
    { name: '晦暗之理・如星悶燃', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      text: '造成3點火元素傷害，生成晦暗之拒。\n\n晦暗之拒\n出戰狀態\n我方宣布回合結束時：造成3點火元素傷害。\n可用次數：1',
      available: c => c.char.vars.burst === '晦暗',
      use(c) { c.damage(3, 'pyro'); c.addCombat('晦暗之拒'); } },
    { name: '神算之光・顯化', type: 'passive',
      text: '【被動】此角色使用普通攻擊後：將元素爆發切換為晦暗之理・如星悶燃。\n此角色使用元素戰技後：將元素爆發切換為純淨之理・隨光流轉。',
      afterSkill(c, e) {
        if (e.char !== c.char) return;
        if (e.type === 'normal') c.char.vars.burst = '晦暗';
        else if (e.type === 'skill') c.char.vars.burst = '純淨';
      } },
  ],
  entities: {
    '本質嬗變': {
      kind: 'status', element: 'pyro',
      text: '所附屬角色使用普通攻擊時：造成1點火元素傷害。\n所附屬角色使用元素戰技時：生成1層高效切換。',
      beforeSkill(c) { c.vars.armed = true; },          // 技能開始前就在場上才算（生成它的那次元素戰技不觸發）
      afterSkill(c, e) {
        if (e.char !== c.char || !c.vars.armed) return;
        if (e.type === 'normal') c.damage(1, 'pyro');
        else if (e.type === 'skill') c.addCombat('高效切換');
      },
    },
    '高效切換': {
      kind: 'combat', usage: 1, stack: true,
      text: '我方下次執行「切換角色」行動時：少花費1個元素骰。（可疊加，沒有上限）',
      cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.reduce(1, () => c.consume()); },
    },
    '純淨之證': {
      kind: 'combat', usage: 4, element: 'pyro',
      text: '我方角色使用技能後：造成1點火元素傷害。\n可用次數：4',
      beforeSkill(c) { c.vars.armed = true; },
      afterSkill(c, e) {
        if (e.who !== c.me.who || !c.vars.armed) return;
        c.damage(1, 'pyro');
        c.consume();
      },
    },
    '晦暗之拒': {
      kind: 'combat', usage: 1, element: 'pyro',
      text: '我方宣布回合結束時：造成3點火元素傷害。\n可用次數：1',
      declareEnd(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(3, 'pyro');
        c.consume();
      },
    },
  },
});
