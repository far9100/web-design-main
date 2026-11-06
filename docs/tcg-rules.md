# 七聖召喚規則引擎：角色、行動牌的寫法

使用者要求（2026-10-25）：把 wiki 上每位角色的技能都做出來；骰子是 1～6 點的數字，**先假設所有骰子都是萬能骰子**，
所以費用只看顆數（`[['hydro', 1], ['same', 2]]` 就是 3 顆任意骰子）。對手是簡單 AI；我方是牌組畫面選的牌組、對方隨機三位；
和手牌、牌庫有關的效果（抽牌、生成手牌、費用降低、電擊、捨棄…）也要做。

| 檔案 | 內容 |
|---|---|
| `js/tcg/engine.js` | 規則引擎：狀態、行動、傷害和元素反應、觸發、回合流程、共用的狀態（凍結、結晶、草原核、激化領域、燃燒烈焰、雷暴雲、夜魂加持、準備技能） |
| `js/tcg/chars/<資料夾>.js` | 一位角色一個檔：技能、被動、召喚物、狀態、技能生成的牌。資料夾是 `art/invokation/` 底下的名字 |
| `js/tcg/action-cards.js` | 牌組用的行動牌（`data/tcg-data.js`、`data/tcg-decks.js` 的 cards） |
| `js/tcg/ai.js` | 對手 AI |
| `tests/rules-test.mjs` | Node 測試（不開瀏覽器） |

技能的原文在 `art/invokation/<資料夾>/skills.js`（wiki 下載的，**不要改**）：`text` 是說明，召喚物、狀態的說明通常寫在技能說明的後面。
角色的名字、生命值、元素在 `data/card-index.js`；充能上限 = 元素爆發費用裡的 `energy`。

---

## 角色規則檔

```js
/* 珊瑚宮心海（技能說明：art/invokation/sangonomiya-kokomi/skills.js） */
defineCharacter('invokation/sangonomiya-kokomi', {
  skills: [
    { name: '水有常形', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '海月之誓', type: 'skill', cost: [['hydro', 3]], use(c) { c.apply('hydro', c.char); c.summon('化海月'); } },
    { name: '海人化羽', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'hydro'); c.healAll(1); c.addStatus('儀來羽衣'); } },
  ],
  entities: {
    '化海月': {
      kind: 'summon', usage: 2, stack: 4, element: 'hydro',
      text: '結束階段：造成1點水元素傷害，治療我方出戰角色1點。\n可用次數：2（可疊加，最多疊加到4）',
      endPhase(c) { c.damage(1, 'hydro'); c.heal(1, c.active); c.consume(); },
    },
    '儀來羽衣': {
      kind: 'status', duration: 2, element: 'hydro',
      text: '所附屬角色普通攻擊造成的傷害+1。\n所附屬角色普通攻擊後：治療所有我方角色1點。\n持續回合：2',
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal') c.healAll(1); },
    },
  },
});
```

範例（都測過）：`Diluc`（每回合第三次、元素附魔）、`Fischl`（召喚物、後臺穿透）、`Ganyu`（兩個普通攻擊、紫盾）、
`Noelle`（黃盾＋減半、減費）、`Sangonomiya_Kokomi`、`Candace`（準備技能、準備期間的護盾、切換後觸發）、`Furina`（形態、生成手牌、召喚物互換）。

### defineCharacter(path, def)
| 欄位 | |
|---|---|
| `skills` | 技能陣列（照 skills.js 的順序；準備技能、特技之類不是按鈕的放最後） |
| `entities` | 這位角色會產生的狀態、召喚物、裝備…：`{ 名稱: 定義 }`，名稱用說明文字裡的名字 |
| `cards` | 技能生成的行動牌：`{ 名稱: 行動牌定義 }`（id 會是 `'invokation/furina#聖俗雜座'`） |
| `init(ch)` | 建立角色時（例如 `ch.vars.form = '荒性'`） |
| `label(ch)` | 角色牌上要顯示的字（形態、層數…），回傳字串或 null |
| `hp`、`energy`、`name`、`element` | 和 data/card-index.js 不同時才寫 |
| `nightsoulMax` | 夜魂值上限（預設 2） |

