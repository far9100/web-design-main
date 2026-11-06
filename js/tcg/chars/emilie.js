/* 艾梅莉埃（技能說明：art/invokation/emilie/skills.js） */
{
  /* 柔燈之匣 · 一階升級為二階：可用次數照舊（二階已經在場上就疊上去） */
  const upgrade = c => {
    if (c.entity.removed) return;
    const usage = c.usage;
    c.remove();
    c.summon('柔燈之匣 · 二階', { usage });
  };

  defineCharacter('invokation/emilie', {
    skills: [
      { name: '逐影槍術 · 改', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '擷萃調香', type: 'skill', cost: [['dendro', 3]], use(c) { c.summon('柔燈之匣 · 一階'); } },
      { name: '香氛演繹', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) { c.damage(1, 'dendro'); c.summon('柔燈之匣 · 三階'); } },
      /* 燃燒烈焰入場（每回合2次）記下來；下次雙方任一角色使用技能後觸發（包含讓它入場的那個技能） */
      { name: '餘薰', type: 'passive',
        entityAdded(c, e) {
          if (e.who === c.me.who && e.entity.name === '燃燒烈焰' && c.perRound('餘薰', 2)) c.vars.pending = (c.vars.pending || 0) + 1;
        },
        afterSkill(c) {
          let n = c.vars.pending || 0;
          c.vars.pending = 0;
          for (; n > 0; n--) {
            const flame = c.find('燃燒烈焰');
            if (!flame) break;
            c.banner();
            c.triggerEntity(flame, 'endPhase');
          }
        } },
    ],
    entities: {
      '柔燈之匣 · 一階': {
        kind: 'summon', usage: 3, stack: 6, element: 'dendro',
        text: '結束階段：造成1點草元素傷害。\n我方造成燃燒反應傷害後：此牌升級為柔燈之匣 · 二階。\n可用次數：3（可疊加，最多疊加到6次）',
        endPhase(c) {
          c.vars.busy = true;
          c.damage(1, 'dendro');
          c.vars.busy = false;
          c.consume();
          if (c.vars.upgrade) upgrade(c);
        },
        afterDamage(c, d) {
          if (d.from !== c.me || d.reaction !== 'burning') return;
          if (c.vars.busy) c.vars.upgrade = true;              // 自己結束階段的傷害引發的：扣完這次的次數再升級
          else upgrade(c);
        },
      },
      '柔燈之匣 · 二階': {
        kind: 'summon', usage: 3, stack: 6, element: 'dendro',
        text: '結束階段：造成2點草元素傷害。\n可用次數：3（可疊加，最多疊加到6次）',
        endPhase(c) { c.damage(2, 'dendro'); c.consume(); },
      },
      '柔燈之匣 · 三階': {
        kind: 'summon', usage: 1, element: 'dendro',
        text: '結束階段：對敵方全體造成1點草元素傷害。\n可用次數：1',
        endPhase(c) { c.damageAll(1, 'dendro'); c.consume(); },
      },
    },
  });
}
