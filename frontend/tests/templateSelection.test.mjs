import test from 'node:test';
import assert from 'node:assert/strict';
import { combineSelection, selectionBounds, rectangleSelection, planGroupMove } from '../src/hybrid/templateSelection.js';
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