### 技能
| 欄位 | |
|---|---|
| `name` | 技能名稱（和 skills.js 的 title 一樣；英文的那 5 位寫中文譯名） |
| `type` | `normal` 普通攻擊、`skill` 元素戰技、`burst` 元素爆發、`passive` 被動技能 |
| `cost` | 照 skills.js；`energy` 是充能（元素爆發要充能滿才能用，用了充能歸零） |
| `use(c)` | 用技能時做的事 |
| `canUse(c)` | 回傳 false 就不能用（例如「角色進入夜魂加持後不可使用此技能」） |
| `noEnergy: true` | 用了不獲得充能（普通攻擊、元素戰技預設 +1） |
| `prepared: true` | 準備技能放出來的技能（不是按鈕；由 `c.prepare('名稱')` 啟動） |
| `energyCost(c)` | 元素爆發不是消耗充能時（例如「全部戰意」）：自己扣；要配 `canUse` |
| `text` | 說明（英文的那 5 位才寫，畫面會用這個代替 skills.js 的英文） |
| `available(c)` | 回傳 false 時沒有這個技能（不顯示也不能用）：形態、狀態不同時換一套技能 |
| `fast: true` | 這個技能是快速行動（用了還能繼續行動）；條件式的用 cost handler 的 `q.makeFast()` |
| 被動技能 | `type: 'passive'`，其他欄位是觸發的 handler（例如 `battleStart(c) {…}`）；c.entity 是這個被動、c.char 是角色 |

普通攻擊：付出去的骰子點數平均 > 4（一般 3 顆：點數和 ≥ 13）就是**重擊**（`c.charged`，見下面「規則和慣例」）；這一回合切換角色後的下一個戰鬥行動是普通攻擊的話是**下落攻擊**（`c.plunging`）。
元素戰技、元素爆發不會是重擊。牌令角色施放普通攻擊時，自己用 `c.paid`（打這張牌付出去的骰子點數）判斷，例如奈芙爾的牌：`{ charged: isChargedPay(c.paid) }`。

### 實體（狀態、出戰狀態、召喚物、支援、裝備）的定義
| 欄位 | |
|---|---|
| `kind` | `status` 角色狀態（附屬在角色身上）、`combat` 出戰狀態、`summon` 召喚物（最多 4 個）、`support` 支援、`equip` 裝備 |
| `usage` | 可用次數；用 `c.consume()` 用掉 1 次，到 0 自動移除（`keep: true` 不移除） |
| `stack` | 可疊加的上限（`true` 是沒有上限）。沒寫 stack 的再加一次是「重新整理」：次數回到 usage、持續回合重算 |
| `duration` | 持續回合：每回合結束階段 -1，到 0 移除 |
| `shield: true` | 黃盾：usage 是護盾值，受到傷害時自動抵消 |
| `reduce: n` | 紫盾：每次受到傷害減 n、用掉 1 次（沒有 usage 就是不限次數）。`reduceWhen(c, d)` 回傳 false 就不減 |
| `protects: 'all'` | 出戰狀態的盾預設只保護出戰角色；寫 all 保護我方全部角色 |
| `blockSkills: true` | 所附屬角色不能用技能（凍結、石化、眩暈…） |
| `blockSwitch: true` | 這一方不能切換角色（玩家的切換行動；強制切換不受影響） |
| `duringPrepare: true` | 準備技能結束（放出來或被打斷）時一起移除 |
| `slot` | 裝備的種類（`weapon`、`artifact`、`technique`、`talent`…）：同種類只能有一個，新的換掉舊的 |
| `technique: { name, cost, use(c), canUse(c) }` | 特技：所附屬角色是出戰角色時多一個按鈕（不算技能、不加充能、不觸發「使用技能後」） |
| `hidden: true` | 不顯示（例如計數用的隱藏狀態） |
| `element` | 圖示的元素（畫面用） |
| `text` | 說明（照原文，畫面上的說明框用） |
| `label(e)` | 圖示上要顯示的字（例如層數） |
| `vars` | 初始的自訂資料（`c.vars` 讀寫） |
| `onAdd(c)`、`onRemove(c)`、`onStack(c, 加了幾次)` | 出現、移除、疊加（重複生成、可用次數增加）時 |
| `hostDefeated(c, e)` | 所附屬的角色被擊倒時（這時角色已經倒了、狀態還沒移除） |
| `multi: true` | 同一種可以同時有好幾個（各自獨立的召喚物，例如增殖生命體） |
| 其他 | 觸發的 handler（下一節） |

