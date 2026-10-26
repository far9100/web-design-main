/* 芙寧娜（技能說明：art/Invokation/Furina/skills.js）
   形態記在角色的 vars.form：荒性（一開始）或芒性，用手牌「聖俗雜座」切換 */
defineCharacter('Invokation/Furina', {
  init(ch) { ch.vars.form = '荒性'; },
  label: ch => `始基力：${ch.vars.form}`,
  skills: [
    { name: '獨舞之邀', type: 'normal', cost: [['hydro', 1], ['same', 2]],
      use(c) {
        c.damage(2);
        /* 每回合1次：如果手牌中沒有聖俗雜座，則生成手牌聖俗雜座 */
        if (!c.hand.some(card => c.cardName(card) === '聖俗雜座') && c.perRound('聖俗雜座')) c.createCard('聖俗雜座');
      } },
    { name: '孤心沙龍', type: 'skill', cost: [['hydro', 3]],
      use(c) { c.summon(c.char.vars.form === '芒性' ? '眾水的歌者' : '沙龍成員'); } },
    { name: '萬眾狂歡', type: 'burst', cost: [['hydro', 4], ['energy', 2]],
      use(c) { c.damage(2, 'hydro'); c.addCombat('普世歡騰'); } },
    { name: '始基力：聖俗雜座', type: 'passive',
      battleStart(c) { c.banner(); c.createCard('聖俗雜座'); } },
  ],
  entities: {
    '沙龍成員': {
      kind: 'summon', usage: 2, stack: 4, element: 'hydro',
      text: '結束階段：造成1點水元素傷害。如果我方存在生命值至少為6的角色，則對一位受傷最少的我方角色造成1點穿透傷害，然後再造成1點水元素傷害。\n可用次數：2（可疊加，最多疊加到4次）',
      endPhase(c) {
        c.damage(1, 'hydro');
        if (c.alive().some(ch => ch.hp >= 6)) {
          c.damage(1, 'piercing', c.leastHurt());
          c.damage(1, 'hydro');
        }
        c.consume();
      },
    },
    '眾水的歌者': {
      kind: 'summon', usage: 2, stack: 4, element: 'hydro',
      text: '結束階段：治療所有我方角色1點。如果我方存在生命值不多於5的角色，則再治療一位受傷最多的角色1點。\n可用次數：2（可疊加，最多疊加到4次）',
      endPhase(c) {
        c.healAll(1);
        if (c.alive().some(ch => ch.hp <= 5)) c.heal(1, c.mostHurt());
        c.consume();
      },
    },
    '普世歡騰': {
      kind: 'combat', duration: 2, element: 'hydro',
      text: '我方出戰角色受到傷害或治療後：疊加1點狂歡值。\n持續回合：2',
      afterDamage(c, d) { if (d.target === c.active) c.addCombat('狂歡值'); },
      afterHeal(c, e) { if (e.target === c.active) c.addCombat('狂歡值'); },
    },
    '狂歡值': {
      kind: 'combat', usage: 1, stack: true,
      text: '我方造成的傷害+1。（包括角色引發的擴散傷害）\n可用次數：1（可疊加，沒有上限）',
      damageBonus(c, d) {
        if (d.from === c.me && d.to !== c.me) {
          d.add(1);
          c.consume();
        }
      },
    },
  },
  cards: {
    '聖俗雜座': {
      kind: 'event', cost: [['same', 0]],
      text: '在「始基力：荒性」和「始基力：芒性」之中，切換芙寧娜的形態。\n如果我方場上存在沙龍成員或眾水的歌者，也切換其形態。',
      play(c) {
        const furina = c.chars.find(ch => ch.path === 'Invokation/Furina' && ch.alive);
        if (!furina) return;
        furina.vars.form = furina.vars.form === '芒性' ? '荒性' : '芒性';
        c.log(`芙寧娜切換為「始基力：${furina.vars.form}」`);
        for (const [from, to] of [['沙龍成員', '眾水的歌者'], ['眾水的歌者', '沙龍成員']]) {
          const old = c.find(from);
          if (!old) continue;
          const usage = old.usage;
          c.remove(old);
          c.summon(to, { usage });
          break;
        }
      },
    },
  },
});
