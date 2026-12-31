import test from 'node:test';
import assert from 'node:assert/strict';
import { combineSelection, selectionBounds, rectangleSelection, planGroupMove, templateSelectionIntent } from '../src/hybrid/templateSelection.js';
import { canPlace } from '../src/hybrid/templateCanvas.js';
const c=(id,x,y,w=4,h=20)=>({id,kind:'databox',placement:{x,y,w,h}});

test('선택 교체/추가/Ctrl 토글은 기존 Set을 변경하지 않는다',()=>{
  const prior=new Set(['a','b']);
  assert.deepEqual([...combineSelection(prior,['b','c'],'toggle')],['a','c']);
  assert.deepEqual([...combineSelection(prior,['c'],'add')],['a','b','c']);
  assert.deepEqual([...combineSelection(prior,['c'])],['c']);
  assert.deepEqual([...prior],['a','b']);
});
test('마우스 영역과 실제로 겹치는 템플릿만 선택한다',()=>{
  const rects=[{id:'a',rect:{left:0,top:0,right:50,bottom:50}},{id:'b',rect:{left:60,top:0,right:100,bottom:50}}];
  assert.deepEqual(rectangleSelection(rects,{left:40,top:20,width:30,height:30}),['a','b']);
  assert.deepEqual(rectangleSelection(rects,{left:50,top:20,width:10,height:30}),[]);
});
test('그룹 이동 중 상대 위치/크기 보존, 실제 충돌 이웃만 하향 밀기',()=>{
  const cards=[c('a',0,0),c('b',8,0),c('hit',3,23),c('free',17,0)];
  const before=structuredClone(cards),ids=new Set(['a','b']),plan=planGroupMove(cards,ids,3,23);
  assert.ok(plan);assert.deepEqual(plan.positions.get('a'),{x:3,y:23,w:4,h:20});
  assert.deepEqual(plan.positions.get('b'),{x:11,y:23,w:4,h:20});
  assert.equal(plan.positions.get('hit').y,43);
  assert.deepEqual(plan.positions.get('free'),cards[3].placement);
  assert.deepEqual(cards,before);
  const moved=cards.map(c=>({...c,placement:plan.positions.get(c.id)}));
  assert.ok(moved.every(x=>canPlace(moved,x,x.placement)));
  assert.deepEqual(selectionBounds(moved,ids),{x:3,y:23,w:12,h:20});
});
test('그룹 사이 빈 공간의 비선택 카드는 밀지 않는다',()=>{
  const cards=[c('a',0,0),c('b',12,0),c('free',6,30)];
  const plan=planGroupMove(cards,new Set(['a','b']),0,30);
  assert.deepEqual(plan.positions.get('free'),cards[2].placement);
});
test('그룹 전체가 경계를 벗어나면 배치 무효',()=>{
  const cards=[c('a',0,0),c('b',16,0)],ids=new Set(['a','b']);
  assert.equal(planGroupMove(cards,ids,-1,0),null);
  assert.equal(planGroupMove(cards,ids,5,0),null);
  assert.equal(planGroupMove(cards,ids,0,-1),null);
});


test('일반 콘텐츠 클릭/터치는 활성화만 하고 삭제 선택을 만들지 않는다',()=>{
  for(const pointerType of ['mouse','touch','pen']){
    assert.equal(templateSelectionIntent({onTemplate:true,pointerType}),'clear');
    assert.equal(templateSelectionIntent({onTemplate:true,interactive:true,pointerType}),'clear');
    assert.equal(templateSelectionIntent({onTemplate:true,handle:true,pointerType}),'drag');
  }
});
test('Ctrl/Shift 명시적 선택과 마우스 범위 선택은 유지하고 터치 빈 영역은 스크롤한다',()=>{
  assert.equal(templateSelectionIntent({onTemplate:true,mode:'toggle'}),'select');
  assert.equal(templateSelectionIntent({onTemplate:true,mode:'add',handle:true,interactive:true}),'select');
  assert.equal(templateSelectionIntent({onTemplate:true,mode:'toggle',interactive:true}),'clear');
  assert.equal(templateSelectionIntent({onTemplate:false,pointerType:'mouse'}),'marquee');
  assert.equal(templateSelectionIntent({onTemplate:false,pointerType:'touch'}),'clear');
  assert.equal(templateSelectionIntent({onTemplate:false,pointerType:'pen'}),'clear');
});

test('캔버스 도구 CSS는 클릭 활성 상태 및 비활성 핸들 차단을 유지한다',async()=>{
  const {readFile}=await import('node:fs/promises');
  const css=await readFile(new URL('../src/hybrid/flow.css',import.meta.url),'utf8');
  assert.match(css,/\.canvasItem \.widget \.wActions\s*\{[^}]*opacity:0;[^}]*pointer-events:none/);
  assert.match(css,/\.canvasItem\.activeTemplate \.widget \.wActions\s*\{[^}]*opacity:1;[^}]*pointer-events:auto/);
  assert.match(css,/\.canvasItem \.edge\s*\{[^}]*pointer-events:none/);
  assert.match(css,/\.canvasItem\.activeTemplate \.edge\s*\{[^}]*pointer-events:auto/);
  assert.doesNotMatch(css,/\.canvas(?:Item|Text)(?::hover|:focus-within)[^{]*\.wActions\s*\{[^}]*opacity:1/);
  assert.doesNotMatch(css,/@media\s*\([^)]*(?:coarse|none)[^)]*\)\s*\{\s*\.editing #paper \.canvas(?:Item|Text)[^{]*\.wActions\s*\{[^}]*opacity:1/);
});

test('정밀 포인터 호버는 연필만 클릭 가능하게 하며 나머지 도구를 숨긴다',async()=>{
  const {readFile}=await import('node:fs/promises');
  const css=await readFile(new URL('../src/hybrid/flow.css',import.meta.url),'utf8');
  assert.match(css,/@media \(hover:hover\) and \(pointer:fine\) \{\s*\.editing #paper \.canvasItem:not\(\.activeTemplate\):hover \.widget \.wActions \{ opacity:1; pointer-events:none; \}/);
  assert.match(css,/\.canvasItem:not\(\.activeTemplate\):hover \.widget \.wActions > \[data-act="edit"\] \{ pointer-events:auto; \}/);
  assert.match(css,/\.canvasItem:not\(\.activeTemplate\):hover \.widget \.wActions > :not\(\[data-act="edit"\]\) \{ display:none; \}/);
  assert.doesNotMatch(css,/\.canvasItem[^\n]*:hover[^\n]*\.edge\s*\{[^}]*pointer-events:auto/);
});