## 觸發（handler）
寫在實體或被動技能上：`名稱(c, 資料) {…}`。**場上所有的實體都會收到**（雙方都會），所以要自己判斷是不是自己這邊的事，
例如 `if (e.char === c.char)`、`if (d.from === c.me)`。順序：目前行動的一方先（出戰角色的被動 → 裝備 → 角色狀態 → 下一位角色… → 出戰狀態 → 召喚物 → 支援），再另一方。

| handler | 何時 | 資料 |
|---|---|---|
| `battleStart(c)` | 戰鬥開始時／對局開始時（第一回合擲完骰子、進入行動階段時） | |
| `actionPhaseStart(c)` | 每個行動階段開始時 | |
| `turnStart(c, e)` | 輪到某一方行動時（「我方選擇行動前」；每次輪到觸發一次）：`e.who` | |
| `afterAction(c, e)` | 任何行動之後（技能、切換、打牌、宣布結束；`e.combat` 是不是戰鬥行動） | `e.who`、`e.combat` |
| `prepareStart(c, e)` | 角色開始準備技能時 | `e.who`、`e.char`、`e.skill` |
| `endPhase(c)` | 結束階段（先手方先） | |
| `roundEnd(c)` | 回合結束（結束階段的抓牌、持續回合 -1 之後） | |
| `rollPhase(c, r)` | 擲骰階段：`r.who`、`r.count`（擲幾顆）、`r.fixed`（固定的點數陣列） | |
| `declareEnd(c, e)` | 有人宣布回合結束：`e.who` | |
| `beforeSkill(c, e)`、`afterSkill(c, e)` | 角色使用技能時／後（準備技能放出來的不觸發） | `e.who`、`e.char`、`e.skill`、`e.type`、`e.charged`、`e.plunging` |
| `afterTechnique(c, e)` | 使用特技後 | `e.who`、`e.char`、`e.entity` |
| `afterSwitch(c, e)` | 切換出戰角色後（包含被強制切換、被擊倒後選新的） | `e.who`、`e.from`、`e.to`、`e.forced`、`e.action`、`e.cause`（`action` 玩家的切換行動、`defeat` 被擊倒後選的、`forced` 被對方強制、`effect` 自己的效果） |
| `cardPlayed(c, e)` | 打出行動牌後 | `e.who`、`e.card`、`e.def`、`e.target` |
| `drawn(c, e)`、`discarded(c, e)` | 抓牌後、捨棄後（手牌或牌庫頂，`e.from` 是 deck 時是牌庫） | `e.who`、`e.cards`／`e.card` |
| `enteredHand(c, e)` | 有牌加入手牌（抓到或生成） | `e.who`、`e.card`、`e.how`（draw、create） |
| `cardMarked(c, e)` | 手牌被賦予費用降低、費用增加、電擊 | `e.who`、`e.card`、`e.kind`（reduce、raise、shock） |
| `picked(c, e)` | 挑選之後 | `e.who`、`e.option` |
| `damageTarget(c, d)` | 傷害最一開始：可以改 `d.target`（例如替出戰角色承受、改打別人） | d |
| `damageElement(c, d)` | 傷害算反應之前：元素附魔（`d.setElement('pyro')`） | d |
| `convertReaction(c, r)` | 決定元素反應時：`r.reaction` 可以改（月感電、月綻放…）；`r.noEffect = true` 不生成原本的東西（例如綻放改為召喚別的） | `r.reaction`、`r.with`、`r.element`、`r.target`、`r.from` |
| `damageBonus(c, d)` | 算傷害：加（`d.add(n)`）、乘（`d.mul(2)`）、減半（`d.half()`）。受傷那一方的「受到的傷害+1／減半」也寫在這裡 | d |
| `piercingBonus(c, d)` | 穿透傷害的加成（平常不吃加成，「造成的穿透傷害+1」才寫這個）：`d.addPiercing(n)` | d |
| `damageReduce(c, d)` | 減傷（加完之後）：`d.reduce(n)`、`d.immune()`；`d.value` 是目前的數值。和 `reduce: n` 的紫盾一起照順序：受傷角色的狀態、裝備 → 出戰狀態 → 召喚物 → 支援 → 其他地方的；黃盾最後 | d |
| `afterDamage(c, d)` | 造成傷害後／受到傷害後（`d.value` 是最後的數值，可能是 0） | d |
| `reaction(c, d)` | 引發元素反應後（`d.reaction`；附著不是透過傷害時 `d.applied` 是 true、`d.value` 是 null） | d |
| `beforeDefeat(c, e)` | 角色生命值歸零時：`e.prevent(生命值)` 免於被擊倒 | `e.char`、`e.damage` |
| `defeated(c, e)` | 角色被擊倒後 | `e.char` |
| `healBonus(c, h)` | 治療前：`h.add(n)` 增加治療量、`h.cancel()` 取消（例如生命之契） | `h.target`、`h.value`、`h.from`、`h.source`、`h.skill`、`h.kind`（normal、revive、distribute：`c.heal(n, 角色, { kind })`） |
| `afterHeal(c, e)` | 治療後（生命值有增加才算） | `e.target`、`e.value`、`e.from` |
| `cost(c, q)` | 計算費用時（下一節） | q |
| `entityAdded(c, e)`、`entityRemoved(c, e)` | 有實體出現、移除時 | `e.entity`、`e.who`、`e.kind` |
| `nightsoulGain(c, e)`、`nightsoulUse(c, e)` | 獲得、消耗夜魂值後 | `e.char`、`e.value` |

