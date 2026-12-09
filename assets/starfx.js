// 커서 별 효과 (데스크톱 마우스만)
// - 홈 첫 화면(네이비): 평소엔 안 보이고, 커서 근처 별만 떠올라 반짝이며 커서·서로와 선으로 이어진다 (별 잇기). 리포트 슬라이드 칸 위에는 안 그린다
// - About 페이지 전체: 커서가 지나간 길에 별이 떨어지고 가까운 별끼리 이어져 흘러가다 사라진다 (별자리 꼬리)
// 효과가 켜진 영역에서는 기본 커서를 숨기고 별이 커서 노릇을 한다. 링크·버튼 위에서는 손가락 커서를 그대로 둔다
// 화면 위에 고정된 캔버스 하나에 그리고, 영역(AREAS)이 화면에 보일 때 그 영역 안에만 그린다.
// 페이지는 앱이 다시 그리므로 요소를 매 프레임 다시 찾는다. 폰·'움직임 줄이기' 설정이면 아무것도 안 한다.
(function () {
  if (!window.matchMedia || matchMedia('(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)').matches) return;

  // hole = 영역 안에서 비워 둘 요소 (홈은 리포트 슬라이드 칸)
  var AREAS = [
    { kind: 'field', el: function () { return document.querySelector('.bx-hero:not(.bx-m)'); }, hole: function (h) { return h.querySelector('.bx-band'); } },
    { kind: 'trail', el: function () { return document.querySelector('main.pgx[data-screen-label="소개"]'); } },
  ];

  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:45';
  document.body.appendChild(cv);
  var st = document.createElement('style');
  st.textContent = '.sfx-nocur,.sfx-nocur *{cursor:none!important}.sfx-nocur :is(a,button,input,select,textarea,label,summary,[role=button],[onclick])' +
    ',.sfx-nocur :is(a,button,[role=button]) *{cursor:pointer!important}.sfx-nocur :is(input,textarea){cursor:text!important}';
  document.head.appendChild(st);
  var cx = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
  function fit() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  fit(); addEventListener('resize', fit);

  // 별 그림을 미리 한 장씩 만들어 두고 크기·투명도만 바꿔 찍는다 (매 프레임 그라데이션을 만들지 않게)
  // glow: 둥근 빛 번짐 + 밝은 심, spark: 거기에 십자 광채
  function sprite(rgb, spikes) {
    var S = 64, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d'), h = S / 2;
    var rg = g.createRadialGradient(h, h, 0, h, h, h);
    rg.addColorStop(0, 'rgba(' + rgb + ',1)'); rg.addColorStop(.08, 'rgba(' + rgb + ',.9)'); rg.addColorStop(.25, 'rgba(' + rgb + ',.25)'); rg.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = rg; g.fillRect(0, 0, S, S);
    if (spikes) {
      [[1, 0], [0, 1]].forEach(function (v) {
        var lg = g.createLinearGradient(h - v[0] * h, h - v[1] * h, h + v[0] * h, h + v[1] * h);
        lg.addColorStop(0, 'rgba(' + rgb + ',0)'); lg.addColorStop(.5, 'rgba(' + rgb + ',.95)'); lg.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.strokeStyle = lg; g.lineWidth = 1.6; g.beginPath(); g.moveTo(h - v[0] * h, h - v[1] * h); g.lineTo(h + v[0] * h, h + v[1] * h); g.stroke();
      });
    }
    return c;
  }
  var TINTS = ['255,255,255', '214,226,255', '255,236,208', '32,56,100'];   // 흰색, 푸른 별, 따뜻한 별, 밝은 배경용 네이비
  var GLOW = TINTS.map(function (t) { return sprite(t, false); }), SPARK = TINTS.map(function (t) { return sprite(t, true); });
  function star(x, y, size, a, tint, spark) {   // size = 그림 한 변의 픽셀
    if (a <= .01) return;
    cx.globalAlpha = Math.min(1, a);
    cx.drawImage((spark ? SPARK : GLOW)[tint], x - size / 2, y - size / 2, size, size);
    cx.globalAlpha = 1;
  }

  var m = { x: -999, y: -999 };
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { m.x = e.clientX; m.y = e.clientY; } }, { passive: true });
  document.addEventListener('pointerleave', function () { m.x = m.y = -999; });

  // 별 잇기 (영역 기준 좌표). 대부분 작은 별, 일부 중간 별, 몇 개만 십자 광채가 있는 밝은 별
  var field = { stars: [], w: 0, h: 0, p: { x: -999, y: -999 } };
  function seedField(w, h) {
    field.w = w; field.h = h; field.stars = [];
    var n = Math.round(w * h / 4200);
    for (var i = 0; i < n; i++) {
      var k = Math.random(), big = k > .965, mid = k > .82;
      field.stars.push({ x: Math.random() * w, y: Math.random() * h, s: big ? 16 + Math.random() * 8 : mid ? 7 + Math.random() * 4 : 3 + Math.random() * 3,
        spark: big, tint: Math.random() < .7 ? 0 : Math.random() < .6 ? 1 : 2, t: Math.random() * 6, sp: .6 + Math.random() * 1.2, g: 0, base: big ? .75 : mid ? .55 : .4 });
    }
  }
  // 별자리 꼬리 (영역 기준 좌표)
  var trail = { stars: [], head: { x: -999, y: -999 }, last: null };

  function clipArea(r, hole) {
    cx.save(); cx.beginPath(); cx.rect(r.left, r.top, r.width, r.height);
    if (hole) cx.rect(hole.left, hole.top, hole.right - hole.left, hole.bottom - hole.top);
    cx.clip('evenodd');   // 두 사각형이 겹친 곳(구멍)은 빼고 그린다
    cx.translate(r.left, r.top);   // 이후 좌표는 영역 기준
  }

  function drawField(r, inside, hole, ts) {
    var w = r.width, h = r.height;
    if (Math.abs(w - field.w) > 40 || Math.abs(h - field.h) > 40) seedField(w, h);
    var p = field.p, mx = m.x - r.left, my = m.y - r.top, C = '170,195,240', R = 180, near = [];
    p.x = mx; p.y = my;   // 기본 커서를 숨기므로 늦게 따라가지 않고 바로 그 자리
    clipArea(r, hole);
    for (var i = 0; i < field.stars.length; i++) {
      var s = field.stars[i], d = inside ? Math.hypot(s.x - p.x, s.y - p.y) : 1e9;
      s.g += ((d < R ? 1 - d / R : 0) - s.g) * 0.08;
      if (s.g > .05) near.push(s);
      if (s.g < .01) continue;   // 커서 근처 별만 보인다 (멀어지면 서서히 꺼짐)
      var tw = .7 + .3 * Math.sin(ts / 1000 * s.sp + s.t);   // 반짝임
      star(s.x, s.y, s.s * (.9 + s.g * .9), Math.min(1, s.g * 1.9) * tw, s.tint, s.spark || s.g > .6);
    }
    cx.lineWidth = .7;
    for (var a = 0; a < near.length; a++) {
      var A = near[a];
      cx.strokeStyle = 'rgba(' + C + ',' + A.g * .4 + ')';
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(A.x, A.y); cx.stroke();
      for (var b = a + 1; b < near.length; b++) {
        var B = near[b], dd = Math.hypot(A.x - B.x, A.y - B.y);
        if (dd < 95) { cx.strokeStyle = 'rgba(' + C + ',' + Math.min(A.g, B.g) * .32 * (1 - dd / 95) + ')'; cx.beginPath(); cx.moveTo(A.x, A.y); cx.lineTo(B.x, B.y); cx.stroke(); }
      }
    }
    if (inside) star(p.x, p.y, 34 + 4 * Math.sin(ts / 400), .95, 1, true);   // 커서 = 밝은 별 하나
    cx.restore();
  }

  function drawTrail(r, inside) {
    var T = trail, hd = T.head, mx = m.x - r.left, my = m.y - r.top;
    if (inside) {   // 커서 밑 구역이 밝은 배경이면 네이비 별, 어두우면 크림색 별
      var under = document.elementFromPoint(m.x, m.y), sec = under && under.closest('[data-nav]');
      T.dark = !sec || sec.getAttribute('data-nav') === 'dark';
    }
    var C = T.dark === false ? '32,56,100' : '247,246,243';
    if (inside) {
      hd.x = mx; hd.y = my;
      if (!T.last || Math.hypot(hd.x - T.last.x, hd.y - T.last.y) > 14) {
        var an = Math.random() * Math.PI * 2, dist = Math.random() * 10, big = Math.random() < .12;
        T.stars.push({ x: hd.x + Math.cos(an) * dist, y: hd.y + Math.sin(an) * dist, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, life: 1,
          s: big ? 14 + Math.random() * 6 : 4 + Math.random() * 4, spark: big, tint: Math.random() < .75 ? 0 : 2, dark: T.dark });
        T.last = { x: hd.x, y: hd.y };
        if (T.stars.length > 70) T.stars.shift();
      }
    } else { hd.x = hd.y = -999; T.last = null; }
    for (var i = 0; i < T.stars.length; i++) { var s = T.stars[i]; s.x += s.vx; s.y += s.vy; s.life -= 0.006; }
    while (T.stars.length && T.stars[0].life <= 0) T.stars.shift();
    if (!T.stars.length && !inside) return;
    clipArea(r, null);
    cx.lineWidth = .6;
    for (var a = 0; a < T.stars.length; a++) for (var b = a + 1; b < Math.min(T.stars.length, a + 6); b++) {
      var A = T.stars[a], B = T.stars[b], d = Math.hypot(A.x - B.x, A.y - B.y);
      if (d > 70) continue;
      cx.strokeStyle = 'rgba(' + C + ',' + Math.min(A.life, B.life) * .4 * (1 - d / 70) + ')';
      cx.beginPath(); cx.moveTo(A.x, A.y); cx.lineTo(B.x, B.y); cx.stroke();
    }
    for (var k = 0; k < T.stars.length; k++) { var q = T.stars[k]; star(q.x, q.y, q.s, q.life * (q.dark === false ? .7 : .95), q.dark === false ? 3 : q.tint, q.spark); }
    if (inside) star(hd.x, hd.y, 30, .95, T.dark === false ? 3 : 0, true);
    cx.restore();
  }

  var drew = false;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    var any = false;
    for (var i = 0; i < AREAS.length; i++) {
      var ar = AREAS[i], el = ar.el();
      if (!el || el.getClientRects().length === 0) continue;
      var rc = el.getBoundingClientRect();
      if (rc.bottom <= 0 || rc.top >= H) continue;
      var r = { left: rc.left, top: rc.top, width: rc.width, height: rc.height };
      var ho = ar.hole && ar.hole(el), hole = ho ? ho.getBoundingClientRect() : null;
      var inside = m.x >= r.left && m.x <= r.left + r.width && m.y >= r.top && m.y <= r.top + r.height
        && !(hole && m.x >= hole.left && m.x <= hole.right && m.y >= hole.top && m.y <= hole.bottom);
      if (inside) { var u = document.elementFromPoint(m.x, m.y); if (u && u.closest('.nav, .rfs-bot, .rfs-bot-tip, .rfs-chat')) inside = false; }   // 위쪽 메뉴·챗봇 버튼 위는 기본 커서
      if (!el.classList.contains('sfx-nocur')) el.classList.add('sfx-nocur');   // 앱이 다시 그리면 지워지므로 매번 확인
      if (hole && ho.classList.contains('sfx-nocur')) ho.classList.remove('sfx-nocur');
      if (!any) { cx.clearRect(0, 0, W, H); any = true; }
      if (ar.kind === 'field') drawField(r, inside, hole, ts); else drawTrail(r, inside);
    }
    if (!any && drew) cx.clearRect(0, 0, W, H);
    drew = any;
  }
  requestAnimationFrame(frame);
})();
