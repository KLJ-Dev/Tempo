import { migrateBlocks, blockRows, weights } from './blockLayout.js';
export const CANVAS_VERSION=1;
export const COLS=24;
export const STEP=4;
export const GAP=4;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const int=(v,fallback)=>Number.isFinite(v)?Math.round(v):fallback;
export const plain=c=>c.kind==='markdown'&&!c.background;
export const minW=c=>plain(c)?2:3;
export const minH=c=>plain(c)?7:20;
export function initialHeight(c,w=COLS){
 if(plain(c)){
  const capacity=Math.max(8,Math.floor(w*2.8)-1);
  return Math.max(minH(c),Math.ceil((GAP+6+String(c.text??'').split('\n').reduce((h,l)=>h+(l.startsWith('# ')?52:l.startsWith('## ')?32:l?24:16)*Math.max(1,Math.ceil(l.length/capacity)),0))/STEP));
 }
 const fallback=c.kind==='calendar'?(c.showSelectedMemos?435:290):c.kind==='databox'?Math.min(620,Math.max(170,115+40*(c.rows?.length||1))):c.kind==='button'?100:c.kind==='textbox'?130:240;
 return Math.max(minH(c),Math.ceil(((c.h>0?c.h:fallback)+GAP)/STEP));
}
export function normalizeRect(c,p){
 const w=clamp(int(p.w,COLS),minW(c),COLS);
 return {x:clamp(int(p.x,0),0,COLS-w),y:Math.max(0,int(p.y,0)),w,h:Math.max(minH(c),int(p.h,initialHeight(c,w)))};
}
export function intersects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
export function canPlace(cards,c,p){
 return Number.isInteger(p.x)&&Number.isInteger(p.y)&&Number.isInteger(p.w)&&Number.isInteger(p.h)&&p.x>=0&&p.y>=0&&p.w>=minW(c)&&p.h>=minH(c)&&p.x+p.w<=COLS&&!cards.some(o=>o.id!==c.id&&o.placement&&intersects(o.placement,p));
}
export function bottom(cards){return Math.max(0,...cards.map(c=>c.placement?c.placement.y+c.placement.h:0));}
export function freeBelow(cards,c,p){
 let r=normalizeRect(c,p);
 while(true){
  const hits=cards.filter(o=>o.id!==c.id&&o.placement&&intersects(o.placement,r));
  if(!hits.length)return r;
  r={...r,y:Math.max(...hits.map(o=>o.placement.y+o.placement.h))};
 }
}
export function migrateCanvas(doc){
 if(doc.canvasVersion===CANVAS_VERSION)return doc;
 migrateBlocks(doc);
 let y=0;
 for(const row of blockRows(doc.cards)){
  const ws=weights(row);let x=0;
  row.forEach((c,i)=>{
   const remaining=row.length-i-1;
   const w=i===row.length-1?COLS-x:clamp(Math.round(ws[i]*COLS),minW(c),COLS-x-remaining*3);
   c.placement={x,y,w,h:initialHeight(c,w)};
   delete c.blockRow;delete c.blockWeight;delete c.flowInset;delete c.flowTop;
   x+=w;
  });
  y+=Math.max(...row.map(c=>c.placement.h))+(row.every(plain)?0:2);
 }
 doc.canvasVersion=CANVAS_VERSION;return doc;
}
export function insertTemplate(cards,c,afterId){
 const after=cards.find(o=>o.id===afterId)?.placement;
 const w=after?Math.max(minW(c),after.w):COLS;
 c.placement=freeBelow(cards,c,{x:after?.x??0,y:after?after.y+after.h:bottom(cards),w,h:initialHeight(c,w)});
 cards.push(c);return c;
}
export function moveRect(c,p,dx,dy){return {...p,x:p.x+Math.round(dx),y:p.y+Math.round(dy)};}
export function resizeRect(c,p,dir,dx,dy){
 if(c.sizeLocked===true)return {...p};
 let l=p.x,r=p.x+p.w,t=p.y,b=p.y+p.h;
 dx=Math.round(dx);dy=Math.round(dy);
 if(dir.includes('w'))l=clamp(l+dx,0,r-minW(c));
 if(dir.includes('e'))r=clamp(r+dx,l+minW(c),COLS);
 if(dir.includes('n'))t=clamp(t+dy,0,b-minH(c));
 if(dir.includes('s'))b=Math.max(t+minH(c),b+dy);
 return {x:l,y:t,w:r-l,h:b-t};
}
export function viewportRect(p,base,scale){
 const cell=base.width/COLS;
 return {left:base.left+p.x*cell,top:base.top+p.y*STEP*scale,width:Math.max(1,p.w*cell-GAP*scale),height:Math.max(1,(p.h*STEP-GAP)*scale)};
}

