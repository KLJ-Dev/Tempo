import test from 'node:test';
import assert from 'node:assert/strict';
import { momentMarkdown, momentViewButtons, templateHandles, templateSourceVisible } from '../src/hybrid/momentView.js';

test('Moment 보기 아이콘은 두 개, 선택 상태 및 툴팁을 제공한다',()=>{
  const html=momentViewButtons(true);
  assert.match(html,/data-act="gui"[^>]*aria-pressed="false"/);
  assert.match(html,/data-act="raw"[^>]*aria-pressed="true"/);
  assert.equal((html.match(/<button/g)||[]).length,2);
  assert.match(momentViewButtons(false),/data-act="gui"[^>]*aria-pressed="true"/);
});
test('테두리 네 개는 이동, 모서리 네 개는 리사이즈, 잠금 시 이동만 허용한다',()=>{
  const html=templateHandles({id:'a'},'A');
  assert.equal((html.match(/data-grab=/g)||[]).length,4);
  assert.equal((html.match(/data-canvas-resize=/g)||[]).length,4);
  const locked=templateHandles({id:'a',sizeLocked:true},'A');
  assert.equal((locked.match(/data-grab=/g)||[]).length,8);
  assert.doesNotMatch(locked,/data-canvas-resize/);
});
test('Markdown 보기에서 배치 순서와 날짜별 데이터, 표 값 및 데이터 원본을 보존한다',()=>{
  const doc={chapterName:'시험',cards:[
    {kind:'textbox',text:'old',dateView:{mode:'day'},dailyNotes:{'2026-12-31':'오늘 메모'},placement:{x:0,y:3}},
    {kind:'databox',title:'표',columns:['이름'],rows:[[true,'A|B'],[false,'다른 날짜']],rowDates:['2026-12-31','2026-12-30'],dateView:{mode:'day'},placement:{x:0,y:5}},
    {kind:'markdown',text:'**먼저**',placement:{x:0,y:0}},
    {kind:'calendar',title:'일정',events:{'2026-11-31':'회의'},placement:{x:0,y:8}}
  ]};
  const before=JSON.stringify(doc), md=momentMarkdown(doc,()=> '2026-12-31');
  assert(md.indexOf('**먼저**')<md.indexOf('오늘 메모'));
  assert(md.includes('A\\|B'));
  assert(md.includes('2026-12-31'));
  assert(md.includes('회의'));
  assert(!md.includes('다른 날짜'));
  assert.equal(JSON.stringify(doc),before);
});

test('같은 캔버스에서 텍스트만 원문 표시, 일별 노트와 비텍스트는 기존 렌더러 유지',()=>{
  const text={id:'t',kind:'markdown',textFormat:'text',text:'# 문자'}, md={id:'m',kind:'textbox',textFormat:'markdown',text:'**본문**'};
  const before=JSON.stringify([text,md]);
  assert(!templateSourceVisible(text,false,new Set(['t'])));
  assert(templateSourceVisible(text,true));
  assert(templateSourceVisible(md,true));
  assert(templateSourceVisible(md,false,new Set(['m'])));
  for(const kind of ['calendar','databox','image','checklist','ai'])assert(!templateSourceVisible({kind},true));
  assert(!templateSourceVisible({...md,dateView:{mode:'day'}},true));
  assert.equal(JSON.stringify([text,md]),before);
});