### d（一次傷害）
`d.source`（造成傷害的角色、實體）、`d.by`（**角色用技能**造成的話是那位角色；召喚物、狀態、行動牌、特技是 null）、
`d.from`／`d.to`（造成／受到傷害的那一方）、`d.target`、`d.element`（`physical`、`piercing` 穿透、七元素）、`d.base`、`d.value`、
`d.reaction`、`d.skillType`（`normal`、`skill`、`burst`，不是技能是 null）、`d.skill`（技能的定義）、`d.charged`、`d.plunging`、`d.swirl`（擴散造成的）、`d.summon`、`d.piercing`。
`c.damage()` 會回傳 d（目標已經倒了是 null），所以技能裡可以看「此技能引發了什麼反應」：`const d = c.damage(2, 'anemo'); if (d && d.reaction === 'swirl') …`。
穿透傷害不吃加成、也不會被減傷。

### q（費用）
`q.kind`：`skill`、`switch`、`card`、`technique`；`q.char`、`q.type`（技能類別）、`q.skill`、`q.to`（切換到誰）、`q.card`、`q.def`、`q.dice`（目前要幾顆）。
- `q.reduce(n, 付錢時要做的事)`：少花 n 顆。**handler 只能改 q，不要直接用掉次數**：要用掉的寫在第二個參數（只有真的執行時才會呼叫；預覽能不能用的時候不會）。
- `q.makeFast(付錢時要做的事)`：這次切換角色（或技能、特技）是快速行動。
- `q.raise(n, 付錢時要做的事)`：多花 n 顆（例如「敵方執行切換角色行動的元素骰費用+1」：`if (q.kind === 'switch' && q.who === c.op.who) q.raise(1)`）。
- `q.charged`：算費用時都是 false（付錢前還不知道是不是重擊）；只有算「重擊時少花費」退回幾顆時是 true（`skillQuery(…, true)`）。cost handler 設成 true 一樣會讓這次普通攻擊視為重擊。

```js
cost(c, q) {               // 角色使用普通攻擊時：少花費一個元素骰（每回合一次）
  if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && c.usedThisRound('減費') === 0) q.reduce(1, () => c.perRound('減費'));
},
```

