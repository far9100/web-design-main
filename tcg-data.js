/* 七聖召喚：正式卡牌顯示資料、規則說明與畫面設定。
   圖源與官方頁面見 docs/ui-assets.json；技能與卡牌邏輯在 js/tcg/。
   generated:true 為技能產生的卡牌，不列入可組牌的卡池。數字骰均視為萬能骰。 */
const TCG = {
  "appearance":{"Invokation/Columbina":"shiny","Invokation/Lauma":"silver","Invokation/Kaedehara_Kazuha":"silver","Invokation/Shenhe":"gold"},
  "portraits":{"Invokation/Furina":"images/avatars/Furina.png","Invokation/Columbina":"images/avatars/Columbina.png","Invokation/Lauma":"images/avatars/Lauma.png","Invokation/Chasca":"images/avatars/Chasca.png","Invokation/Mavuika":"images/avatars/Mavuika.png","Invokation/Sangonomiya_Kokomi":"images/avatars/Sangonomiya_Kokomi.png","Invokation/Wanderer":"images/avatars/Wanderer.png","Invokation/Shenhe":"images/avatars/Shenhe.png","Invokation/Kaedehara_Kazuha":"images/avatars/Kaedehara_Kazuha.png","Invokation/Bennett":"images/avatars/Bennett.png","Invokation/Klee":"images/avatars/Klee.png","Invokation/Dehya":"images/avatars/Dehya.png","Invokation/Arataki_Itto":"images/avatars/Arataki_Itto.png","Invokation/Jahoda":"images/avatars/Jahoda.png"},
  "uid": "891194308",
  "players": {
    "own": {
      "name": "熒",
      "avatar": "lumine"
    },
    "opp": {
      "name": "恰斯卡",
      "avatar": "chasca"
    }
  },
  "characters": {},
  "cards": {
    "salon-mix": {
      "card": "Invokation/Furina#聖俗雜座",
      "name": "聖俗雜座",
      "cost": [
        [
          "same",
          0
        ]
      ],
      "sort": 1,
      "kind": "事件牌",
      "text": "在「始基力：荒性」和「始基力：芒性」之中，切換芙寧娜的形態。",
      "generated": true
    },
    "another-moon": {
      "name": "另一側的霜月",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "打出及每個行動階段開始時：賦予我方隨機1張手牌費用降低。\n（整局遊戲只能打出1張秘傳牌；此牌必定在起始手牌中）",
      "card": "images/actions/another-moon.png",
      "sort": 3,
      "kind": "事件牌",
      "legend": true
    },
    "woven-water": {
      "name": "元素共鳴：交織之水",
      "cost": [
        [
          "",
          0
        ]
      ],
      "text": "生成1個水元素骰。\n（牌組包含至少2個水元素角色，才能加入牌組）",
      "card": "images/actions/woven-water.png",
      "sort": 4,
      "kind": "事件牌"
    },
    "soothing-water": {
      "name": "元素共鳴：癒療之水",
      "cost": [
        [
          "hydro",
          1
        ]
      ],
      "text": "治療我方出戰角色2點。然後，治療所有我方後臺角色1點。\n（牌組包含至少2個水元素角色，才能加入牌組）",
      "card": "images/actions/soothing-water.png",
      "sort": 6,
      "kind": "事件牌"
    },
    "moon-radiance": {
      "name": "月兆・滿輝",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "賦予我方隨機1張手牌以及牌組頂部的卡牌費用降低。\n（牌組包含至少2個挪德卡萊角色，才能加入牌組）",
      "card": "images/actions/moon-radiance.png",
      "sort": 7,
      "kind": "事件牌"
    },
    "vanessa": {
      "name": "溫妮莎傳奇",
      "cost": [
        [
          "any",
          3
        ]
      ],
      "text": "生成4個不同類型的基礎元素骰。",
      "card": "images/actions/vanessa.png",
      "sort": 9,
      "kind": "事件牌"
    },
    "freedom": {
      "name": "風與自由",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "本回合中，我方角色使用技能後：將下一個我方後臺角色切換到場上。\n（牌組包含至少2個「蒙德」角色，才能加入牌組）",
      "card": "images/actions/freedom.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "lotus": {
      "name": "蓮花酥",
      "cost": [
        [
          "any",
          1
        ]
      ],
      "text": "本回合中，目標角色下次受到的傷害-3。\n（每回合中每個角色最多食用1次「料理」）",
      "card": "images/actions/lotus.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "bestest": {
      "name": "最好的夥伴！",
      "cost": [
        [
          "same",
          2
        ]
      ],
      "text": "將所花費的元素骰轉換為2個萬能元素。",
      "card": "images/actions/bestest.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "liu-su": {
      "name": "劉蘇",
      "cost": [
        [
          "any",
          1
        ]
      ],
      "text": "我方切換角色後：如果切換到的角色沒有充能，則使該角色獲得1點充能。（每回合1次）\n可用次數：2",
      "card": "images/actions/liu-su.png",
      "sort": 30,
      "kind": "支援牌"
    },
    "liben": {
      "name": "立本",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "結束階段：收集我方未使用的元素骰（每種最多1個）。\n行動階段開始時：如果此牌已收集3個元素骰，則抽2張牌，生成2點萬能元素，然後棄置此牌。",
      "card": "images/actions/liben.png",
      "sort": 30,
      "kind": "支援牌"
    },
    "strategize": {
      "name": "運籌帷幄",
      "cost": [
        [
          "any",
          1
        ]
      ],
      "text": "抓2張牌。",
      "card": "images/actions/strategize.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "bloom-blessing": {
      "name": "元素變化：綻放祝福",
      "cost": [
        [
          "any",
          2
        ]
      ],
      "text": "擲骰階段：必定擲出2個水元素骰與2個草元素骰。\n觸發綻放或月綻放後：棄置此牌，從「綻放祝福：甘露」與「綻放祝佑・蔓生」中選擇1張加入手牌。\n行動階段開始時：如果我方只有水、草元素角色且兩種元素皆存在，則從牌庫取入手牌、棄置並生成到場上，再轉換4個元素骰。",
      "card": "images/actions/bloom-blessing.png",
      "sort": 16,
      "kind": "支援牌"
    },
    "talent-wanderer": {
      "name": "夢跡一風",
      "cost": [
        [
          "anemo",
          4
        ]
      ],
      "text": "戰鬥行動：我方出戰角色為流浪者時，裝備此牌。\n流浪者裝備此牌後，立刻使用一次羽畫·風姿華歌。\n裝備有此牌的流浪者在優風傾姿狀態下進行重擊後：下次從該角色執行「切換角色」行動時少花費1個元素骰，並且造成1點風元素傷害。\n（牌組中包含流浪者，才能加入牌組）",
      "card": "images/actions/talent-wanderer.png",
      "sort": 30,
      "kind": "裝備牌",
      "requires": "Invokation/Wanderer"
    },
    "talent-kazuha": {
      "name": "風物之詩詠",
      "cost": [
        [
          "anemo",
          3
        ]
      ],
      "text": "戰鬥行動：我方出戰角色為楓原萬葉時，裝備此牌。\n楓原萬葉裝備此牌後，立刻使用一次千早振。\n裝備有此牌的楓原萬葉引發擴散反應後：使我方角色和召喚物接下來2次所造成的被擴散元素類型的傷害+1。(每種元素類型分別計算次數)\n（牌組中包含楓原萬葉，才能加入牌組）",
      "card": "images/actions/talent-kazuha.png",
      "sort": 30,
      "kind": "裝備牌",
      "requires": "Invokation/Kaedehara_Kazuha"
    },
    "starsigns": {
      "name": "星天之兆",
      "cost": [
        [
          "same",
          2
        ]
      ],
      "text": "我方目前出戰角色獲得1點充能。",
      "card": "images/actions/starsigns.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "leave-it": {
      "name": "交給我吧！",
      "cost": [
        [
          "",
          0
        ]
      ],
      "text": "我方下次執行「切換角色」行動時：將此次切換視為「快速行動」而非「戰鬥行動」。",
      "card": "images/actions/leave-it.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "changing-shifts": {
      "name": "換班時間",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "我方下次執行「切換角色」行動時：少花費1個元素骰。",
      "card": "images/actions/changing-shifts.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "toss-up": {
      "name": "一擲乾坤",
      "cost": [
        [
          "",
          0
        ]
      ],
      "text": "選擇任意元素骰重擲，可重擲2次。",
      "card": "images/actions/toss-up.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "sweet-madame": {
      "name": "甜甜花釀雞",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "治療目標角色1點。\n（每回合每個角色最多食用1次「料理」）",
      "card": "images/actions/sweet-madame.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "smoked-chicken": {
      "name": "北地煙燻雞",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "text": "本回合中，目標角色下一次普通攻擊少花費1個無色元素。\n（每回合每個角色最多食用1次「料理」）",
      "card": "images/actions/smoked-chicken.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "calx": {
      "name": "白堊之術",
      "cost": [
        [
          "any",
          1
        ]
      ],
      "text": "從最多2個我方後臺角色身上，轉移1點充能到我方出戰角色。",
      "card": "images/actions/calx.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "quick-knit": {
      "name": "快快縫補術",
      "cost": [
        [
          "any",
          1
        ]
      ],
      "text": "選擇一個我方「召喚物」，使其「可用次數」+1。",
      "card": "images/actions/quick-knit.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "send-off": {
      "name": "送你一程",
      "cost": [
        [
          "same",
          2
        ]
      ],
      "text": "選擇一個敵方「召喚物」，將其消滅。",
      "card": "images/actions/send-off.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "guardian": {
      "name": "護法之誓",
      "cost": [
        [
          "any",
          4
        ]
      ],
      "text": "消滅所有「召喚物」。（不分敵我！）",
      "card": "images/actions/guardian.png",
      "sort": 30,
      "kind": "事件牌"
    },
    "bloom-amrita": {
      "name": "綻放祝福：甘露",
      "kind": "支援牌",
      "cost": [
        [
          "hydro",
          2
        ]
      ],
      "card": "images/actions/bloom-0.png",
      "generated": true,
      "text": "擲骰階段：必定擲出2個水元素骰與2個草元素骰。\n每回合第2次打出卡牌後：我方受傷最多的角色生命值上限+2。"
    },
    "bloom-overgrow": {
      "name": "綻放祝佑・蔓生",
      "kind": "支援牌",
      "cost": [
        [
          "dendro",
          2
        ]
      ],
      "card": "images/actions/bloom-1.png",
      "generated": true,
      "text": "擲骰階段：必定擲出2個水元素骰與2個草元素骰。\n我方觸發元素反應後：造成1點水元素傷害。（每回合1次）"
    },
    "thousand-dreams": {
      "name": "千夜浮夢",
      "card": "images/actions/thousand-dreams.png",
      "kind": "裝備牌",
      "cost": [
        [
          "any",
          3
        ]
      ],
      "sort": 2,
      "text": "角色造成的傷害+1。\n我方角色引發元素反應時：傷害+1。（每回合至多2次）\n（法器角色才能裝備；角色最多裝備1件武器）"
    },
    "countdown-0": {
      "name": "戲法倒計時：0",
      "card": "images/actions/countdown-3.png",
      "kind": "事件牌",
      "cost": [
        [
          "any",
          0
        ]
      ],
      "sort": 8,
      "generated": true,
      "text": "將所有元素骰轉換為萬能元素，抽4張牌。\n從手牌或牌庫捨棄此牌後：將1張費用比此牌少1個元素骰的「戲法倒計時」置於牌庫頂。"
    },
    "countdown-1": {
      "name": "戲法倒計時：1",
      "card": "images/actions/countdown-3.png",
      "kind": "事件牌",
      "cost": [
        [
          "any",
          1
        ]
      ],
      "sort": 8,
      "generated": true,
      "text": "將所有元素骰轉換為萬能元素，抽4張牌。\n從手牌或牌庫捨棄此牌後：將1張費用比此牌少1個元素骰的「戲法倒計時」置於牌庫頂。"
    },
    "countdown-2": {
      "name": "戲法倒計時：2",
      "card": "images/actions/countdown-3.png",
      "kind": "事件牌",
      "cost": [
        [
          "any",
          2
        ]
      ],
      "sort": 8,
      "generated": true,
      "text": "將所有元素骰轉換為萬能元素，抽4張牌。\n從手牌或牌庫捨棄此牌後：將1張費用比此牌少1個元素骰的「戲法倒計時」置於牌庫頂。"
    },
    "countdown-3": {
      "name": "戲法倒計時：3",
      "card": "images/actions/countdown-3.png",
      "kind": "事件牌",
      "cost": [
        [
          "any",
          3
        ]
      ],
      "sort": 8,
      "generated": false,
      "text": "將所有元素骰轉換為萬能元素，抽4張牌。\n從手牌或牌庫捨棄此牌後：將1張費用比此牌少1個元素骰的「戲法倒計時」置於牌庫頂。"
    },
    "fruit-fulfillment": {
      "name": "盈滿之實",
      "card": "images/actions/fruit-fulfillment.png",
      "kind": "裝備牌",
      "cost": [
        [
          "same",
          3
        ]
      ],
      "sort": 2,
      "text": "角色造成的傷害+1。入場時：抽2張牌。（法器角色才能裝備；角色最多裝備1件武器）"
    }
  },
  "keywords": {
    "穿透傷害": "穿透傷害無法受到傷害加成，但是也無法被護盾、傷害免疫等效果抵消。",
    "費用降低": "這張卡牌的費用減少1點。",
    "被動技能": "這類技能會持續生效，無需主動使用。",
    "元素爆發": "角色的充能達到上限時，可以消耗所有的充能，來使用威力強大的「元素爆發」。",
    "狂歡值": "我方造成的傷害+1。（包括角色引發的擴散傷害）\n＊可用次數：＊1（可疊加，沒有上限）",
    "持續回合": "每回合結束階段，＊持續回合＊-1；\n＊持續回合＊耗盡後，立刻棄置此牌。",
    "水元素傷害": "附著【水元素】，可發生元素反應：\n【火】＊蒸發：＊本傷害+2\n【雷】＊感電：＊本傷害+1，對目標以外的所有敵方角色造成1點穿透傷害\n【冰】＊凍結：＊本傷害+1，使目標本回合無法行動（受到物理或火元素傷害後提前解除，但是傷害+2）\n【草】＊綻放：＊本傷害+1，生成使下次火元素或雷元素傷害+2的[草原核]\n【雷】＊月感電：＊生成回合結束時造成2點【雷元素傷害】的[雷暴雲]。（可用次數1，可疊加，沒有上限，入場或可用次數增加時，賦予敵方隨機1張手牌[電擊]）",
    "草元素傷害": "附著【草元素】，可發生元素反應：\n【水】＊綻放：＊本傷害+1，生成使下次火元素或雷元素傷害+2的[草原核]\n【火】＊燃燒：＊本傷害+1，召喚[燃燒烈焰]\n【雷】＊原激化：＊本傷害+1，生成[激化領域]",
    "沙龍成員": "＊結束階段：＊造成1點【水元素傷害】。如果我方存在生命值至少為6的角色，則對一位受傷最少的我方角色造成1點〔穿透傷害〕，然後再造成1點【水元素傷害】。\n＊可用次數：＊2（可疊加，最多疊加到4次）",
    "眾水的歌者": "＊結束階段：＊治療所有我方角色1點。如果我方存在生命值不多於5的角色，則再治療一位受傷最多的角色1點。\n＊可用次數：＊2（可疊加，最多疊加到4次）",
    "聖俗雜座": "在「始基力：荒性」和「始基力：芒性」之中，切換芙寧娜的形態。",
    "普世歡騰": "我方出戰角色受到傷害或治療後：疊加1點〔狂歡值〕。\n＊持續回合：＊2",
    "普通攻擊": "角色的基本攻擊。元素骰總數為偶數時視為重擊；切換角色後的首次普通攻擊視為下落攻擊。",
    "元素戰技": "支付所示元素骰後使用的角色技能，通常可獲得1點充能。",
    "可用次數": "觸發對應效果後減少可用次數，耗盡時移除此狀態或卡牌。",
    "重擊": "行動前，我方元素骰總數為偶數時，普通攻擊視為重擊。",
    "戰鬥行動": "完成後輪到對手行動；若對手已宣布回合結束，則繼續由我方行動。",
    "快速行動": "完成後仍由我方繼續行動。",
    "元素變化": "行動階段開始時，若我方角色包含對應兩種元素且沒有其他元素，將此牌取入手牌，再棄置並生成到場上，轉換4個元素骰。"
  },
  "tips": [
    "切換出戰角色屬於戰鬥行動，進行切換後將會輪到對手進行行動。",
    "藉由「秘典之盒」趣由前輩學者製作的感應機關，可以在大世界的各個地方找到能夠挑戰的牌手。"
  ],
  "defeatTips": [
    "進行元素調和，多使用元素戰技",
    "合理分配資源，盡量每回合用完元素骰"
  ],
  "match": {
    "first": "own",
    "dice": 8
  }
};
