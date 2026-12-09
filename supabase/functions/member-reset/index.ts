// 비밀번호 찾기: 로그인 화면의 '비밀번호 찾기'가 부른다. 로그인 없이 누구나 부를 수 있다.
// 로그인 이메일(아이디@caurfs.kr)은 실제 메일함이 없어서, 가입 때 적은 휴대폰으로 인증번호 문자(솔라피)를 보낸다.
//  1) { step: 'send', id, phone }  → 아이디와 휴대폰이 가입 정보와 맞으면 6자리 인증번호 문자. 맞든 안 맞든 같은 답 { ok: true }
//     (어떤 아이디가 있는지, 번호가 맞는지 밖에서 알 수 없게)
//  2) { step: 'reset', id, code, password } → 인증번호가 맞으면 비밀번호를 바꾼다. { ok: true } 또는 { error: 'code' | 'expired' | 'password' }
// - 인증번호는 10분만 유효, 5번 틀리면 버린다. 평문은 어디에도 남기지 않고 HMAC만 app_metadata.pw_reset에 둔다
// - 한 계정에 문자는 60초에 1번, 하루 5번까지. IP당 10분에 send 5번·reset 20번까지 (함수 메모리 기준이라 대략적)
// - 승인 대기(정지) 계정, 휴대폰이 없는 계정, 공용·운영 계정(member·amt 등)은 이 방법으로 못 바꾼다 → 관리자에게 문의
//
// 필요한 Secrets: 솔라피 키 3개 (member-signup·agora-sms와 같은 것). SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 자동.
// 배포: Edge Functions → Deploy a new function → 이름 member-reset → 이 파일 내용 붙여넣기 (supabase/MEMBER_SIGNUP.md)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const SHARED = ['admin', 'root', 'amt', 'member', 'members', 'contact', 'recruiting', 'rfs', 'caurfs', 'agora', 'test', 'support', 'help', 'info', 'noreply', 'no-reply', 'postmaster', 'webmaster'];
const TTL = 10 * 60e3, MAX_TRIES = 5, GAP = 60e3, PER_DAY = 5;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');

async function hmacHex(secret: string, text: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// 길이와 상관없이 끝까지 비교 (시간으로 몇 글자 맞았는지 알 수 없게)
function same(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
const codeHash = (uid: string, code: string) => hmacHex(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, `pw-reset:${uid}:${code}`);

async function sms(to: string, text: string) {
  const env = (...names: string[]) => names.map((n) => Deno.env.get(n)).find((v) => !!v) || '';
  const apiKey = env('SOLAPI_API_KEY', 'SOLAPI_KEY', 'SOLAPI_APIKEY');
  const secret = env('SOLAPI_API_SECRET', 'SOLAPI_SECRET', 'SOLAPI_SECRET_KEY', 'SOLAPI_API_SECRET_KEY');
  const from = digits(env('SOLAPI_SENDER', 'SOLAPI_FROM', 'SOLAPI_SENDER_NUMBER', 'SOLAPI_SENDER_PHONE', 'SMS_SENDER', 'SENDER_PHONE', 'SMS_FROM'));
  if (!apiKey || !secret || !from) throw new Error('solapi_not_configured');
  const date = new Date().toISOString(), salt = crypto.randomUUID().replace(/-/g, '');
  const auth = `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${await hmacHex(secret, date + salt)}`;
  const r = await fetch('https://api.solapi.com/messages/v4/send', {
    method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { to, from, text } }),
  });
  if (!r.ok) throw new Error('solapi_' + r.status);
}

const hits = new Map<string, { n: number; t: number }>();
function limited(key: string, max: number) {
  const now = Date.now(), h = hits.get(key);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > TTL) hits.delete(k);
  if (!h || now - h.t > TTL) { hits.set(key, { n: 1, t: now }); return false; }
  return ++h.n > max;
}

