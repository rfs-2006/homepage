// 커서 별 효과 (데스크톱 마우스만, 첫 화면에만)
// - 홈 첫 화면(네이비): 흐린 별이 깔려 있고 커서 근처 별만 밝아지며 커서·서로와 선으로 이어진다 (별 잇기)
// - About 첫 화면(사진): 커서가 지나간 길에 별이 떨어지고 가까운 별끼리 이어져 흘러가다 사라진다 (별자리 꼬리)
// 화면 위에 고정된 캔버스 하나에 그리고, 영역(아래 AREAS)이 화면에 보일 때 그 영역 안에만 그린다.
// 페이지는 앱이 다시 그리므로 요소를 매 프레임 다시 찾는다. 폰·'움직임 줄이기' 설정이면 아무것도 안 한다.
(function () {
  if (!window.matchMedia || matchMedia('(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)').matches) return;

  // 영역: el = 기준 요소, bottom = 이 요소의 윗변에서 영역을 끝낸다 (홈은 소식 슬라이드 위까지만)
  var AREAS = [
    { kind: 'field', el: function () { return document.querySelector('.bx-hero:not(.bx-m)'); }, bottom: function (h) { return h.querySelector('.bx-bandx'); } },
    { kind: 'trail', el: function () { return document.querySelector('main.pgx[data-screen-label="소개"] > .pg-hero'); } },
  ];

  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:45';
  document.body.appendChild(cv);
  var cx = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
  function fit() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  fit(); addEventListener('resize', fit);

  var m = { x: -999, y: -999, t: 0 };
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { m.x = e.clientX; m.y = e.clientY; m.t = Date.now(); } }, { passive: true });
  document.addEventListener('pointerleave', function () { m.x = m.y = -999; });

  // 별 잇기 상태 (영역 기준 좌표)
  var field = { stars: [], w: 0, h: 0, p: { x: -999, y: -999 } };
  function seedField(w, h) {
    field.w = w; field.h = h; field.stars = [];
    var n = Math.round(w * h / 5200);
    for (var i = 0; i < n; i++) field.stars.push({ x: Math.random() * w, y: Math.random() * h, r: .5 + Math.random() * 1.2, t: Math.random() * 6, g: 0 });
  }
  // 별자리 꼬리 상태 (영역 기준 좌표)
  var trail = { stars: [], head: { x: -999, y: -999 }, last: null };

  function drawField(r, inside, ts) {
    var w = r.width, h = r.height;
    if (Math.abs(w - field.w) > 40 || Math.abs(h - field.h) > 40) seedField(w, h);
    var p = field.p, mx = m.x - r.left, my = m.y - r.top, C = '143,170,220', R = 150, near = [];
    if (p.x < -900 && inside) { p.x = mx; p.y = my; }
    p.x += (mx - p.x) * 0.2; p.y += (my - p.y) * 0.2;
    cx.save(); cx.beginPath(); cx.rect(r.left, r.top, w, h); cx.clip(); cx.translate(r.left, r.top);
    for (var i = 0; i < field.stars.length; i++) {
      var s = field.stars[i], d = inside ? Math.hypot(s.x - p.x, s.y - p.y) : 1e9;
      s.g += ((d < R ? 1 - d / R : 0) - s.g) * 0.08;
      if (s.g > .05) near.push(s);
      var tw = .35 + .25 * Math.sin(ts / 900 + s.t);
      cx.fillStyle = 'rgba(242,239,232,' + (tw * .45 + s.g * .5) + ')';
      cx.beginPath(); cx.arc(s.x, s.y, s.r + s.g * 1.2, 0, 7); cx.fill();
    }
    cx.lineWidth = .7;
    for (var a = 0; a < near.length; a++) {
      var A = near[a];
      cx.strokeStyle = 'rgba(' + C + ',' + A.g * .45 + ')';
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(A.x, A.y); cx.stroke();
      for (var b = a + 1; b < near.length; b++) {
        var B = near[b], dd = Math.hypot(A.x - B.x, A.y - B.y);
        if (dd < 90) { cx.strokeStyle = 'rgba(' + C + ',' + Math.min(A.g, B.g) * .35 * (1 - dd / 90) + ')'; cx.beginPath(); cx.moveTo(A.x, A.y); cx.lineTo(B.x, B.y); cx.stroke(); }
      }
    }
    if (inside) { var g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 30); g.addColorStop(0, 'rgba(' + C + ',.32)'); g.addColorStop(1, 'rgba(' + C + ',0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, 30, 0, 7); cx.fill(); }
    cx.restore();
  }

  function drawTrail(r, inside) {
    var T = trail, hd = T.head, mx = m.x - r.left, my = m.y - r.top, C = '247,246,243';
    if (inside) {
      if (hd.x < -900) { hd.x = mx; hd.y = my; }
      hd.x += (mx - hd.x) * 0.18; hd.y += (my - hd.y) * 0.18;
      if (!T.last || Math.hypot(hd.x - T.last.x, hd.y - T.last.y) > 14) {
        var an = Math.random() * Math.PI * 2, dist = Math.random() * 10;
        T.stars.push({ x: hd.x + Math.cos(an) * dist, y: hd.y + Math.sin(an) * dist, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, life: 1, r: .8 + Math.random() * 1.4 });
        T.last = { x: hd.x, y: hd.y };
        if (T.stars.length > 70) T.stars.shift();
      }
    } else { hd.x = hd.y = -999; T.last = null; }
    for (var i = 0; i < T.stars.length; i++) { var s = T.stars[i]; s.x += s.vx; s.y += s.vy; s.life -= 0.006; }
    while (T.stars.length && T.stars[0].life <= 0) T.stars.shift();
    if (!T.stars.length && !inside) return;
    cx.save(); cx.beginPath(); cx.rect(r.left, r.top, r.width, r.height); cx.clip(); cx.translate(r.left, r.top);
    cx.lineWidth = .6;
    for (var a = 0; a < T.stars.length; a++) for (var b = a + 1; b < Math.min(T.stars.length, a + 6); b++) {
      var A = T.stars[a], B = T.stars[b], d = Math.hypot(A.x - B.x, A.y - B.y);
      if (d > 70) continue;
      cx.strokeStyle = 'rgba(' + C + ',' + Math.min(A.life, B.life) * .45 * (1 - d / 70) + ')';
      cx.beginPath(); cx.moveTo(A.x, A.y); cx.lineTo(B.x, B.y); cx.stroke();
    }
    for (var k = 0; k < T.stars.length; k++) { var q = T.stars[k]; cx.fillStyle = 'rgba(' + C + ',' + q.life * .8 + ')'; cx.beginPath(); cx.arc(q.x, q.y, q.r, 0, 7); cx.fill(); }
    if (inside) {
      var g = cx.createRadialGradient(hd.x, hd.y, 0, hd.x, hd.y, 26); g.addColorStop(0, 'rgba(' + C + ',.25)'); g.addColorStop(1, 'rgba(' + C + ',0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(hd.x, hd.y, 26, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(' + C + ',.9)'; cx.lineWidth = 1.2; cx.beginPath();
      cx.moveTo(hd.x - 6, hd.y); cx.lineTo(hd.x + 6, hd.y); cx.moveTo(hd.x, hd.y - 6); cx.lineTo(hd.x, hd.y + 6); cx.stroke();
    }
    cx.restore();
  }

  var drew = false;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    var any = false;
    for (var i = 0; i < AREAS.length; i++) {
      var ar = AREAS[i], el = ar.el();
      if (!el || !el.offsetParent && el.getClientRects().length === 0) continue;
      var rc = el.getBoundingClientRect(), top = rc.top, bot = rc.bottom;
      var bt = ar.bottom && ar.bottom(el); if (bt) bot = bt.getBoundingClientRect().top;
      if (bot <= 0 || top >= H || bot - top < 80) continue;
      var r = { left: rc.left, top: top, width: rc.width, height: bot - top };
      var inside = m.x >= r.left && m.x <= r.left + r.width && m.y >= r.top && m.y <= r.top + r.height;
      if (!any) { cx.clearRect(0, 0, W, H); any = true; }
      if (ar.kind === 'field') drawField(r, inside, ts); else drawTrail(r, inside);
    }
    if (!any && drew) cx.clearRect(0, 0, W, H);
    drew = any;
  }
  requestAnimationFrame(frame);
})();
