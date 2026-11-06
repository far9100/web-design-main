/* 黑蛇騎士·摧岩之鉞（技能說明：art/invokation/black-serpent-knight-rockbreaker-ax/skills.js） */
{
  /* 傷害抵消、護盾：紫盾（reduce）、黃盾（shield）、或用 damageReduce 減傷的狀態，還有次數的 */
  const isGuard = e => !e.removed && (e.usage == null || e.usage > 0)
    && Boolean(e.def.shield || e.def.reduce || typeof e.def.damageReduce === 'function');
  /* 這位角色正處於護盾或減傷狀態下：自己的角色狀態，或保護得到它的出戰狀態 */
  const guarded = ch => ch.statuses.some(isGuard)
    || ch.owner.combat.some(e => isGuard(e) && (e.def.protects === 'all' || ch.owner.active === ch.index));

  defineCharacter('invokation/black-serpent-knight-rockbreaker-ax', {
    skills: [
      { name: '頂位迅斬', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '斧盾震擊', type: 'skill', cost: [['geo', 3]], use(c) { c.damage(3, 'geo'); } },
      { name: '堅岩姿態', type: 'burst', cost: [['geo', 3], ['energy', 2]],
        use(c) { c.apply('geo', c.char); c.prepare('巨鉞強襲'); } },
      { name: '攻陣氣勢', type: 'passive',
        afterSkill(c, e) {
          if (e.who !== c.me.who) return;
          const foe = c.op;
          if (foe.chars.some(ch => ch.alive && ch.statuses.some(isGuard)) || foe.combat.some(isGuard)) {
            c.banner();
            c.addStatus('摧岩偉力');
          }
        } },
      { name: '巨鉞強襲', type: 'burst', prepared: true, use(c) { c.damage(3, 'geo'); c.prepare('大師之擊'); } },
      { name: '大師之擊', type: 'burst', prepared: true, use(c) { c.damage(3, 'geo'); } },
    ],
    entities: {
      '摧岩偉力': {
        kind: 'status', usage: 1, stack: true, element: 'geo',
        text: '所附屬角色造成的傷害+1，對處於護盾或減傷狀態下的敵方角色則改為造成的傷害+3。\n可用次數：1（可疊加，沒有上限）',
        damageBonus(c, d) {
          if (d.by !== c.char || d.to === c.me) return;
          d.add(guarded(d.target) ? 3 : 1);
          c.consume();
        },
      },
    },
  });
}
