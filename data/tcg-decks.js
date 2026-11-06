/* 七聖召喚：一副預設牌組及四副空白牌組。行動牌已經全部拿掉，牌組只有三位角色；actions 留著空陣列。
   eventDice 是兩顆事件骰子各六面的裝備貼紙（js/tcg/engine.js 的 EQUIPS 的 id：天賦、武器、聖遺物；null 是空白面；在編輯牌組的「事件骰子」分頁改）；
   沒寫就是兩顆都空白（預設牌組就是這樣：骰子預設是空的，自己貼；2026-11-05 使用者訂的）。
   預設牌組也是 ?profile=video 比對錄影用的陣容（js/tcg/battle.js 的 ownLineup 取第一副；那時候不擲事件骰子）。 */
const TCG_DECKS = {
  "active": 0,
  "decks": [
    {
      "name": "我的牌組",
      "characters": [
        "invokation/sangonomiya-kokomi",
        "invokation/mona",
        "invokation/nahida"
      ],
      "actions": []
    },
    { "name": "我的牌組", "characters": [], "actions": [] },
    { "name": "我的牌組", "characters": [], "actions": [] },
    { "name": "我的牌組", "characters": [], "actions": [] },
    { "name": "我的牌組", "characters": [], "actions": [] }
  ],
  "cards": {}
};
