/* 行動牌：已經全部從遊戲裡拿掉（2026-10-29），牌組只有角色牌，對局不抓牌。
   角色技能生成的牌（追影彈、噬骸能量塊、厄靈…）定義在各自的規則檔（js/tcg/chars/），生成時直接使用（js/tcg/engine.js 的 autoPlayCard）。
   這裡只留給 js/tcg/battle.js、js/tcg/content.js 用的空牌組 */
const GENERIC_DECK=[];
