import { COLS, canPlace, intersects } from './templateCanvas.js';

export function combineSelection(previous,hits,mode='replace'){
  const next=mode==='replace'?new Set():new Set(previous);
  for(const id of hits){
    if(mode==='toggle'&&next.has(id))next.delete(id);
    else next.add(id);
  }
  return next;
}
// 일반 클릭(콘텐츠 활성화)과 삭제 대상 선택은 서로 다른 동작이다.
export function templateSelectionIntent({onTemplate, handle=false, interactive=false, mode='replace', pointerType='mouse'}){
  if(!onTemplate)return pointerType==='mouse'?'marquee':'clear';
  if(mode!=='replace'&&(!interactive||handle))return 'select';
  return handle?'drag':'clear';
}
export function selectionBounds(cards,ids){
  const rects=cards.filter(c=>ids.has(c.id)&&c.placement).map(c=>c.placement);
  if(!rects.length)return null;
  const x=Math.min(...rects.map(r=>r.x)),y=Math.min(...rects.map(r=>r.y));
  return {x,y,w:Math.max(...rects.map(r=>r.x+r.w))-x,h:Math.max(...rects.map(r=>r.y+r.h))-y};
}
export function rectangleSelection(rectangles,area){
  if(area.width<=0||area.height<=0)return [];
  return rectangles.filter(({rect:r})=>r.left<area.left+area.width&&r.right>area.left&&r.top<area.top+area.height&&r.bottom>area.top).map(r=>r.id);
}

/** Translate selected cards as a rigid set. Only actual collisions push
 * unselected templates down, never change a selected/neighbor width. */
export function planGroupMove(cards,ids,dx,dy){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return null;
  dx=Math.round(dx);dy=Math.round(dy);
  const members=cards.filter(c=>ids.has(c.id)&&c.placement);
  if(!members.length||members.length!==ids.size)return null;
  const positions=new Map(members.map(c=>[c.id,{...c.placement,x:c.placement.x+dx,y:c.placement.y+dy}]));
  const placed=members.map(c=>({...c,placement:positions.get(c.id)}));
  if(!placed.every(c=>canPlace(placed,c,c.placement)))return null;
  const rest=cards.filter(c=>!ids.has(c.id)&&c.placement).sort((a,b)=>a.placement.y-b.placement.y||a.placement.x-b.placement.x);
  for(const c of rest){
    let r={...c.placement};
    while(true){
      const hits=[...positions.values()].filter(p=>intersects(p,r));
      if(!hits.length)break;
      r={...r,y:Math.max(...hits.map(p=>p.y+p.h))};
    }
    if(r.x<0||r.x+r.w>COLS||r.y<0)return null;
    positions.set(c.id,r);
  }
  const planned=cards.map(c=>({...c,placement:positions.get(c.id)||c.placement}));
  if(!planned.every(c=>!c.placement||canPlace(planned,c,c.placement)))return null;
  return {mode:'group',p:selectionBounds(planned,ids),positions};
}
