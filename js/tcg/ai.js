/* ============================================================
   七聖召喚：對手的 AI（簡單版，使用者選的）
     · 要選出戰角色：生命值最高的（一樣高選前面的）
     · 「挑選」：第一個
     · 輪到自己：能放元素爆發就放，不然元素戰技，不然普通攻擊，再不然特技；
       都不能用（骰子不夠、凍結…）就把打得出去的牌打掉，最後宣布回合結束
   只用 js/tcg/engine.js 的 legalActions，回傳一個行動（act 的格式），沒有可以做的事就回傳 null
   ============================================================ */
function aiAction(g, who) {
  const actions = legalActions(g, who);
  if (!actions.length) return null;
  const p = g.players[who];
  if (actions[0].type === 'active') {
    const best = actions.map(a => p.chars[a.to]).sort((a, b) => b.hp - a.hp || a.index - b.index)[0];
    return { type: 'active', to: best.index };
  }
  if (actions[0].type === 'pick') return actions[0];

  const ch = activeOf(p);
  /* 回骰、零費技能可形成合法但沒有進展的循環；簡單 AI 每回合同招最多選8次。
     這只限制 AI 的選擇，玩家與技能規則不受影響。 */
  if (p.vars.aiSkillRound !== g.round) { p.vars.aiSkillRound = g.round; p.vars.aiSkills = {}; }
  const skillKey = a => ch.uid + ':' + (a.type === 'technique' ? 'technique' : a.skill);
  const belowLimit = a => (p.vars.aiSkills[skillKey(a)] || 0) < 8;
  const skills = actions.filter(a => a.type === 'skill' && belowLimit(a));
  /* 同一種技能有好幾個（例如兩個元素戰技）時隨機挑一個 */
  const ofType = type => {
    const list = skills.filter(a => ch.def.skills[a.skill].type === type);
    return list.length ? list[Math.floor(g.rand() * list.length)] : null;
  };
  const use = ofType('burst') || ofType('skill') || ofType('normal') || actions.find(a => a.type === 'technique' && belowLimit(a));
  if (use) { p.vars.aiSkills[skillKey(use)] = (p.vars.aiSkills[skillKey(use)] || 0) + 1; return use; }

  /* 牌：不用選目標的、或目標是出戰角色的；同一次輪到最多打 4 張（免得 0 費、會再生成自己的牌打不完） */
  const key = `${g.round}:${g.turnKey || 0}`;
  if (p.vars.aiTurn !== key) { p.vars.aiTurn = key; p.vars.aiCards = 0; }
  const card = p.vars.aiCards < 4 && actions.find(a => a.type === 'card' && (a.target == null || a.target === p.active));
  if (card) {
    p.vars.aiCards += 1;
    return card;
  }
  return { type: 'end' };
}
