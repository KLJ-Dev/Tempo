import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';

test('동일 출처 인증 프록시는 지정된 API 서버만 호출하고 쿠키와 리다이렉트를 유지한다', async function () {
  const original = globalThis.fetch;
  globalThis.fetch = async function (url, options) {
    assert.equal(url, 'https://backend.example.test/oauth2/authorization/google');
    assert.equal(options.headers.get('cookie'), 'JSESSIONID=test');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.get('x-forwarded-host'), null);
    return new Response(null, {status:302, headers:{Location:'https://accounts.google.com/o/oauth2/v2/auth', 'Set-Cookie':'JSESSIONID=new; Path=/; HttpOnly'}});
  };
  try {
    const req = new Request('https://tempo.example.test/oauth2/authorization/google',{headers:{Cookie:'JSESSIONID=test','X-Forwarded-Host':'evil.example.test'}});
    const result = await worker.fetch(req,{TEMPO_API_ORIGIN:'https://backend.example.test'});
    assert.equal(result.status,302);
    assert.equal(result.headers.get('location'),'https://accounts.google.com/o/oauth2/v2/auth');
    assert.match(result.headers.get('set-cookie'),/JSESSIONID=new/);
    assert.equal(result.headers.get('cache-control'),'no-store');
  } finally { globalThis.fetch = original; }
});

test('API 설정 없는 경우 인증 우회 없이 503을 반환한다',async function () {
  const result = await worker.fetch(new Request('https://tempo.example.test/api/auth/me'),{});
  assert.equal(result.status,503);
});
