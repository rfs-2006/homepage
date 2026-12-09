/* 가입 신청과 승인.
 * RFSJoin.open({ sb })  : 로그인 화면의 '회원가입'. 아이디·비밀번호·이름·닉네임·이메일·휴대폰·생년월일·블로그·기수 + 개인정보 수집·이용 동의.
 *                         Supabase 함수 member-signup이 '정지된' 계정을 만든다 → 승인 전에는 로그인이 안 된다.
 * RFSJoin.reset({ sb }) : 로그인 화면의 '비밀번호 찾기'. 아이디 + 가입 휴대폰 → 인증번호 문자 → 새 비밀번호 (함수 member-reset).
 * RFSJoin.admin({ sb }) : 관리자(member-admin의 MEMBER_ADMINS)가 AGORA에서 여는 승인 화면. 승인하면 로그인 가능, 거절하면 즉시 삭제.
 * RFSJoin.isAdmin(sb)   : 관리자면 대기 건수, 아니면 null (화면에 '회원가입 승인' 메뉴를 보일지 정할 때). */
(function () {
  var CSS = '\
.jn{position:fixed;inset:0;z-index:3600;background:rgba(2,5,12,.78);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:56px 16px 40px;font-family:"Pretendard Variable",Pretendard,sans-serif;color:#F7F6F3;opacity:0;transition:opacity .35s ease}\
.jn.show{opacity:1}\
.jn-in{position:relative;width:min(520px,100%);background:#0B1424;border:1px solid rgba(170,205,255,.22);padding:36px 32px 30px;box-shadow:0 30px 80px rgba(0,0,0,.5)}\
@media (max-width:599px){.jn{padding:0}.jn-in{min-height:100%;border:0;padding:56px 20px 32px}}\
.jn-x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;background:none;color:rgba(247,246,243,.7);font-size:22px;cursor:pointer}\
.jn small.k{display:block;font-size:11px;letter-spacing:.24em;color:rgba(247,246,243,.6)}\
.jn h2{margin:4px 0 0;font:400 26px "Noto Serif KR",serif;letter-spacing:-.02em;color:#F7F6F3}\
.jn .lead{margin:10px 0 0;font-size:13.5px;line-height:1.7;color:rgba(247,246,243,.72)}\
.jn form{margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:12px 12px}\
.jn label{display:flex;flex-direction:column;gap:6px;font-size:12px;color:rgba(247,246,243,.7)}\
.jn label.w{grid-column:1/-1}\
.jn label b{font-weight:500;color:#F7F6F3}.jn label i{font-style:normal;color:rgba(247,246,243,.5)}\
.jn input[type=text],.jn input[type=password],.jn input[type=email],.jn input[type=url],.jn input[inputmode]{height:44px;padding:0 12px;border:1px solid rgba(247,246,243,.28);background:rgba(247,246,243,.05);color:#F7F6F3;font:inherit;font-size:15px;border-radius:0;outline:none;width:100%;box-sizing:border-box}\
.jn input:focus{border-color:rgba(247,246,243,.7)}\
.jn .hint{grid-column:1/-1;margin:-4px 0 0;font-size:11.5px;color:rgba(247,246,243,.5)}\
.jn .agree{grid-column:1/-1;margin-top:8px;border-top:1px solid rgba(247,246,243,.16);padding-top:16px}\
.jn .agree h3{margin:0;font-size:13px;font-weight:600;color:#F7F6F3}\
.jn table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12px;line-height:1.6}\
.jn th,.jn td{border:1px solid rgba(247,246,243,.16);padding:8px 10px;text-align:left;vertical-align:top}\
.jn th{width:76px;font-weight:500;color:rgba(247,246,243,.75);background:rgba(247,246,243,.04)}\
.jn td{color:rgba(247,246,243,.8)}\
.jn .agree p{margin:10px 0 0;font-size:12px;line-height:1.6;color:rgba(247,246,243,.6)}.jn .agree a{color:#F7F6F3}\
.jn .chk{flex-direction:row;align-items:center;gap:10px;margin-top:12px;font-size:13.5px;color:#F7F6F3;cursor:pointer}\
.jn .chk input{width:18px;height:18px;margin:0;accent-color:#F7F6F3}\
.jn .er{grid-column:1/-1;margin:0;font-size:12.5px;color:#E8A9A9}.jn .er:empty{display:none}\
.jn button.go{grid-column:1/-1;height:50px;margin-top:6px;border:0;background:#F7F6F3;color:#0F1B2E;font:inherit;font-size:12px;font-weight:600;letter-spacing:.16em;cursor:pointer}\
.jn button.go:disabled{opacity:.55;cursor:default}\
.jn-in.s{width:min(400px,100%);text-align:center}.jn-in.s h2{font:400 30px "Source Serif 4",serif;letter-spacing:.14em}\
.jn form.sm{display:flex;flex-direction:column;gap:8px;margin-top:22px;text-align:left}\
.jn form.sm input[type=text],.jn form.sm input[type=password],.jn form.sm input[type=email],.jn form.sm input[type=url]{height:46px;padding:0 14px;border:1px solid rgba(247,246,243,.26);background:rgba(247,246,243,.05);color:#F7F6F3;font:inherit;font-size:15px;border-radius:0;outline:none;width:100%;box-sizing:border-box}\
.jn form.sm input::placeholder{color:rgba(247,246,243,.45)}\
.jn form.sm input:focus{border-color:rgba(247,246,243,.7)}\
.jn .pol{margin-top:10px;height:120px;overflow-y:auto;padding:12px 14px;border:1px solid rgba(247,246,243,.18);font-size:12px;line-height:1.7;color:rgba(247,246,243,.65)}\
.jn .pol b{display:block;color:#F7F6F3;font-weight:600;margin-bottom:4px}.jn .pol p{margin:4px 0 0}.jn .pol a{color:#F7F6F3}\
.jn form.sm .chk{margin-top:6px}\
.jn form[hidden]{display:none}\
.jn form.sm .go{margin-top:8px}\
.jn .done{margin-top:22px;font-size:14px;line-height:1.8;color:rgba(247,246,243,.8)}\
.jn .row{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:start;padding:16px 0;border-top:1px solid rgba(247,246,243,.14)}\
.jn .row:first-of-type{margin-top:18px}\
.jn .row .nm{font-size:15px}.jn .row .nm em{font-style:normal;color:rgba(247,246,243,.55);font-size:12.5px;margin-left:6px}\
.jn .row .meta{margin-top:4px;font-size:12px;line-height:1.7;color:rgba(247,246,243,.6);word-break:break-all}\
.jn .row .bt{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}\
.jn .row .bt button{height:36px;padding:0 14px;border:1px solid rgba(247,246,243,.35);background:none;color:#F7F6F3;font:inherit;font-size:12.5px;cursor:pointer}\
.jn .row .bt button.mb{background:#F7F6F3;color:#0F1B2E;border-color:#F7F6F3}\
.jn .row .bt button:disabled{opacity:.5;cursor:default}\
.jn .empty{margin-top:20px;font-size:13.5px;color:rgba(247,246,243,.6)}\
';
  var MSG = {
    agree: '개인정보 수집·이용에 동의해 주세요.', id: '아이디는 영문 소문자로 시작하는 4~22자(영문·숫자·._-)로 정해 주세요. 쓸 수 없는 아이디일 수도 있어요.',
    password: '비밀번호는 8자 이상으로 정해 주세요.', name: '이름과 닉네임을 입력해 주세요.', email: '이메일 주소를 확인해 주세요.', phone: '휴대폰 번호를 숫자만 입력해 주세요 (예: 01012345678).',
    birth: '생년월일을 8자리 숫자로 입력해 주세요 (예: 20030315).', age: '만 14세 미만은 가입할 수 없어요.', blog: '블로그 주소는 https://로 시작하게 입력해 주세요.',
    taken: '이미 쓰고 있는 아이디예요. 다른 아이디로 해 주세요.', limit: '같은 곳에서 신청이 너무 많아요. 내일 다시 시도해 주세요.', busy: '승인 대기 중인 신청이 많아요. 잠시 후 다시 시도해 주세요.'
  };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var cur = null;

  function shell(html, cls) {
    if (!document.getElementById('jn-css')) { var c = document.createElement('style'); c.id = 'jn-css'; c.textContent = CSS; document.head.appendChild(c); }
    var opener = cur ? cur.opener : document.activeElement;
    close(true);
    var el = document.createElement('div');
    el.className = 'jn'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="jn-in' + (cls ? ' ' + cls : '') + '"><button class="jn-x" type="button" aria-label="닫기">×</button>' + html + '</div>';
    document.body.appendChild(el);
    el.querySelector('.jn-x').onclick = close;
    el.addEventListener('click', function (e) { if (e.target === el) close(); });
    // Tab은 창 안에서만 돈다. 닫으면 연 버튼으로 포커스를 돌려준다
    cur = { el: el, opener: opener, key: function (e) {
      if (e.key === 'Escape') return close();
      if (e.key !== 'Tab') return;
      var f = [].filter.call(el.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    } };
    document.addEventListener('keydown', cur.key);
    requestAnimationFrame(function () { el.classList.add('show'); });
    return el;
  }
  function close(swap) {
    if (!cur) return;
    document.removeEventListener('keydown', cur.key);
    var el = cur.el, op = cur.opener; cur = null;
    if (!swap && op && op.focus && document.contains(op)) try { op.focus(); } catch (e) {} el.classList.remove('show'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 350);
  }
  // functions.invoke 오류에서 서버가 준 error 코드를 꺼낸다
  function call(sb, name, body) {
    return sb.functions.invoke(name, { body: body }).then(function (r) {
      if (!r.error) return r.data || { ok: true };
      var ctx = r.error.context;
      if (ctx && ctx.status === 404) return { error: 'not_deployed' };
      return ctx && ctx.json ? ctx.json().then(function (j) { return { error: (j && j.error) || 'fail' }; }, function () { return { error: 'fail' }; }) : { error: 'fail' };
    }, function () { return { error: 'fail' }; });
  }

  function open(o) {
    var inp = function (name, ph, type, extra) { return '<input name="' + name + '" type="' + (type || 'text') + '" placeholder="' + ph + '" aria-label="' + ph + '"' + (extra || '') + '>'; };
    var el = shell('<h2>JOIN</h2><form class="sm" novalidate>' +
      inp('login', '아이디', 'text', ' autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="22"') +
      inp('pw', '비밀번호 (8자 이상)', 'password', ' autocomplete="new-password" maxlength="72"') +
      inp('pw2', '비밀번호 확인', 'password', ' autocomplete="new-password" maxlength="72"') +
      inp('realname', '이름', 'text', ' autocomplete="name" maxlength="30"') +
      inp('nickname', '닉네임', 'text', ' maxlength="30"') +
      inp('email', '이메일', 'email', ' autocomplete="email" maxlength="120"') +
      inp('phone', '휴대폰 (승인 결과·비밀번호 찾기 문자)', 'text', ' inputmode="numeric" autocomplete="tel" maxlength="11"') +
      inp('birth', '생년월일 (숫자 8자리)', 'text', ' inputmode="numeric" maxlength="8"') +
      inp('cohort', '기수 (학회원만)', 'text', ' inputmode="numeric" maxlength="3"') +
      inp('blog', '블로그 (선택)', 'url', ' maxlength="200"') +
      '<div class="pol" tabindex="0"><b>개인정보 수집·이용 동의 (필수)</b>' +
      '<p>수집 항목: 아이디, 비밀번호, 이름, 닉네임, 이메일, 휴대폰 번호, 생년월일 (선택: 기수, 블로그). 로그인한 채 쓴 Polaris 질문과 답은 지난 대화 보기용으로 저장</p>' +
      '<p>목적: 학회원 확인과 가입 승인, 승인 결과 문자 안내, 로그인과 비밀번호 찾기(인증번호 문자), 학회원 전용 서비스, 운영 공지</p>' +
      '<p>보유 기간: 탈퇴할 때까지. 승인하지 않은 신청은 즉시 파기</p>' +
      '<p>정보는 Supabase(미국) 클라우드에 저장됩니다. 동의하지 않을 수 있으나 이 경우 가입할 수 없습니다. 만 14세 미만은 가입할 수 없습니다.</p>' +
      '<p><a href="/privacy/" target="_blank" rel="noopener">개인정보처리방침 전문</a></p></div>' +
      '<label class="chk"><input type="checkbox" name="agree">개인정보 수집·이용에 동의합니다</label>' +
      '<p class="er" aria-live="polite"></p><button class="go" type="submit">JOIN</button></form>', 's');
    var f = el.querySelector('form'), er = el.querySelector('.er'), go = el.querySelector('.go');
    setTimeout(function () { try { f.login.focus({ preventScroll: true }); } catch (e) {} }, 200);
    f.birth.oninput = function () { f.birth.value = f.birth.value.replace(/\D/g, '').slice(0, 8); };
    f.phone.oninput = function () { f.phone.value = f.phone.value.replace(/\D/g, '').slice(0, 11); };
    f.cohort.oninput = function () { f.cohort.value = f.cohort.value.replace(/\D/g, '').slice(0, 3); };
    f.onsubmit = function (e) {
      e.preventDefault();
      if (go.disabled) return;
      var v = function (n) { return f[n].value.trim(); };
      var fail = function (m) { er.textContent = m; };
      if (!/^[a-z][a-z0-9._-]{3,21}$/.test(v('login').toLowerCase())) return fail(MSG.id);
      if (f.pw.value.length < 8) return fail(MSG.password);
      if (f.pw.value !== f.pw2.value) return fail('비밀번호 확인이 맞지 않아요.');
      if (!v('realname') || !v('nickname')) return fail(MSG.name);
      if (!/^\d{8}$/.test(v('birth'))) return fail(MSG.birth);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return fail(MSG.email);
      if (!/^01[016789]\d{7,8}$/.test(v('phone'))) return fail(MSG.phone);
      if (v('blog') && !/^https?:\/\/\S+$/i.test(v('blog'))) return fail(MSG.blog);
      if (!f.agree.checked) return fail(MSG.agree);
      er.textContent = ''; go.disabled = true; go.textContent = '보내는 중';
      call(o.sb, 'member-signup', { id: v('login').toLowerCase(), password: f.pw.value, name: v('realname'), nickname: v('nickname'), email: v('email'), phone: v('phone'), birth: v('birth'), cohort: v('cohort'), blog: v('blog'), agree: true }).then(function (r) {
        if (r && r.ok) {
          el.querySelector('.jn-in').innerHTML = '<button class="jn-x" type="button" aria-label="닫기">×</button><h2>신청했어요</h2>' +
            '<p class="done">운영진이 확인하고 승인하면 문자로 알려 드려요. 그다음 <b>' + esc(v('login').toLowerCase()) + '</b>(으)로 로그인할 수 있어요.<br>승인 전에 로그인하면 \'승인 대기 중\'으로 나와요.</p>' +
            '<button class="go" type="button" style="width:100%;margin-top:22px">확인</button>';
          el.querySelector('.jn-x').onclick = close; el.querySelector('.go').onclick = close;
          return;
        }
        go.disabled = false; go.textContent = '신청하기';
        fail(MSG[r && r.error] || (r && r.error === 'not_deployed' ? '회원가입을 준비하고 있어요. contact@caurfs.kr로 문의해 주세요.' : '신청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'));
      });
    };
  }

  // 비밀번호 찾기: 아이디 + 가입 때 적은 휴대폰 → 인증번호 문자 → 새 비밀번호 (Supabase 함수 member-reset)
  function reset(o) {
    var RM = { id: '아이디를 확인해 주세요.', phone: '휴대폰 번호를 숫자만 입력해 주세요 (예: 01012345678).', wait: '방금 보냈어요. 1분 뒤에 다시 요청해 주세요.',
      daily: '오늘은 더 보낼 수 없어요. 내일 다시 시도하거나 contact@caurfs.kr로 문의해 주세요.', rate: '요청이 너무 많아요. 10분 뒤에 다시 시도해 주세요.',
      sms: '문자를 보내지 못했어요. 잠시 후 다시 시도해 주세요.', code: '인증번호가 맞지 않아요.', expired: '인증번호가 만료됐어요. 다시 받아 주세요.',
      password: '비밀번호는 8자 이상으로 정해 주세요.', not_deployed: '비밀번호 찾기를 준비하고 있어요. contact@caurfs.kr로 문의해 주세요.' };
    var inp = function (name, ph, type, extra) { return '<input name="' + name + '" type="' + (type || 'text') + '" placeholder="' + ph + '" aria-label="' + ph + '"' + (extra || '') + '>'; };
    var el = shell('<h2>RESET</h2><p class="lead">가입할 때 적은 휴대폰으로 인증번호를 보내 드려요.</p><form class="sm s1" novalidate>' +
      inp('login', '아이디', 'text', ' autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="22"') +
      inp('phone', '휴대폰 (숫자만)', 'text', ' inputmode="numeric" autocomplete="tel" maxlength="11"') +
      '<p class="er" aria-live="polite"></p><button class="go" type="submit">인증번호 받기</button></form>' +
      '<form class="sm s2" novalidate hidden>' +
      inp('code', '인증번호 6자리', 'text', ' inputmode="numeric" autocomplete="one-time-code" maxlength="6"') +
      inp('pw', '새 비밀번호 (8자 이상)', 'password', ' autocomplete="new-password" maxlength="72"') +
      inp('pw2', '새 비밀번호 확인', 'password', ' autocomplete="new-password" maxlength="72"') +
      '<p class="er" aria-live="polite"></p><button class="go" type="submit">비밀번호 바꾸기</button>' +
      '<p class="lead" style="margin:6px 0 0;font-size:12px">문자가 안 오면 아이디·번호를 확인하고 1분 뒤 <a href="#" class="again" style="color:#F7F6F3">다시 받기</a>. 공용 계정은 운영진에게 문의해 주세요.</p></form>' +
      '<p class="lead" style="font-size:12px">아이디가 기억나지 않으면 · <a href="mailto:contact@caurfs.kr" style="color:#F7F6F3">contact@caurfs.kr</a></p>', 's');
    var f1 = el.querySelector('.s1'), f2 = el.querySelector('.s2'), id = '';
    var num = function (n, k) { n.oninput = function () { n.value = n.value.replace(/\D/g, '').slice(0, k); }; };
    num(f1.phone, 11); num(f2.code, 6);
    setTimeout(function () { try { f1.login.focus({ preventScroll: true }); } catch (e) {} }, 200);
    var busy = function (f, on, label) { var g = f.querySelector('.go'); g.disabled = on; g.textContent = label; };
    f1.onsubmit = function (e) {
      e.preventDefault();
      var er = f1.querySelector('.er'), v = f1.login.value.trim().toLowerCase().replace(/@caurfs\.kr$/, ''), ph = f1.phone.value.trim();
      if (!/^[a-z][a-z0-9._-]{3,21}$/.test(v)) { er.textContent = RM.id; return; }
      if (!/^01[016789]\d{7,8}$/.test(ph)) { er.textContent = RM.phone; return; }
      er.textContent = ''; busy(f1, true, '보내는 중');
      call(o.sb, 'member-reset', { step: 'send', id: v, phone: ph }).then(function (r) {
        busy(f1, false, '인증번호 받기');
        if (!r || !r.ok) { er.textContent = RM[r && r.error] || '요청하지 못했어요. 잠시 후 다시 시도해 주세요.'; return; }
        id = v; f1.hidden = true; f2.hidden = false;
        el.querySelector('.lead').textContent = '아이디와 번호가 가입 정보와 맞으면 인증번호 문자가 가요. 10분 안에 입력해 주세요.';
        setTimeout(function () { try { f2.code.focus({ preventScroll: true }); } catch (e) {} }, 50);
      });
    };
    f2.querySelector('.again').onclick = function (e) { e.preventDefault(); f2.hidden = true; f1.hidden = false; f2.querySelector('.er').textContent = ''; };
    f2.onsubmit = function (e) {
      e.preventDefault();
      var er = f2.querySelector('.er');
      if (!/^\d{6}$/.test(f2.code.value)) { er.textContent = '인증번호 6자리를 입력해 주세요.'; return; }
      if (f2.pw.value.length < 8) { er.textContent = RM.password; return; }
      if (f2.pw.value !== f2.pw2.value) { er.textContent = '비밀번호 확인이 맞지 않아요.'; return; }
      er.textContent = ''; busy(f2, true, '바꾸는 중');
      call(o.sb, 'member-reset', { step: 'reset', id: id, code: f2.code.value, password: f2.pw.value }).then(function (r) {
        if (r && r.ok) {
          el.querySelector('.jn-in').innerHTML = '<button class="jn-x" type="button" aria-label="닫기">×</button><h2>바꿨어요</h2>' +
            '<p class="done">이제 <b>' + esc(id) + '</b> 아이디와 새 비밀번호로 로그인하세요.</p><button class="go" type="button" style="width:100%;margin-top:22px">확인</button>';
          el.querySelector('.jn-x').onclick = close; el.querySelector('.go').onclick = close;
          return;
        }
        busy(f2, false, '비밀번호 바꾸기');
        er.textContent = RM[r && r.error] || '바꾸지 못했어요. 잠시 후 다시 시도해 주세요.';
        if (r && r.error === 'expired') f2.code.value = '';
      });
    };
  }

  function isAdmin(sb) {
    return call(sb, 'member-admin', { action: 'list' }).then(function (r) { return r && r.ok ? (r.list || []).length : null; });
  }

  function admin(o) {
    var el = shell('<small class="k">ADMIN</small><h2>회원가입 승인</h2><p class="lead">학회원 승인은 AGORA까지, 일반 승인은 로그인과 POLARIS만 열려요. 거절하면 신청 정보가 바로 지워져요.</p><div class="ls"><p class="empty">불러오는 중…</p></div>');
    var ls = el.querySelector('.ls');
    var load = function () {
      call(o.sb, 'member-admin', { action: 'list' }).then(function (r) {
        if (!r || !r.ok) { ls.innerHTML = '<p class="empty">목록을 불러오지 못했어요.</p>'; return; }
        if (!r.list.length) { ls.innerHTML = '<p class="empty">대기 중인 신청이 없어요.</p>'; if (o.onChange) o.onChange(0); return; }
        if (o.onChange) o.onChange(r.list.length);
        ls.innerHTML = r.list.map(function (a) {
          var b = String(a.birth || ''), when = String(a.applied_at || '').slice(0, 16).replace('T', ' ');
          return '<div class="row" data-uid="' + esc(a.uid) + '"><div><div class="nm">' + esc(a.name) + '<em>' + (a.cohort ? esc(a.cohort) + '기' : '외부') + ' · ' + esc(a.nickname) + '</em></div>' +
            '<div class="meta">아이디 ' + esc(a.id) + ' · ' + esc(b.slice(0, 4) + '.' + b.slice(4, 6) + '.' + b.slice(6, 8)) + '<br>' + esc(a.email) + (a.phone ? ' · ' + esc(a.phone) : ' · 휴대폰 없음') + (a.blog ? '<br>' + esc(a.blog) : '') + '<br>신청 ' + esc(when) + ' (UTC)</div></div>' +
            '<div class="bt"><button class="no" type="button">거절</button><button class="ok gs" type="button">일반 승인</button><button class="ok mb" type="button">학회원 승인</button></div></div>';
        }).join('');
        ls.querySelectorAll('.row').forEach(function (row) {
          var uid = row.getAttribute('data-uid'), bs = row.querySelectorAll('button');
          var act = function (action, role) {
            if (action === 'reject' && !window.confirm('거절하면 이 신청 정보가 바로 지워져요. 거절할까요?')) return;
            bs.forEach(function (x) { x.disabled = true; });
            call(o.sb, 'member-admin', { action: action, uid: uid, role: role }).then(function (r2) {
              if (r2 && r2.ok) { if (action === 'approve' && r2.sms && r2.sms !== 'sent') window.alert(r2.sms === 'no_phone' ? '승인했어요. 휴대폰 번호가 없어서 문자는 못 보냈어요.' : '승인했어요. 다만 안내 문자를 보내지 못했어요.'); load(); } else { bs.forEach(function (x) { x.disabled = false; }); window.alert('처리하지 못했어요. 다시 시도해 주세요.'); }
            });
          };
          // 학회원 승인: AGORA(명부·선배님 연결)까지. 일반 승인: 로그인·POLARIS만
          row.querySelector('.mb').onclick = function () { act('approve', 'member'); };
          row.querySelector('.gs').onclick = function () { if (window.confirm('일반 회원은 AGORA를 볼 수 없어요. 일반으로 승인할까요?')) act('approve', 'guest'); };
          row.querySelector('.no').onclick = function () { act('reject'); };
        });
      });
    };
    load();
  }

  window.RFSJoin = { open: open, reset: reset, admin: admin, isAdmin: isAdmin, close: close };
})();
