// ===== 閃爍：四角星芒與小圓點，各有自己的節奏，大部分時間很暗、偶爾亮起（一閃一閃）=====
// 用法：card.js 的 bg 加一層 { gen: 'sparkles', depth: .15, stars: 26, dots: 70, seed: 7 }
//   stars = 星芒數、dots = 往上飄的小亮點數、seed = 亂數種子（換一個數字 = 換一種排列）
function star4(g, x, y, r, a) {
  const w = r * .2, glow = g.createRadialGradient(x, y, 0, x, y, r * 1.4);
  glow.addColorStop(0, 'rgba(255,255,255,' + (a * .5) + ')'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
  g.fillStyle = 'rgba(255,255,255,' + a + ')';
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + w, y - w); g.lineTo(x + r, y); g.lineTo(x + w, y + w);
  g.lineTo(x, y + r); g.lineTo(x - w, y + w); g.lineTo(x - r, y); g.lineTo(x - w, y - w); g.closePath(); g.fill();
}
EFFECTS.sparkles = {
  init(l, view) {
    const o = Object.assign({ stars: 26, dots: 70, seed: 7 }, l.spec), R = FX.rng(o.seed * 7919 + 1);
    const [vx, vy, vw, vh] = view;
    l.parts = [];
    for (let i = 0; i < o.stars; i++) l.parts.push({ star: true, x: vx + R() * vw, y: vy + R() * vh * .8, r: 7 + R() * 13, w: .6 + R() * 1.4, ph: R() * 20 });
    for (let i = 0; i < o.dots; i++) l.parts.push({ star: false, x: vx + R() * vw, y: vy + R() * vh * .9, r: 1.3 + R() * 2.4, w: .4 + R() * 1.2, ph: R() * 20, drift: 6 + R() * 10 });
  },
  draw(l, t) {
    const g = FX.ctx(l);
    for (const p of l.parts) {
      const k = Math.max(0, Math.sin(t * p.w + p.ph)), a = k * k * k;
      if (a < .03) continue;
      if (p.star) star4(g, p.x, p.y, p.r * (.55 + .45 * a), a);
      else { g.fillStyle = 'rgba(255,255,255,' + (a * .9) + ')'; g.beginPath(); g.arc(p.x, p.y - ((t * p.drift + p.ph * 50) % 160), p.r, 0, Math.PI * 2); g.fill(); }
    }
  },
};
