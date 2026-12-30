// Node 24: node --experimental-transform-types --test tests/serverChildCrud.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../src/chapterApi.ts';

const chapterId = 'chapter-1';
const folder = {id:'folder-1', chapterId, parentFolderId:null, name:'Folder', sortOrder:0, createdAt:'2026-12-30', updatedAt:'2026-12-30'};
const moment = {id:'moment-1', chapterId, folderId:'folder-1', title:'Moment', sortOrder:0, createdAt:'2026-12-30', updatedAt:'2026-12-30'};
const json = (value, status = 200) => new Response(JSON.stringify(value), {status, headers:{'content-type':'application/json'}});
function mockFetch(t, responses) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    calls.push({path, init});
    if (path === '/api/auth/csrf') return json({token:'csrf', headerName:'X-CSRF-TOKEN'});
    const response = responses.shift();
    assert.ok(response, 'unexpected request: ' + path);
    return response;
  });
  return calls;
}

test('Folder CRUD 경로, DTO, 세션 및 CSRF', async t => {
  const calls = mockFetch(t, [json([folder]), json(folder), json(folder,201), json({...folder, name:'New'}), new Response(null,{status:204})]);
  assert.deepEqual(await api.listFolders(chapterId), [folder]);
  assert.deepEqual(await api.getFolder(chapterId, folder.id), folder);
  await api.createFolder(chapterId, 'Folder', null);
  assert.equal((await api.updateFolder(chapterId, folder.id, {name:'New', moveToRoot:true})).name, 'New');
  await api.deleteFolder(chapterId, folder.id);
  const writes = calls.filter(c => c.init.method && c.init.method !== 'GET');
  assert.deepEqual(writes.map(c => c.init.method), ['POST','PATCH','DELETE']);
  assert.deepEqual(writes.map(c => c.path), ['/api/chapters/chapter-1/folders','/api/chapters/chapter-1/folders/folder-1','/api/chapters/chapter-1/folders/folder-1']);
  assert.equal(calls.filter(c => c.path === '/api/auth/csrf').length,3);
  assert.ok(writes.every(c => c.init.headers['X-CSRF-TOKEN'] === 'csrf' && c.init.credentials === 'same-origin'));
  assert.deepEqual(JSON.parse(writes[0].init.body), {name:'Folder', parentFolderId:null});
});

test('Moment CRUD 경로, DTO, 이동 및 CSRF', async t => {
  const calls = mockFetch(t, [json([moment]), json(moment), json(moment,201), json({...moment, folderId:null}), new Response(null,{status:204})]);
  assert.deepEqual(await api.listMoments(chapterId), [moment]);
  assert.deepEqual(await api.getMoment(chapterId, moment.id), moment);
  await api.createMoment(chapterId, 'Moment', folder.id);
  assert.equal((await api.updateMoment(chapterId, moment.id, {moveToRoot:true})).folderId,null);
  await api.deleteMoment(chapterId, moment.id);
  const writes = calls.filter(c => c.init.method && c.init.method !== 'GET');
  assert.deepEqual(writes.map(c => c.path), ['/api/chapters/chapter-1/moments','/api/chapters/chapter-1/moments/moment-1','/api/chapters/chapter-1/moments/moment-1']);
  assert.deepEqual(JSON.parse(writes[0].init.body), {title:'Moment', folderId:'folder-1'});
  assert.deepEqual(JSON.parse(writes[1].init.body), {moveToRoot:true});
  assert.ok(writes.every(c => c.init.headers['X-CSRF-TOKEN'] === 'csrf'));
});

test('404/409는 실패로 전달하고 타 Chapter 응답은 거부', async t => {
  mockFetch(t, [new Response(null,{status:404}),new Response(null,{status:409}),json({...moment,chapterId:'other'})]);
  await assert.rejects(api.getFolder(chapterId, folder.id), e => e.status === 404);
  await assert.rejects(api.deleteFolder(chapterId, folder.id), e => e.status === 409);
  await assert.rejects(api.getMoment(chapterId, moment.id), /소속 응답 형식 오류/);
});
