/* 千織（技能說明：art/invokation/chiori/skills.js）
   羽袖一觸：從6個自動制御人形中隨機出3個，挑選1個召喚 */
{
  const PATH = 'invokation/chiori';
  const DOLLS = ['閉目戰鬥之袖', '不悅揮刀之袖', '輕鬆迎敵之袖', '平靜養神之袖', '側目睥睨之袖', '無事發生之袖'];
  const isChiori = (c, ch) => Boolean(ch && ch.path === PATH && ch.owner === c.me);
  const isDoll = (c, src) => Boolean(src && src.kind === 'summon' && src.owner === c.me && DOLLS.includes(src.name));
  /* 每個人形都有的：結束階段造成1點岩元素傷害，可用次數2 */
  const doll = (text, more = {}) => Object.assign({
    kind: 'summon', usage: 2, element: 'geo',
    text: `結束階段：造成1點岩元素傷害。\n可用次數：2${text ? `\n${text}` : ''}`,
    endPhase(c) { c.damage(1, 'geo'); c.consume(); },
  }, more);

  defineCharacter(PATH, {
    skills: [
      { name: '心織刀流', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '羽袖一觸', type: 'skill', cost: [['geo', 3]],
        use(c) {
          const info = { who: c.me.who, player: c.me, char: c.char, skill: c.info.skill, type: 'skill', name: c.info.skill.name };
          /* 天賦「落染五色」：額外召喚平靜養神之袖，改為從其餘人形中隨機出4個挑選 */
          const talent = Boolean(c.status('落染五色'));
          if (talent) c.summon('平靜養神之袖');
          const pool = talent ? DOLLS.filter(name => name !== '平靜養神之袖') : [...DOLLS];
          c.pick(c.shuffle(pool).slice(0, talent ? 4 : 3), (c2, name) => {
            const fresh = !c2.find(name);
            const e = c2.summon(name);
            /* 挑選在「使用技能後」之後才結算：新召喚的人形補聽一次這個技能的「使用技能後」 */
            if (fresh && e && e.def.afterSkill) c2.triggerEntity(e, 'afterSkill', { payload: info });
          });
        } },
      { name: '二刀之形 · 比翼', type: 'burst', cost: [['geo', 3], ['energy', 2]], use(c) { c.damage(5, 'geo'); } },
    ],
    entities: {
      '閉目戰鬥之袖': doll('此牌在場時：我方千織及千織的自動制御人形造成的岩元素傷害+ 1。（每回合2次）', {
        damageBonus(c, d) {
          if (d.from !== c.me || d.element !== 'geo' || !(isChiori(c, d.by) || isDoll(c, d.source))) return;
          if (c.perRound('增傷', 2)) d.add(1);
        },
      }),
      '不悅揮刀之袖': doll('此牌在場時：我方千織造成的物理傷害變為岩元素傷害，且普通攻擊造成的岩元素傷害+1。', {
        damageElement(c, d) { if (isChiori(c, d.by) && d.element === 'physical') d.setElement('geo'); },
        damageBonus(c, d) { if (isChiori(c, d.by) && d.skillType === 'normal' && d.element === 'geo') d.add(1); },
      }),
      '輕鬆迎敵之袖': doll('此牌在場時，千織以外的我方角色使用技能後：造成1點岩元素傷害。（每回合1次）', {
        afterSkill(c, e) { if (e.who === c.me.who && e.char.path !== PATH && c.perRound('追擊')) c.damage(1, 'geo'); },
      }),
      '平靜養神之袖': doll(''),
      '側目睥睨之袖': doll('千織進行普通攻擊時：少花費1個元素骰。（每回合1次）', {
        cost(c, q) {
          if (q.kind === 'skill' && q.type === 'normal' && isChiori(c, q.char) && c.usedThisRound('減費') === 0) q.reduce(1, () => c.perRound('減費'));
        },
      }),
      '無事發生之袖': doll('此牌在場時，我方使用技能後：切換至下一個我方角色。（每回合1次）', {
        afterSkill(c, e) {
          if (e.who === c.me.who && c.active && c.active.alive && c.alive().length > 1 && c.perRound('切換')) c.switchNext();
        },
      }),
    },
  });
}
