// 甘雨 · 喜茶：分層背景（壁紙 + 底部雲浪），角色微微右傾
// 雪花特效暫時關掉：程式還留在下面的 effects.snow，把 bg 裡那一行的註解拿掉就會恢復
CARD({ name: '甘雨', frame: 'shiny', bgFocus: [.5, .5], bgScale: 1,
  bg: [
    { src: 'bg-wallpaper.png', depth: 1 },                  // 壁紙
    // { gen: 'snow', depth: .5 },                          // 雪花（在雲與角色後面，會被遮住）—— 暫時關閉
    { src: 'bg-clouds.png', depth: .2 },                    // 底部雲浪（下緣已補白）
  ],
  effects: {
    // 雪花：從畫面上方左右兩側生成（避開角色頭頂），緩緩左右飄、旋轉往下落，越往下越小，到最底部只剩原本的 1/2 ～ 1/3；
    //       落到底部後從上方重新生成，每次重新生成都隨機換一種外型、換一個位置
    //   count   畫面中的雪花數；size 原本的半徑範圍（背景圖像素）；end 到底部時剩下的比例範圍
    //   lanes   生成的水平範圍（插圖窗寬度的比例，0 = 左緣）；spawn 生成高度（插圖窗高度的比例，0 = 最上緣）
    //   fall    落完整個畫面需要的秒數範圍（越大越慢）
    snow: {
      init(l, view) {
        l.o = Object.assign({ count: 8, seed: 11, size: [40, 84], end: [1 / 3, 1 / 2],
          lanes: [[.02, .2], [.8, .98]], spawn: [0, .15], fall: [90, 150] }, l.spec);
        l.view = view;
        l.sprites = [0, 1, 2, 3, 4, 5].map(v => this.sprite(v));
        const R = FX.rng(l.o.seed);
        l.parts = Array.from({ length: l.o.count }, (_, i) => ({ i, p: i / l.o.count + R() * .1, dur: l.o.fall[0] + R() * (l.o.fall[1] - l.o.fall[0]), n: null }));
      },
      // 每一輪重新生成：用（第幾片、第幾輪）當種子，同一輪每次算出來都一樣
      respawn(l, f, n) {
        const o = l.o, R = FX.rng(o.seed * 7919 + f.i * 131 + n * 17 + 1), rr = ([a, b]) => a + R() * (b - a);
        const lane = o.lanes[(f.i + n) % o.lanes.length];                       // 左右輪流，兩側數量平均
        Object.assign(f, { n, x: rr(lane), y0: rr(o.spawn), r: rr(o.size), end: rr(o.end), s: R() * l.sprites.length | 0,
          sw: 4 + R() * 8, sf: .12 + R() * .2, ph: R() * 6, rot: R() * 6, spin: (R() - .5) * .4 });
      },
      draw(l, t) {
        const g = FX.ctx(l), [vx, vy, vw, vh] = l.view;
        for (const f of l.parts) {
          const c = f.p + t / f.dur, n = Math.floor(c), k = c - n;               // k：0 = 剛生成、1 = 落到最底部
          if (f.n !== n) this.respawn(l, f, n);
          const x = vx + f.x * vw + Math.sin(t * f.sf + f.ph) * f.sw;
          const y = vy + (f.y0 + (1.02 - f.y0) * k) * vh;
          const r = f.r * (1 - (1 - f.end) * k);                                // 越往下越小
          g.globalAlpha = Math.min(1, k * 12, (1 - k) * 25) * .9;               // 生成時淡入、到底部淡出
          g.save(); g.translate(x, y); g.rotate(f.rot + t * f.spin);
          g.drawImage(l.sprites[f.s], -r, -r, r * 2, r * 2);
          g.restore();
        }
        g.globalAlpha = 1;
      },
      // 預先畫好六種六角雪花（白色枝狀＋淡藍描邊，淺色背景上才看得清楚），每幀只要縮放、旋轉貼上去
      //   0 兩對分枝  1 三對漸短的蕨葉分枝  2 中心六角板＋分叉尖端  3 一對長分枝再分叉  4 尖端小圓＋內圈六角  5 十二芒長短交錯
      sprite(v) {
        const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
        const g = c.getContext('2d'), R = S / 2, A = R * .8;
        g.translate(R, R);
        const glow = g.createRadialGradient(0, 0, 0, 0, 0, R);
        glow.addColorStop(0, 'rgba(150,195,240,.35)'); glow.addColorStop(.4, 'rgba(150,195,240,.12)'); glow.addColorStop(1, 'rgba(150,195,240,0)');
        g.fillStyle = glow; g.fillRect(-R, -R, S, S);
        const path = new Path2D(), dots = [];
        const V = (P, y, d) => { path.moveTo(...P(0, y)); path.lineTo(...P(-d * .7, y - d * .7)); path.moveTo(...P(0, y)); path.lineTo(...P(d * .7, y - d * .7)); };
        const hex = (r, rot = 0) => { for (let i = 0; i <= 6; i++) { const a = rot + i * Math.PI / 3; path[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r); } };
        const arms = v === 5 ? 12 : 6;
        for (let i = 0; i < arms; i++) {
          const a = i * 2 * Math.PI / arms, ca = Math.cos(a), sa = Math.sin(a), P = (x, y) => [x * ca - y * sa, x * sa + y * ca];
          const len = v === 5 && i % 2 ? A * .55 : A;
          path.moveTo(...P(0, v === 2 ? -A * .3 : 0)); path.lineTo(...P(0, -len));
          if (v === 0) { V(P, -A * .45, A * .3); V(P, -A * .72, A * .2); }
          if (v === 1) { V(P, -A * .3, A * .36); V(P, -A * .52, A * .28); V(P, -A * .74, A * .18); }
          if (v === 2) { V(P, -A * .78, A * .2); }
          if (v === 3) { const y = -A * .5, d = A * .42; V(P, y, d); for (const sx of [-1, 1]) { path.moveTo(...P(sx * d * .4, y - d * .4)); path.lineTo(...P(sx * d * .4, y - d * .4 - A * .14)); } }   // 長分枝中段再往上分叉
          if (v === 4) { V(P, -A * .6, A * .22); dots.push(P(0, -A)); }
          if (v === 5 && !(i % 2)) V(P, -A * .62, A * .2);
        }
        if (v === 2) hex(A * .3);
        if (v === 4) hex(A * .3, Math.PI / 6);
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = 'rgba(110,160,220,.85)'; g.lineWidth = 10; g.stroke(path);     // 淡藍描邊
        g.fillStyle = 'rgba(110,160,220,.85)'; for (const [x, y] of dots) { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = '#fff'; g.lineWidth = 4.8; g.stroke(path);
        g.fillStyle = '#fff'; for (const [x, y] of dots) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
        if (v === 0 || v === 5) { g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill(); }
        return c;
      },
    },
  },
  charaScale: 1.15, charaAnchor: 'top', charaY: .06, charaX: 0, charaRot: 8 });
