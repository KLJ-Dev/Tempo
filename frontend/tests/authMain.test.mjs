import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loginUser, logoutUser, getCurrentUser, LoginRejectedError} from '../src/authApi.ts';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
test('로그인 성공은 세션 재조회 성공이 필수이고 로그아웃 이후 401을 확인한다',async()=>{
  const original=globalThis.fetch;let session=false;let paths=[];
  globalThis.fetch=async (url,options)=>{paths.push(url);assert.equal(options.credentials,'same-origin');
    if(url.endsWith('/csrf'))return json({token:'abc',headerName:'X-CSRF-TOKEN'});
    if(url.endsWith('/login')){session=true;return new Response(null,{status:204});}
    if(url.endsWith('/logout')){session=false;return new Response(null,{status:204});}
    return session?json({email:'test@example.com'}):new Response(null,{status:401});};
  try{assert.equal(await getCurrentUser(),null);assert.deepEqual(await loginUser('test@example.com','test1234'),{email:'test@example.com'});await logoutUser();assert.equal(await getCurrentUser(),null);assert.deepEqual(paths,['/api/auth/me','/api/auth/csrf','/api/auth/login','/api/auth/me','/api/auth/csrf','/api/auth/logout','/api/auth/me','/api/auth/me']);}finally{globalThis.fetch=original;}
});
test('로그인 204만 반환하고 세션을 확인하지 못하면 실패한다',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async url=>url.endsWith('/csrf')?json({token:'abc',headerName:'X-CSRF-TOKEN'}):url.endsWith('/login')?new Response(null,{status:204}):new Response(null,{status:401});
 try{await assert.rejects(loginUser('test@example.com','test1234'),/세션/);}finally{globalThis.fetch=original;}
});
test('인증 경로에서만 계정별 로컬 작업공간을 마운트하며 로그인 완료 중간 화면은 제거한다',()=>{
 const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8'), auth=readFileSync(new URL('../src/AuthScreen.tsx',import.meta.url),'utf8'), editor=readFileSync(new URL('../src/hybrid/editor.js',import.meta.url),'utf8');
 assert.match(auth,/await loginUser\(email, password\);\s*location\.replace\('\?workspace=main'\)/);
 assert.doesNotMatch(auth,/<h1>로그인 완료<\/h1>/);
 assert.match(main,/user = await getCurrentUser\(\)/); assert.match(main,/if \(!user\)/); assert.ok(main.indexOf('if (!user)') < main.indexOf("import('./hybrid/HybridWorkspace')")); assert.match(main,/accountEmail=\{user\.accountKey \|\| user\.email\}/); assert.doesNotMatch(auth,/인증 없이 로컬 미리보기/);
 assert.match(editor,/:account:' \+ encodeURIComponent\(accountEmail\)/);
 assert.match(editor,/paper\.innerHTML = '<article data-id="story" class="story templateStory">' \+ flowHTML\(\)/);
 assert.doesNotMatch(editor,/class="momentMarkdown"/);
});

test('소셜 계정은 이메일 대신 고유한 UUID 작업공간을 사용한다',async function(){
 const original=globalThis.fetch;
 globalThis.fetch=async function(){return json({id:'abc-123',email:null,displayName:'소셜 사용자'});};
 try { assert.deepEqual(await getCurrentUser(),{email:'소셜 사용자',accountKey:'social:abc-123'}); } finally { globalThis.fetch=original; }
});

test('로그인 POST 401만 입력 정보 오류로 구분하고 다른 서버 오류는 구분한다', async function () {
  const original = globalThis.fetch;
  let status = 401;
  let csrfStatus = 200;
  globalThis.fetch = async function (url) {
    if (url.endsWith('/csrf')) {
      return json({token:'abc',headerName:'X-CSRF-TOKEN'}, csrfStatus);
    }
    return new Response(null, {status});
  };
  try {
    await assert.rejects(loginUser('test@example.com','wrong'), LoginRejectedError);
    for (const serverStatus of [403, 503]) {
      status = serverStatus;
      await assert.rejects(loginUser('test@example.com','wrong'), function (error) {
        assert.equal(error instanceof LoginRejectedError, false);
        return true;
      });
    }
    csrfStatus = 401;
    await assert.rejects(loginUser('test@example.com','wrong'), function (error) {
      assert.equal(error instanceof LoginRejectedError, false);
      return true;
    });
  } finally {
    globalThis.fetch = original;
  }
});

test('로그인 실패 알림은 제출 버튼 다음에 있으며 두 입력창 강조와 재입력 초기화를 연결한다', function () {
  const auth = readFileSync(new URL('../src/AuthScreen.tsx',import.meta.url),'utf8');
  const css = readFileSync(new URL('../src/platform.css',import.meta.url),'utf8');
  assert.match(auth, /tp-auth-submit[^\n]*<\/button>\s*\{loginFailure && <p id="tp-login-failure"[^>]*role="alert"/);
  assert.match(auth, /error instanceof LoginRejectedError\) \{\s*setCredentialsRejected\(true\)/);
  assert.equal(auth.match(/aria-invalid=\{credentialsRejected\}/g)?.length, 2);
  assert.match(auth, /function changeEmail\(e\) \{ setEmail\(e.target.value\); clearLoginFailure\(\); \}/);
  assert.match(auth, /function changePassword\(e\) \{ setPassword\(e.target.value\); clearLoginFailure\(\); \}/);
  assert.match(auth, /function clearLoginFailure\(\) \{\s*setLoginFailure\(''\);\s*setCredentialsRejected\(false\)/);
  assert.match(css, /\.tp-auth-form input\[aria-invalid="true"\]\{border-color:var\(--tempo-danger\)/);
});
