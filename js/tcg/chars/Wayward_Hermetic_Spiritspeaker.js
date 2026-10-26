/* 靈覺隱修的迷者：主技能依 HoYoWiki；浮彩的六種強化依遊戲卡牌效果。
   強化以永久出戰狀態保存，角色被擊倒後仍有效。 */
{
  const EFFECTS = {
    '冰凌': '打出浮彩時：造成等於此狀態層數點冰元素傷害。',
    '多重': '打出浮彩時：召喚浮彩分身，其傷害等於此狀態層數。',
    '實像': '打出浮彩時：抓等於此狀態層數張牌。',
    '支柱': '打出浮彩時：額外生成等於此狀態層數層護盾。',
    '堅冰': '打出浮彩時：我方出戰角色附屬等於此狀態層數層戰鬥計劃。',
    '迅影': '打出浮彩時：賦予我方費用最高的1張隨機手牌等於此狀態層數層費用降低。',
  };
  const nameOf = key => `浮彩 · ${key}`;
  const layers = (c, key) => { const e = c.find(nameOf(key)); return e ? e.usage : 0; };
  const shield = (c, n) => {
    const old = c.me.combat.find(e => e.name === '護盾');
    if (old) c.addUsage(n, old);
    else c.addCombat('護盾', { usage: n });
  };
  const entities = {
    '護盾': { kind: 'combat', usage: 1, stack: true, shield: true, text: '為我方出戰角色提供1點護盾。（可疊加）' },
    '浮彩分身': {
      kind: 'summon', usage: 1, element: 'cryo',
      text: '結束階段：造成等於強化層數點冰元素傷害。\n可用次數：1',
      endPhase(c) { c.damage(c.vars.damage || 1, 'cryo'); c.consume(); },
    },
    '戰鬥計劃': {
      kind: 'status', usage: 1, stack: true,
      text: '所附屬角色下次使用技能少花費1個元素骰。\n可用次數：1（可疊加）',
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char) q.reduce(1, () => c.consume());
      },
    },
  };
  for (const [key, text] of Object.entries(EFFECTS)) entities[nameOf(key)] = { kind: 'combat', usage: 1, stack: true, text };
  defineCharacter('Invokation/Wayward_Hermetic_Spiritspeaker', {
    skills: [
      { name: '靈覺 · 寒星', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(1, 'cryo'); } },
      { name: '千變的浮彩', type: 'skill', cost: [['cryo', 3]],
        text: '造成1點冰元素傷害，將1張浮彩加入牌庫中第3張的位置。本局遊戲前4次使用此技能時，從3個隨機的浮彩強化效果中挑選1個。',
        use(c) {
          c.damage(1, 'cryo');
          c.createCard('浮彩', { at: 2 });
          if (c.perMatch('浮彩強化', 4)) {
            c.pick(c.shuffle(Object.keys(EFFECTS)).slice(0, 3).map(nameOf), (c2, chosen) => c2.addCombat(chosen));
          }
        } },
      { name: '沍寒的圖繪', type: 'burst', cost: [['cryo', 3], ['energy', 2]], use(c) { c.damage(4, 'cryo'); c.createCard('浮彩'); } },
      { name: '斑斕的絢影', type: 'passive',
        battleStart(c) {
          c.banner();
          const n = c.deck.length;
          for (const k of [3, 2, 1]) c.createCard('浮彩', { at: Math.round(n * k / 4) });
        } },
    ],
    entities,
    cards: {
      '浮彩': {
        kind: 'event', cost: [['cryo', 2]], combat: true,
        text: '戰鬥行動：生成2層護盾，並觸發已獲得的浮彩強化效果。',
        play(c) {
          shield(c, 2 + layers(c, '支柱'));
          const ice = layers(c, '冰凌'), echo = layers(c, '多重');
          if (ice) c.damage(ice, 'cryo');
          if (echo) c.summon('浮彩分身', { vars: { damage: echo } });
          const draw = layers(c, '實像'), plan = layers(c, '堅冰'), discount = layers(c, '迅影');
          if (draw) c.draw(draw);
          if (plan) c.addStatus('戰鬥計劃', c.active, { usage: plan });
          if (discount && c.hand.length) {
            const max = Math.max(...c.hand.map(card => c.cardCost(card)));
            c.reduceCost(c.random(c.hand.filter(card => c.cardCost(card) === max)), discount);
          }
        },
      },
    },
  });
}