/** Build a complete, immutable drop plan from the original template positions. */
export function planInsertion(cards,source,proposed,pointer){
 const others=cards.filter(c=>c.id!==source.id&&c.placement);
 if(source.sizeLocked===true&&(proposed.w!==source.placement.w||proposed.h!==source.placement.h))return null;
 if(!Number.isFinite(pointer.x)||!Number.isFinite(pointer.y)||pointer.x<0||pointer.x>COLS||pointer.y<0)return null;
 const free=canPlace(cards,source,proposed);
 const unchanged=['x','y','w','h'].every(k=>source.placement[k]===proposed[k]);
 const near=others.map(c=>{
  const r=c.placement,insideY=pointer.y>=r.y&&pointer.y<=r.y+r.h;
  const dx=Math.max(r.x-pointer.x,0,pointer.x-r.x-r.w);
  const dy=Math.max(r.y-pointer.y,0,pointer.y-r.y-r.h);
  const area=Math.max(0,Math.min(proposed.x+proposed.w,r.x+r.w)-Math.max(proposed.x,r.x))*Math.max(0,Math.min(proposed.y+proposed.h,r.y+r.h)-Math.max(proposed.y,r.y));
  const edge=Math.min(2,Math.max(.5,r.w*.22));
  const middle=insideY&&pointer.y>r.y+Math.min(3,r.h*.2)&&pointer.y<r.y+r.h-Math.min(3,r.h*.2);
  const left=middle&&Math.abs(pointer.x-r.x)<=edge;
  const right=middle&&Math.abs(pointer.x-r.x-r.w)<=edge;
  return {c,r,area,dx,dy,side:left?'left':right?'right':null,inside:dx===0&&dy===0};
 }).filter(h=>h.area>0||h.side||h.inside);
 // A genuinely empty location stays free, except for explicit edge insertion.
 const ranked=near.sort((a,b)=>Number(b.inside)-Number(a.inside)||Number(!!b.side)-Number(!!a.side)||(a.dx+a.dy)-(b.dx+b.dy)||b.area-a.area);
 const canSplit=(h)=>source.sizeLocked!==true&&h.c.sizeLocked!==true&&h.r.w>=minW(source)+minW(h.c);
 const hit=unchanged&&free?null:ranked.find(h=>h.side&&canSplit(h))||(!free?ranked[0]:null);
 if(!hit){
  if(!free)return null;
  return {mode:'free',p:{...proposed},positions:new Map([[source.id,{...proposed}]])};
 }
 const target=hit.c,r=hit.r;
 const mode=hit.side&&canSplit(hit)?hit.side:(pointer.y<r.y+r.h/2?'before':'after');
 const positions=new Map();
 let dest;
 if(mode==='left'||mode==='right'){
  const w=clamp(proposed.w,minW(source),Math.max(minW(source),Math.min(r.w-minW(target),Math.ceil(r.w/2))));
  dest={x:mode==='left'?r.x:r.x+r.w-w,y:r.y,w,h:proposed.h};
  const tw=r.w-w,tx=mode==='left'?r.x+w:r.x;
  positions.set(target.id,{...r,x:tx,w:tw});
 }else{
  const w=proposed.w;
  const x=clamp(proposed.x,Math.max(0,r.x-w+1),Math.min(COLS-w,r.x+r.w-1));
  dest={x,y:mode==='before'?r.y:r.y+r.h,w,h:proposed.h};
  if(mode==='after')positions.set(target.id,{...r});
 }
 positions.set(source.id,dest);
 // Stable top-to-bottom packing: only colliding templates move, always down.
 const order=others.filter(c=>!positions.has(c.id)).sort((a,b)=>a.placement.y-b.placement.y||a.placement.x-b.placement.x);
 for(const c of order){
  let q={...c.placement};
  while(true){
   const collisions=[...positions.values()].filter(p=>intersects(p,q));
   if(!collisions.length)break;
   q={...q,y:Math.max(...collisions.map(p=>p.y+p.h))};
  }
  positions.set(c.id,q);
 }
 const planned=cards.map(c=>({...c,placement:positions.get(c.id)||c.placement}));
 if(!planned.every(c=>!c.placement||canPlace(planned,c,c.placement)))return null;
 return {mode,p:dest,positions};
}

