// 艾梅莉埃 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "逐影槍術 · 改",
  "kind": "normal",
  "label": "普通攻擊",
  "icon": "skills/0.png",
  "cost": [
   [
    "dendro",
    1
   ],
   [
    "same",
    2
   ]
  ],
  "text": "造成2點物理傷害。"
 },
 {
  "title": "擷萃調香",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "dendro",
    3
   ]
  ],
  "text": "召喚柔燈之匣 · 一階。"
 },
 {
  "title": "香氛演繹",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/2.png",
  "cost": [
   [
    "dendro",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "造成1點草元素傷害，召喚柔燈之匣 · 三階。"
 },
 {
  "title": "柔燈之匣 · 一階",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/3.png",
  "imgs": [
   {
    "src": "skills/3_1.png",
    "desc": "普通牌面"
   }
  ],
  "text": "結束階段：造成1點草元素傷害。\n我方造成燃燒反應傷害後：此牌升級為柔燈之匣 · 二階。\n可用次數：3（可疊加，最多疊加到6次）"
 },
 {
  "title": "柔燈之匣 · 二階",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/4.png",
  "imgs": [
   {
    "src": "skills/4_1.png",
    "desc": "普通牌面"
   }
  ],
  "text": "結束階段：造成2點草元素傷害。\n可用次數：3（可疊加，最多疊加到6次）"
 },
 {
  "title": "柔燈之匣 · 三階",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/5.png",
  "imgs": [
   {
    "src": "skills/5_1.png",
    "desc": "普通牌面"
   }
  ],
  "text": "結束階段：對敵方全體造成1點草元素傷害。\n可用次數：1"
 },
 {
  "title": "餘薰",
  "kind": "passive",
  "label": "被動技能",
  "icon": "skills/6.png",
  "imgs": [
   {
    "src": "skills/6_1.png",
    "desc": "燃燒烈焰"
   }
  ],
  "text": "我方燃燒烈焰入場時：下次雙方角色使用技能後，觸發一次燃燒烈焰的回合結束效果。（每回合2次）\n\n燃燒烈焰\n召喚物\n結束階段：造成1點火元素傷害。\n可用次數：1（可疊加，最多疊加到2次）"
 },
 {
  "title": "草元素傷害",
  "kind": "",
  "label": "附著草元素，可發生元素反應：",
  "icon": "skills/7.png",
  "imgs": [
   {
    "src": "skills/7_1.png",
    "desc": "燃燒烈焰"
   }
  ],
  "text": "附著草元素，可發生元素反應：\n【草元素+水元素】綻放：本傷害+1，生成使下次火元素或雷元素傷害+2的[草原核]\n【草元素+火元素】燃燒：本傷害+1，生成回合結束時造成1點火元素傷害的[燃燒烈焰]（可用次數1，最多疊加到2）\n【草元素+雷元素】原激化：本傷害+1，生成生成使下2次草元素或雷元素傷害+1的[激化領域]\n【草元素+水元素】月綻放：本傷害+1，並賦予我方隨機1張手牌[費用降低]\n\n草原核\n出戰狀態\n我方對敵方出戰角色造成火元素傷害或雷元素傷害時，傷害值+2。\n可用次數：1\n\n激化領域\n出戰狀態\n我方對敵方出戰角色造成雷元素傷害或草元素傷害時，傷害值+1。\n可用次數：2\n\n燃燒烈焰\n召喚物\n結束階段：造成1點火元素傷害。\n可用次數：1（可疊加，最多疊加到2次）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/8.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n可用次數\n此牌效果觸發後，會消耗1次可用次數；\n可用次數耗盡後，立刻棄置此牌。"
 }
]);
