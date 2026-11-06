/* 絲柯克（技能說明：art/invokation/skirk/skills.js）
   不能獲得充能（元素爆發的費用沒有充能，所以充能上限是 0），改累積蛇之狡謀：記在角色的 vars.serpent，最多 7。
   元素爆發平常是極惡技 · 滅（wiki 的 kind 是空的，label 寫元素爆發）；附屬七相一閃時換成極惡技 · 盡（available 切換） */
{
  const SKIRK = 'invokation/skirk';
  const skirkOf = c => c.chars.find(ch => ch.path === SKIRK && ch.alive) || null;
  const serpent = ch => (ch && ch.vars.serpent) || 0;
  const addSerpent = (ch, n) => { if (ch) ch.vars.serpent = Math.max(0, Math.min(7, serpent(ch) + n)); };
  /* 原本的元素骰費用（不算費用降低、增加） */
  const baseCost = card => (CARD_RULES[card.id].cost || []).reduce((n, [kind, v]) => n + (kind === 'energy' ? 0 : v), 0);
  const reactions = d => ['frozen', 'superconduct'].includes(d.reaction)
    || (['swirl', 'crystallize'].includes(d.reaction) && d.with === 'cryo');

  defineCharacter(SKIRK, {
    label: ch => `蛇之狡謀：${serpent(ch)}`,
    skills: [
      { name: '極惡技 · 斷', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '極惡技 · 閃', type: 'skill', cost: [['cryo', 2]],
        canUse: c => c.usedThisRound('閃') === 0,              // 每回合1次
        use(c) {
          c.perRound('閃');
          addSerpent(c.char, 2);
          c.createCard('諸武相授');
        } },
      /* 花費：3點冰元素＋所有蛇之狡謀（至少要有1點） */
      { name: '極惡技 · 滅', type: 'burst', cost: [['cryo', 3]],
        available: c => !c.status('七相一閃'),
        canUse: c => serpent(c.char) > 0,
        energyCost(c) {
          c.char.vars.spent = serpent(c.char);
          c.char.vars.serpent = 0;
        },
        use(c) {
          const n = c.char.vars.spent || 0;
          c.char.vars.spent = 0;
          c.damage(n, 'cryo');
          c.damageStandby(n >= 7 ? 3 : 2);
        } },
      { name: '極惡技 · 盡', type: 'burst', cost: [['cryo', 1]],
        available: c => Boolean(c.status('七相一閃')),
        use(c) {
          /* 「將2個非萬能元素骰轉化為冰元素骰」：骰子都是萬能骰子，沒有效果 */
          const cards = c.shuffle(c.hand.filter(card => baseCost(card) === 0)).slice(0, 2);
          for (const card of cards) {
            addSerpent(c.char, 1);
            c.discard(card);
          }
        } },
      { name: '理外之理', type: 'passive',
        reaction(c, d) {
          if (d.from === c.me && reactions(d) && c.perRound('虛境裂隙', 3)) c.createCard('虛境裂隙');
        } },
    ],
    entities: {
      '七相一閃': {
        kind: 'status', duration: 1, element: 'cryo',
        text: '所附屬角色使用普通攻擊時：造成的物理傷害變為冰元素傷害。若可能，消耗至多2點蛇之狡謀，每消耗1點，則少花費1個無色元素。\n自身元素爆發切換為極惡技 · 盡。\n持續回合：1',
        damageElement(c, d) { if (d.by === c.char && d.skillType === 'normal' && d.element === 'physical') d.setElement('cryo'); },
        cost(c, q) {
          if (q.kind !== 'skill' || q.char !== c.char || q.type !== 'normal') return;
          const n = Math.min(2, serpent(c.char), q.dice);
          if (n > 0) q.reduce(n, () => addSerpent(c.char, -n));
        },
      },
    },
    cards: {
      '諸武相授': {
        kind: 'event', cost: [['same', 0]],
        text: '我方絲柯克附屬七相一閃。\n回合開始或我方執行切換後：捨棄此牌，獲得1點蛇之狡謀。',
        canPlay: c => Boolean(skirkOf(c)),
        play(c) { c.addStatus('七相一閃', skirkOf(c)); },
        inHand: {
          actionPhaseStart(c) {
            addSerpent(skirkOf(c), 1);
            c.discard(c.card);
          },
          afterSwitch(c, e) {
            if (e.who !== c.me.who || e.cause === 'forced') return;   // 被對方強制切換不算「我方執行切換」
            addSerpent(skirkOf(c), 1);
            c.discard(c.card);
          },
        },
      },
      '虛境裂隙': {
        kind: 'event', cost: [['same', 0]], combat: true,
        text: '戰鬥行動：我方手牌中存在目前元素骰費用為3的手牌時，捨棄1張目前元素骰費用為3的手牌，我方絲柯克獲得2點蛇之狡謀。',
        canPlay: c => c.hand.some(card => card !== c.card && c.cardCost(card) === 3),
        play(c) {
          const card = c.random(c.hand.filter(x => c.cardCost(x) === 3));
          if (!card) return;
          addSerpent(skirkOf(c), 2);
          c.discard(card);
        },
      },
    },
  });
}