## c（handler、技能拿到的）
- 誰：`c.me`、`c.op`（我方、對方）、`c.char`（用技能的角色、實體附屬的角色、被動技能的角色；出戰狀態、召喚物是 null）、`c.entity`（handler 所在的實體）、
  `c.active`、`c.oppActive`、`c.chars`、`c.oppChars`、`c.alive(side)`、`c.oppAlive()`、`c.standby(side)`、`c.oppStandby()`、`c.isActive`、
  `c.next(ch)`、`c.prev(ch)`、`c.mostHurt(side)`、`c.leastHurt(side)`、`c.lowestHp(side)`、`c.highestHp(side)`（side 預設 c.me，對方寫 c.op）
- 資料：`c.vars`（實體的 vars；技能裡是角色的 vars）、`c.usage`（可讀寫）、`c.round`、`c.dice`（骰子數）、`c.hand`、`c.oppHand`、`c.deck`、
  `c.skillType`、`c.charged`、`c.plunging`
- 傷害：`c.damage(數值, 元素 = 'physical', 目標 = c.oppActive)`、`c.damageAll(數值, 元素)`（所有敵方角色）、`c.damageStandby(數值, 元素 = 'piercing')`（敵方後臺）、
  `c.pierce(數值, 目標)`、`c.apply(元素, 目標)`（附著，不造成傷害）
- 治療：`c.heal(數值, 目標 = c.char)`、`c.healAll(數值)`
- 實體：`c.addStatus(名稱, 角色 = c.char, opts)`、`c.addCombat(名稱, opts)`、`c.addOppCombat(名稱)`、`c.summon(名稱, opts)`、`c.addSupport(名稱)`、
  `c.equip(名稱, 角色)`；opts 可以有 `usage`、`duration`、`vars`。
  `c.find(名稱, side)`（我方場上的那個實體或 null）、`c.findOpp(名稱)`、`c.status(名稱, 角色)`、`c.has(名稱)`、
  `c.consume(n = 1, 實體 = c.entity)`、`c.addUsage(n, 實體)`、`c.remove(實體)`、`c.touch(實體)`（改了 vars 後讓畫面更新）。
  名稱找不到時會找共用的（`凍結`、`結晶`、`草原核`…），也可以寫 `'invokation/別人/名稱'`
- 生命值上限：`c.addMaxHp(n, 角色, { heal: true })`
- 充能、骰子：`c.gainEnergy(n, 角色)`、`c.loseEnergy(n, 角色)`、`c.gainDice(n)`（「生成X元素骰」都是得到骰子）、`c.loseDice(n)`
- 牌：`c.draw(n)`、`c.createCard(名稱, 位置, side)`（位置：`'hand'`、`'deck'` 隨機、`'top'`、`'bottom'`、`{ at: n }` 從上面數第 n 張、`{ within: n }` 頂部 n 張內隨機）、
  `c.discard(牌)`、`c.moveToDeck(牌, 位置)`、`c.mill(n, side)`（捨棄牌庫頂 n 張）、`c.drawWhere(條件, n)`（從牌庫抓符合條件的牌）、
  `c.reduceCost(牌, n)`、`c.raiseCost(牌, n)`、`c.shock(牌, n)`（電擊，預設對方的牌）、`c.cardCost(牌)`、`c.cardName(牌)`、`c.initialDeck`（牌組一開始的卡牌 id）、`c.card`（行動牌的 handler 裡是那張牌）；`c.empower(牌, side = c.me)` 賦予賦能，觸發 `cardMarked(kind: 'empower')`，同張牌已有賦能時不重複觸發
- 切換：`c.switchTo(角色)`、`c.switchNext()`、`c.switchPrev()`、`c.switchOpp('next'|'prev')`、`c.swapPositions(甲, 乙)`（交換位置）
- 觸發別的實體：`c.triggerEntity(實體, 'endPhase', { keepUsage: true })`（例如「觸發召喚物的結束階段效果，不消耗可用次數」）
- 一方的自訂資料：`c.pvars`（例如「本場對局中我方累計捨棄的卡牌數」）
- 夜魂：`c.enterNightsoul(n, 角色)`、`c.gainNightsoul(n)`、`c.useNightsoul(n)`（夠就扣、回傳 true；到 0 退出）、`c.nightsoul()`、`c.inNightsoul()`、`c.exitNightsoul()`
- 準備技能：`c.prepare('技能名稱', 要輪到幾次 = 1)`；跨角色裝備可傳 `{ name, type, scope, use(c) }`，準備完成後沿用原效果來源，不要求宿主技能表內有同名技能。
- 次數：`c.perRound(key, max = 1)`（還能用就 +1 並回傳 true）、`c.usedThisRound(key)`、`c.countRound(key)`（本回合第幾次）、`c.perMatch(key, max)`
- 其他：`c.random(陣列)`、`c.shuffle(陣列)`、`c.pick(選項, (c, 選到的) => …)`（挑選）、`c.banner(名稱)`（被動技能發動的橫幅）、`c.log(文字)`

