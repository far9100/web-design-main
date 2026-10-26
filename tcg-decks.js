/* 七聖召喚：四副30張預設牌組及一副空白牌組。
   編輯器最多加入30張行動牌，同名最多2張，秘傳整副最多1張；缺角色、失效卡或張數不符時會提示。 */
const TCG_DECKS = {
  "active": 3,
  "decks": [
    {
      "name": "我的牌組",
      "characters": [
        "Invokation/Wanderer",
        "Invokation/Shenhe",
        "Invokation/Kaedehara_Kazuha"
      ],
      "actions": [
        [
          "talent-wanderer",
          2
        ],
        [
          "talent-kazuha",
          2
        ],
        [
          "vanessa",
          2
        ],
        [
          "strategize",
          2
        ],
        [
          "bestest",
          2
        ],
        [
          "lotus",
          2
        ],
        [
          "liu-su",
          2
        ],
        [
          "liben",
          2
        ],
        [
          "starsigns",
          2
        ],
        [
          "leave-it",
          2
        ],
        [
          "changing-shifts",
          2
        ],
        [
          "toss-up",
          2
        ],
        [
          "sweet-madame",
          2
        ],
        [
          "smoked-chicken",
          2
        ],
        [
          "calx",
          2
        ]
      ]
    },
    {
      "name": "我的牌組",
      "characters": [
        "Invokation/Bennett",
        "Invokation/Electro_Hypostasis",
        "Invokation/Klee"
      ],
      "actions": [
        [
          "vanessa",
          2
        ],
        [
          "strategize",
          2
        ],
        [
          "bestest",
          2
        ],
        [
          "lotus",
          2
        ],
        [
          "liu-su",
          2
        ],
        [
          "liben",
          2
        ],
        [
          "starsigns",
          2
        ],
        [
          "leave-it",
          2
        ],
        [
          "changing-shifts",
          2
        ],
        [
          "toss-up",
          2
        ],
        [
          "sweet-madame",
          2
        ],
        [
          "smoked-chicken",
          2
        ],
        [
          "calx",
          2
        ],
        [
          "quick-knit",
          2
        ],
        [
          "send-off",
          2
        ]
      ]
    },
    {
      "name": "我的牌組",
      "characters": [
        "Invokation/Noelle",
        "Invokation/Dehya",
        "Invokation/Arataki_Itto"
      ],
      "actions": [
        [
          "vanessa",
          2
        ],
        [
          "strategize",
          2
        ],
        [
          "bestest",
          2
        ],
        [
          "lotus",
          2
        ],
        [
          "liu-su",
          2
        ],
        [
          "liben",
          2
        ],
        [
          "starsigns",
          2
        ],
        [
          "leave-it",
          2
        ],
        [
          "changing-shifts",
          2
        ],
        [
          "toss-up",
          2
        ],
        [
          "sweet-madame",
          2
        ],
        [
          "smoked-chicken",
          2
        ],
        [
          "calx",
          2
        ],
        [
          "quick-knit",
          2
        ],
        [
          "send-off",
          2
        ]
      ]
    },
    {
      "name": "我的牌組",
      "characters": [
        "Invokation/Furina",
        "Invokation/Columbina",
        "Invokation/Lauma"
      ],
      "actions": [
        [
          "another-moon",
          1
        ],
        [
          "bloom-blessing",
          1
        ],
        [
          "woven-water",
          2
        ],
        [
          "soothing-water",
          2
        ],
        [
          "moon-radiance",
          2
        ],
        [
          "fruit-fulfillment",
          2
        ],
        [
          "countdown-3",
          2
        ],
        [
          "vanessa",
          2
        ],
        [
          "strategize",
          2
        ],
        [
          "bestest",
          2
        ],
        [
          "lotus",
          2
        ],
        [
          "liu-su",
          2
        ],
        [
          "liben",
          2
        ],
        [
          "starsigns",
          2
        ],
        [
          "leave-it",
          2
        ],
        [
          "changing-shifts",
          2
        ]
      ]
    },
    {
      "name": "我的牌組",
      "characters": [],
      "actions": []
    }
  ],
  "cards": {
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
    }
  }
};
