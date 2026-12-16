import test from 'node:test';
import assert from 'node:assert/strict';
import { snapPlacement, sameNeighborPlan, alignmentSegments } from '../src/hybrid/alignmentGuides.js';
import { planResize, planInsertion } from '../src/hybrid/templateCanvas.js';

const card=(id,x,y,w,h)=>({id,kind:'databox',placement:{x,y,w,h}});
const base={left:20,top:80,width:1200};
const source=card('moving',4,55,6,24);
const target=card('target',2,10,10,25);

test('가까운 좌표만 정렬하고 원본/수정 전 배치를 변경하지 않는다',()=>{
  const proposed={x:4,y:12,w:6,h:24};
  const before=structuredClone([source,target]);
  // Both centers are on logical x=7; y=12 is one 4px row from matching the bottom edge.
  const p=snapPlacement([source,target],source,proposed,undefined,50,4);
  assert.deepEqual(p,{...proposed,y:11});
  assert.deepEqual([source,target],before);
  assert.deepEqual(snapPlacement([source,target],source,{...proposed,y:15},undefined,50,4),{...proposed,y:15});
});

test('리사이즈 시 동일 높이 스냅은 움직이지 않는 반대편을 유지한다',()=>{
  const moving=card('moving',14,60,5,23);
  const p=snapPlacement([moving,target],moving,moving.placement,'s',50,4);
  assert.equal(p.h,25);
  assert.equal(p.y,moving.placement.y);
  const q=snapPlacement([moving,target],moving,moving.placement,'n',50,4);
  assert.equal(q.h,25);
  assert.equal(q.y+q.h,moving.placement.y+moving.placement.h);
});

test('스냅으로 추가 삽입 또는 이웃 템플릿 이동이 일어나면 원래 배치 우선',()=>{
  const a=card('a',0,0,6,24),b=card('b',6,0,6,24);
  const original=planResize([a,b],a,{...a.placement,w:6});
  const snapped=planResize([a,b],a,{...a.placement,w:7});
  assert.equal(sameNeighborPlan([a,b],a,original,snapped),false);
  const moved=planInsertion([a,b],a,{x:0,y:25,w:6,h:24},{x:1,y:27});
  assert.ok(moved);
  assert.equal(sameNeighborPlan([a,b],a,moved,moved),true);
});

test('최종 후보의 현재 경계 및 중심만 표시하고 동일 간격 안내는 표시하지 않는다',()=>{
  const a=card('a',2,0,8,25),b=card('b',2,40,8,25);
  const plan={p:b.placement,positions:new Map([[a.id,a.placement],[b.id,b.placement]])};
  const guides=alignmentSegments([a,b],b,plan,base,1);
  assert.ok(guides.some(g=>g.kind==='edge'&&g.x1===g.x2));
  assert.ok(guides.some(g=>g.kind==='center'));
  assert.ok(guides.every(g=>['edge','center'].includes(g.kind)));
  // A neighbor pushed away no longer contributes its old center/edge.
  const moved={...plan,positions:new Map([[a.id,{...a.placement,x:12}],[b.id,b.placement]])};
  assert.equal(alignmentSegments([a,b],b,moved,base,1).length,0);
});

test('같은 크기 안내는 해당 방향 리사이즈에만 표시하고 원본은 비교하지 않는다',()=>{
  const a=card('a',0,5,6,30),b=card('b',10,45,6,30);
  const plan={p:b.placement,positions:new Map([[b.id,b.placement]])};
  const width=alignmentSegments([a,b],b,plan,base,1,'e');
  assert.equal(width.filter(g=>g.kind==='size').length,6);
  const height=alignmentSegments([a,b],b,plan,base,1,'s');
  assert.equal(height.filter(g=>g.kind==='size').length,6);
  assert.equal(alignmentSegments([b],b,plan,base,1,'se').length,0);
});