## 行動牌
```js
defineCard('lyney-hat', {
  kind: 'equip', cost: [['same', 3]], target: 'own',
  entity: { kind: 'equip', slot: 'other', afterSkill(c, e) { if (e.char === c.char) c.gainDice(1); } },
});
```
`kind`（`event`、`support`、`equip`）、`cost`、`target`（`'own'` 選我方角色、`'opp'` 選敵方角色）、`canPlay(c)`、`canTarget(c, 角色)`、
`play(c, 目標)`、`entity`（支援、裝備打出後放上場的實體）、`combat: true`（戰鬥行動）、`legend: true`（秘傳，整局一張）、
`onDraw(c, 牌)`（抓到時）、`onEnterHand(c, 牌)`（加入手牌時：抓到或生成）、`onDiscard(c, 牌)`（被捨棄時）、
`inHand: { 事件(c, 資料) {…} }`（在手牌裡時也聽觸發，例如「回合開始時：捨棄此牌」；`c.card` 是那張牌）、`text`。技能生成的牌寫在角色檔的 `cards`。

## 事件骰子（2026-11-05 使用者訂的，取代已經拿掉的事件牌）
每位玩家有**兩顆**事件骰子，每顆六面，每面貼一張裝備貼紙（下一節；編輯牌組的「事件骰子」分頁設定，可以留空白面；`deck.eventDice` 是兩個六格的陣列，`null` 是空白）。
- 擲骰階段和元素骰一起擲（`rollPhase`）；重擲骰子時每顆各自決定要不要重擲（`rerollEventDice(g, who, [第幾顆])`），AI 只重擲朝上是空白面的（擲到的貼紙已經撕下來，那一面也是空白）。
- 事件骰子不算在骰子裡（不能拿來付費）；牌組裡的事件骰子空白的也照擲。比對錄影的 profile（`?profile=video`、`?profile=full`）和對手 AI 不給事件骰子，骰子點數和以前一樣。
- 骰面的底是 `images/dice/event/face.svg`。玩家的牌組預設兩顆都是空白的（`data/tcg-decks.js` 沒寫 `eventDice`），自己在分頁裡貼。
- 原本自己擬的事件貼紙（補給、豐收、急救……，`js/tcg/event-dice.js`、`icons/tcg/stickers/`）2026-11-06 拿掉了，舊牌組裡的那些面變空白（`copyEventDice`）。

## 事件骰子的裝備貼紙（2026-11-06 使用者訂的）
天賦、武器、聖遺物是貼在**事件骰子**上的貼紙（要撕下來用）；普通骰子不能貼。
- **牌組**：
  - 每種武器、聖遺物最多 2 面，天賦 1 面（兩顆合計）。
  - 天賦要那位角色在牌組裡，武器要牌組裡有那種武器的角色（`equipProblem`）；換掉角色之後不成立的面變灰，牌組不能出戰（`eventDiceProblem`）。
- **對局**：
  - 事件骰子擲到有貼紙的面就撕下來（整場不再出現），放進 `p.equipQueue`；初擲、重擲都會撕（`revealStickers`）。撕掉的面再擲到沒有效果。
  - 裝在誰身上（`equipTargets`）：
    - 武器要同種類（「其他武器」的角色不能裝）；
    - 聖遺物誰都可以；
    - 天賦只有那位角色；
    - 被擊倒的不行。
  - 玩家在「挑選卡牌」畫面選（照原版的挑選畫面，三張我方角色牌；`js/tcg/phases.js` 的 `peelQueue`）：只有一位能裝就直接裝上，沒人能裝就作廢；同一格（武器、聖遺物、天賦）已經有裝備就換掉，同一張也重裝。AI、還沒選就進入行動階段的用 `defaultEquipTarget`（沒有同一格裝備的優先，再來是出戰角色）。
  - 「入場時」的效果寫 `onEquip(c)`：進入行動階段時才生效（「戰鬥開始時」之前，`equipEnterSteps`）。
