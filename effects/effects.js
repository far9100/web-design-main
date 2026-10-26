// ===== 特效登記處：每種程式繪製的背景層登記成 EFFECTS.<名稱> = { init(l, view), draw(l, t) } =====
// 共用特效放在 effects/ 底下；只給某個角色用的特效，直接寫在該角色的 card.js 的 effects 裡（見 README）
//   l        這一層：{ el: 畫布, spec: card.js 裡那一層的設定 { gen, depth, ...選項 }, nw, nh: 背景圖座標尺寸 }
//            需要記住的東西（粒子等）直接掛在 l 上
//   view     [x, y, w, h]：插圖窗在背景圖座標上的範圍（只在看得到的地方放東西）
//   t        秒
window.EFFECTS = {};
const FX = {
  // 固定種子的亂數：同一張卡每次開啟，粒子位置都一樣
  rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  // 清空這一層的畫布，回傳之後用背景圖座標作畫的 context
  ctx(l) {
    const g = l.el.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, l.el.width, l.el.height);
    g.setTransform(l.el.width / l.nw, 0, 0, l.el.height / l.nh, 0, 0);
    return g;
  },
};
