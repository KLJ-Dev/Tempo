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