- **寫法**：`defineEquip(id, { kind: 'weapon' | 'artifact' | 'talent', name, text, weapon（武器種類）, character（天賦是誰的）, entity: { 觸發… } })`，
  登記在 `js/tcg/engine.js` 的 `EQUIPS`；武器在 `js/tcg/equip/weapons.js`、聖遺物在 `js/tcg/equip/artifacts.js`，共用的小工具在 `js/tcg/equip/common.js`。
  - 名稱同時登記成共用的狀態，說明、`c.find` 都找得到。
  - 天賦在 `js/tcg/equip/talents-1.js`～`talents-4.js`（照角色資料夾名稱分四組，測試是 `tests/equip-talents-N-test.mjs`）：只裝被動效果，不做「裝備此牌後，立刻使用一次〔技能〕」；「打出時」的效果改成入場時（`onEquip`）。
    - 隱藏角色（`js/tcg/content.js` 的 `HIDDEN_CHARACTERS`，不能放進牌組）的天賦不做，留在 catalog.js 登記成「效果製作中」。
    - 不做：起死回骸（要復活被擊倒的角色，引擎沒有）；歸芒攜信、犬奔·疾如風、悲號回唱、偷懶的新方法、夜域賜禮·團結爐心（只有抽牌）；代行裁判（生成手牌）；夜域賜禮·索報皆償（拿對方的手牌）；「焰主之祝」（要捨棄手牌）。
- **改寫規則**（官方 wiki 的原文在 `docs/equipment-wiki.json`，`tools/fetch-equipment.py` 抓的）：
  - 骰子：生成萬能元素 → 獲得 6 點的骰子；「此角色類型」「X元素」的元素骰 → 隨機 4～6 點；隨機類型 → 1～6 點。
  - 減費：「少花費1個X元素」只在所附屬角色是 X 元素時有效，同時降點數門檻（`q.reduceElement`）；「少花費1個元素骰／無色元素」→ 少花費 1 個骰子。
  - 擲骰：「2個元素骰初始總是擲出X元素」→ 2 個骰子初始總是擲出 6 點。
  - 拿掉的部分：抽牌、「或裝備天賦」的那一句。
  - 整張不做：
    - 武器：竭澤、「究極霸王超級魔劍」、勘探鑽機、便攜動力鋸、船塢長劍、祭星者之望（靠手牌、打出牌）。
    - 聖遺物：浮溯之玨、靈光明爍之心、沙王的投影、來歆餘響（靠抽牌、手牌）；惡龍的單片鏡、水仙之夢（靠「冒險」）；角鬥士的凱旋（條件變成永遠成立）。
  - 生命之契統一成一份共用的狀態（`js/tcg/equip/common.js`）：以前阿蕾奇諾、克洛琳德、霜役人、希格雯各自定義，不同來源的不會疊在一起；
    克洛琳德的夜巡用 `divertsHeal` 讓生命之契不先抵消要改成生命之契的治療。純水流華、異想零落的圓舞、諧律異想斷章因此做好了（照英文原文）。
- **圖**：`images/equip/<id>.webp` 是 wiki 的卡圖（長方形）。
  - 事件骰子的骰面上斜著貼（`js/tcg/dice.js` 的 `paintEventFace`）；
  - 編輯牌組下面那一排、貼紙詳情（照原版行動牌的詳情：已加入幾面、移除、加入）都用這張。
- 牌桌上：裝上的天賦、武器、聖遺物在角色牌生命值的正下方一直排，由上往下天賦、武器、聖遺物；圖示照原版是每一格一個通用的徽章（`icons/tcg/equip-talent.svg`、`equip-weapon.svg`、`equip-artifact.svg`，`tools/draw-equip-badges.py` 畫的），是哪一件看滑鼠移上去的說明。

