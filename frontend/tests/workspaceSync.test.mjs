import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blankMoment,encodeMoment,decodeMoment,mapExplorer,loadWorkspace} from '../src/hybrid/workspaceApi.js';

test('서버 목록이 비면 샘플을 생성하지 않는다',function(){
  assert.deepEqual(mapExplorer([],[],{defaultZoom:100}),{chapters:[],folders:[]});
});
test('Calendar/DataBox 좌표 및 자료를 분리 저장하고 복원한다',function(){
  const doc=blankMoment('공부',{defaultZoom:110});
  doc.cards=[
    {id:'calendar-1',kind:'calendar',placement:{x:0,y:0,w:12,h:80},ym:[2027,0],events:{'2027-0-2':'필기'},title:'시험'},
    {id:'databox-1',kind:'databox',placement:{x:12,y:0,w:12,h:80},columns:['과목'],rows:[[false,'SQL']],rowDates:['2027-01-02'],title:'진도'}
  ];
  const payload=encodeMoment(doc,3);
  assert.equal(payload.revision,3);
  assert.equal(payload.templates[0].entries[0].date,'2027-01-02');
  assert.equal(JSON.parse(payload.templates[0].settings).events,undefined);
  assert.equal(JSON.parse(payload.templates[1].settings).rows,undefined);
  const restored=decodeMoment(payload,'공부',{defaultZoom:100});
  assert.deepEqual(restored.cards[0].events,doc.cards[0].events);
  assert.deepEqual(restored.cards[1].rows,doc.cards[1].rows);
  assert.deepEqual(restored.cards.map(function(c){return c.placement;}),doc.cards.map(function(c){return c.placement;}));
  assert.equal(restored.cards[1].rowIds[0],doc.cards[1].rowIds[0]);
  assert.equal(restored.zoom,110);
});
test('서버 설정, 목록, Moment 내용 조회 실패를 빈 화면으로 숨기지 않는다',async function(){
  const original=globalThis.fetch;
  globalThis.fetch=async function(path){
    if(path.endsWith('/settings'))return Response.json({defaultZoom:100});
    if(path.endsWith('/preferences'))return Response.json({preferences:'{}'});
    return new Response(null,{status:503});
  };
  try{await assert.rejects(loadWorkspace(),/서버 연결/);}finally{globalThis.fetch=original;}
});
test('서버 모드에서 로컬 샘플 또는 다른 계정의 localStorage를 로드하지 않는다',function(){
  const src=readFileSync(new URL('../src/hybrid/editor.js',import.meta.url),'utf8');
  assert.match(src,/serverMode \? copy\(workspaceData.chapters\) : coreMoments\(\)/);
  assert.match(src,/else try \{\s*const \{local,replaced\}=loadExampleWorkspace/);
  assert.match(src,/if\(serverMode\)\{\s*try\{queueServerSave/);
});