/** Resize without changing any neighbor's size. Try the expanding edge first. */
export function planResize(cards,source,proposed){
 if(!canPlace([source],source,proposed))return null;
 const original=source.placement;
 if(source.sizeLocked===true&&(original.w!==proposed.w||original.h!==proposed.h))return null;
 if(canPlace(cards,source,proposed))return {p:{...proposed},positions:new Map([[source.id,{...proposed}]])};
 const directions=[];
 if(proposed.x<original.x)directions.push('w');
 if(proposed.x+proposed.w>original.x+original.w)directions.push('e');
 if(proposed.y<original.y)directions.push('n');
 if(proposed.y+proposed.h>original.y+original.h)directions.push('s');
 if(!directions.length)return null;
 const others=cards.filter(c=>c.id!==source.id&&c.placement);
 function pack(dir){
  const positions=new Map([[source.id,{...proposed}]]);
  const horizontal=dir==='e'||dir==='w',negative=dir==='w'||dir==='n';
  const axis=horizontal?'x':'y',size=horizontal?'w':'h';
  const order=[...others].sort((a,b)=>{
   const ar=a.placement,br=b.placement;
   return (negative?br[axis]+br[size]-ar[axis]-ar[size]:ar[axis]-br[axis])||ar.y-br.y||ar.x-br.x||a.id.localeCompare(b.id);
  });
  let count=0,cost=0;
  for(const c of order){
   let q={...c.placement};
   while(true){
    const hits=[...positions.values()].filter(r=>intersects(r,q));
    if(!hits.length)break;
    q[axis]=negative?Math.min(...hits.map(r=>r[axis]))-q[size]:Math.max(...hits.map(r=>r[axis]+r[size]));
    if(q.x<0||q.x+q.w>COLS||q.y<0)return null;
   }
   if(q[axis]!==c.placement[axis]){count++;cost+=Math.abs(q[axis]-c.placement[axis])*(horizontal?8:1);}
   positions.set(c.id,q);
  }
  const planned=cards.map(c=>({...c,placement:positions.get(c.id)||c.placement}));
  if(!planned.every(c=>!c.placement||canPlace(planned,c,c.placement)))return null;
  return {p:{...proposed},positions,count,cost,dir};
 }
 // Corner handles can expand both axes. Prefer fewer displaced neighbors,
 // then the smaller approximate pixel displacement; keep the source fixed.
 const plans=directions.map(pack).filter(Boolean).sort((a,b)=>a.count-b.count||a.cost-b.cost);
 if(plans.length)return plans[0];
 // Canvas is bounded on top and sides but can grow downwards.
 return directions.includes('s')?null:pack('s');
}


/** Expand to the measured content height at the current width; preserve intentionally larger sizes. */
export function planContentGrowth(cards, measuredHeights) {
 const draft=cards.map(c=>({...c,placement:c.placement?{...c.placement}:null}));
 const originals=new Map(cards.map(c=>[c.id,c.placement]));
 const order=draft.filter(c=>c.placement).sort((a,b)=>a.placement.y-b.placement.y||a.placement.x-b.placement.x);
 for(const c of order){
  const pixels=measuredHeights.get(c.id);
  if(c.sizeLocked===true||!Number.isFinite(pixels)||pixels<=0)continue;
  const h=Math.max(c.placement.h,minH(c),Math.ceil((pixels+GAP)/STEP));
  if(h===c.placement.h)continue;
  const plan=planResize(draft,c,{...c.placement,h});
  if(!plan)continue;
  for(const other of draft){const pos=plan.positions.get(other.id);if(pos)other.placement={...pos};}
 }
 return new Map(draft.filter(c=>c.placement&&['x','y','w','h'].some(k=>c.placement[k]!==originals.get(c.id)?.[k])).map(c=>[c.id,c.placement]));
}
