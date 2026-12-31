import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loginUser, logoutUser, getCurrentUser} from '../src/authApi.ts';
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
 assert.match(main,/getCurrentUser\(\)\.then/);assert.match(main,/accountEmail=\{user\.email\}/);
 assert.match(editor,/:account:' \+ encodeURIComponent\(accountEmail\)/);
 assert.match(editor,/paper\.innerHTML = '<article data-id="story" class="story templateStory">' \+ flowHTML\(\)/);
 assert.doesNotMatch(editor,/class="momentMarkdown"/);
});