// deno-lint-ignore no-explicit-any
async function findUser(admin: any, email: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    // deno-lint-ignore no-explicit-any
    const u = data.users.find((x: any) => String(x.email || '').toLowerCase() === email);
    if (u || data.users.length < 200) return u || null;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method' });
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json(400, { error: 'body' }); }
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const step = String(b.step || '');
  const id = String(b.id ?? '').trim().toLowerCase().replace(/@caurfs\.kr$/, '');
  if (!/^[a-z][a-z0-9._-]{3,21}$/.test(id)) return json(400, { error: 'id' });
  if (limited(`${step}:${ip}`, step === 'send' ? 5 : 20)) return json(429, { error: 'rate' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const now = Date.now();

  if (step === 'send') {
    const phone = digits(b.phone).slice(0, 11);
    if (!/^01[016789]\d{7,8}$/.test(phone)) return json(400, { error: 'phone' });
    const u = SHARED.includes(id) ? null : await findUser(admin, `${id}@caurfs.kr`);
    const banned = u && u.banned_until && Date.parse(u.banned_until) > now;
    // 아이디·번호가 다르거나 보낼 수 없는 계정이어도 같은 답을 준다
    if (!u || banned || u.app_metadata?.status === 'pending' || digits(u.user_metadata?.phone) !== phone) return json(200, { ok: true });
    const pr = u.app_metadata?.pw_reset || {};
    const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
    const sentToday = pr.day === day ? Number(pr.sent || 0) : 0;
    if (pr.at && now - Number(pr.at) < GAP) return json(429, { error: 'wait' });
    if (sentToday >= PER_DAY) return json(429, { error: 'daily' });
    const n = new Uint32Array(1); crypto.getRandomValues(n);
    const code = String(n[0] % 1e6).padStart(6, '0');
    const { error } = await admin.auth.admin.updateUserById(u.id, {
      app_metadata: { ...u.app_metadata, pw_reset: { h: await codeHash(u.id, code), exp: now + TTL, tries: 0, at: now, day, sent: sentToday + 1 } },
    });
    if (error) return json(500, { error: 'save' });
    try { await sms(phone, `[R.F.S.] 비밀번호 재설정 인증번호 ${code} (10분 안에 입력). 요청하지 않았다면 무시하세요.`); }
    catch { return json(502, { error: 'sms' }); }
    return json(200, { ok: true });
  }

  if (step === 'reset') {
    const code = digits(b.code), pw = String(b.password ?? '');
    if (pw.length < 8 || pw.length > 72) return json(400, { error: 'password' });
    if (code.length !== 6) return json(400, { error: 'code' });
    const u = SHARED.includes(id) ? null : await findUser(admin, `${id}@caurfs.kr`);
    const pr = u?.app_metadata?.pw_reset;
    if (!u || !pr || !pr.h) return json(400, { error: 'code' });
    if (now > Number(pr.exp) || Number(pr.tries) >= MAX_TRIES) return json(400, { error: 'expired' });
    if (!same(pr.h, await codeHash(u.id, code))) {
      await admin.auth.admin.updateUserById(u.id, { app_metadata: { ...u.app_metadata, pw_reset: { ...pr, tries: Number(pr.tries || 0) + 1 } } });
      return json(400, { error: Number(pr.tries || 0) + 1 >= MAX_TRIES ? 'expired' : 'code' });
    }
    // 맞으면 비밀번호를 바꾸고 인증번호는 바로 버린다 (같은 번호로 두 번 못 쓰게). 하루 횟수 기록은 남긴다
    const { error } = await admin.auth.admin.updateUserById(u.id, {
      password: pw, app_metadata: { ...u.app_metadata, pw_reset: { at: pr.at, day: pr.day, sent: pr.sent } },
    });
    if (error) return json(/password/i.test(error.message) ? 400 : 500, { error: /password/i.test(error.message) ? 'password' : 'save' });
    return json(200, { ok: true });
  }

  return json(400, { error: 'step' });
});