## 共用的東西（engine.js 最後）
`凍結`（不能用技能，受到物理或火元素傷害 +2 並解除）、`結晶`（出戰狀態 1 點護盾，最多 2）、`草原核`、`激化領域`、`燃燒烈焰`（召喚物）、
`雷暴雲`（月感電，入場或疊加時給敵方手牌電擊）、`夜魂加持`（usage 是夜魂值）、`準備技能`、`月光的諧律`（月結晶生成的牌）、`月轉時軌`。
元素反應的規則在 `react()`、`reactionEffects()`：冰草可以共存；反應生成的東西給**目標的對手**。

## 技能效果與夜魂消耗

`c.useSkill('名稱', 角色 = c.char, info = {})` 由牌或效果令角色施放技能：共用技能的觸發、充能與下落判定，不另收骰子、不額外切換行動。需要額外充能費用的行動牌自行檢查與支付。

`nightsoulCost(c, e)` 在夜魂值消耗前觸發。`e.char` 是消耗者、`e.value` 是消耗量；設為 0 可取消消耗，取消時不發出 `nightsoulUse`。死生之爐取消消耗時，按取消點數消耗自身可用次數。

## 放在對方角色身上的狀態
`c.addStatus(名稱, c.oppActive)` 放上去的狀態屬於**對方**：它的 handler 裡 `c.me` 是對方、`c.op` 是我方（狀態跟著角色走）。傷害保留施加方的 `originWho`，所以持續傷害不會被誤認為受害方自己造成。

## 規則和慣例
- 照原文做，數值、條件、次數一個都不能少；原文沒說清楚的照官方遊戲的規則。
- 「每回合1次」用 `c.perRound`；「本場對局中」用 `c.vars` 或 `c.perMatch`。
- 敵方出戰角色是 `c.oppActive`；「我方出戰角色」是 `c.active`（不一定是 c.char）。
- 所有骰子都是萬能骰子：「生成X元素骰」= `c.gainDice(n)`；「元素骰費用」= 顆數。
- 點數和（2026-11-05 使用者訂的）：費用裡的元素骰每顆算 4 點、無色／相同每顆算 1 點，付的骰子點數加起來要夠（`payNeed`；普通攻擊 `[元素1, 相同2]` ≥ 6、`[元素3]` ≥ 12，充能不算）。技能牌、行動牌一樣。
- 付出去的骰子點數**不會**加減技能的傷害、治療、護盾，角色血量照 wiki（2026-11-05 使用者決定拿掉點數加減和血量 ×1.8）。
- 重擊（2026-11-05 使用者訂的，取代原版「元素骰總數為偶數」）：普通攻擊付出去的骰子點數平均 > 4（`isChargedPay`、`chargeNeed`；3 顆 ≥ 13、被減費成 2 顆 ≥ 9）。
  付錢前還不知道是不是重擊，所以費用都先當不是重擊算；「重擊時少花費」（可莉、琺露珊、荒瀧一斗、煙緋）照原本的顆數選骰子，點數夠重擊的話，點數最小的那幾顆退回不用付（`useSkill`、`chargeRefund`）。
  沒有指定骰子時（AI、支付面板先選好的），普通攻擊湊得出重擊就挑剛好夠重擊的組合，湊不出就付剛好夠的（`skillPay`）。
- 實體的名稱用說明裡的名字（畫面用它找圖）；`text` 照原文抄（召喚物、狀態的說明）。
- 註解用中文，寫在不明顯的地方就好；風格照範例。共用機制缺漏時補到 engine.js 並加效果測試，角色檔只保留該角色的規則。

## 測試
```
node tests/rules-regression.mjs                   # 角色效果、準備、賦能、形態、夜魂與原失敗案例
node tests/rules-base-values.mjs                  # 382項可直接從Wiki核對的基礎傷害數值
node tests/rules-test.mjs smoke Furina Candace     # 每個技能用一次、木樁打回來、跑兩次結束階段，印出發生的事
node tests/rules-test.mjs match Furina,Columbina,Lauma Chasca,Iansan,Sangonomiya_Kokomi 3   # AI 對 AI 打一局
node tests/rules-test.mjs fuzz 300                  # 隨機陣容打 300 局，只回報出錯或卡住的
node tests/rules-test.mjs list                      # 哪些角色寫好了
```
