// Alignment is an optional aid over the existing integer canvas geometry.
import { canPlace, viewportRect } from './templateCanvas.js';
const fields=['x','y','w','h'];
const equalRect=(a,b)=>fields.every(k=>a[k]===b[k]);

// Use the nearest representable alignment within a small pixel tolerance.
export function snapPlacement(cards,source,p,dir,cellX,cellY,tolerance=8){
  const refs=cards.filter(c=>c.id!==source.id&&c.placement).map(c=>c.placement);
  let result={...p};
  for(const [axis,size,negative,positive,cell] of [['x','w','w','e',cellX],['y','h','n','s',cellY]]){
    if(!Number.isFinite(cell)||cell<=0)continue;
    const start=result[axis],end=start+result[size];
    const options=[];
    const add=(v,r)=>{
      if(Number.isInteger(r[axis])&&Number.isInteger(r[size])&&Math.abs(v)*cell<=tolerance&&canPlace([source],source,r))
        options.push({distance:Math.abs(v),r});
    };
    for(const q of refs){
      if(!dir){
        for(const delta of [q[axis]-start,q[axis]+q[size]-end,q[axis]+q[size]/2-start-result[size]/2])
          add(delta,{...result,[axis]:start+delta});
      }else if(dir.includes(negative)){
        for(const edge of [q[axis],end-q[size]])
          add(edge-start,{...result,[axis]:edge,[size]:end-edge});
      }else if(dir.includes(positive)){
        for(const edge of [q[axis]+q[size],start+q[size]])
          add(edge-end,{...result,[size]:edge-start});
      }
    }
    options.sort((a,b)=>a.distance-b.distance||a.r[axis]-b.r[axis]||a.r[size]-b.r[size]);
    if(options.length)result=options[0].r;
  }
  return result;
}

// An optional snap must never introduce another displacement or insertion.
export function sameNeighborPlan(cards,source,original,snapped){
  if(!original||!snapped||original.mode!==snapped.mode)return false;
  return cards.every(c=>c.id===source.id||!c.placement||
    equalRect(original.positions.get(c.id)||c.placement,snapped.positions.get(c.id)||c.placement));
}

// Calculate guides from the final planned positions, not stale pre-reflow rectangles.
// Limit each type to the nearest matching template so the screen stays uncluttered.
export function alignmentSegments(cards,source,plan,base,scale,dir){
  if(!plan||!base||!plan.p)return [];
  const r=viewportRect(plan.p,base,scale);
  const refs=cards.filter(c=>c.id!==source.id&&c.placement).map(c=>{
    const p=plan.positions.get(c.id)||c.placement;
    const v=viewportRect(p,base,scale);
    const distance=Math.abs(r.left+r.width/2-v.left-v.width/2)+Math.abs(r.top+r.height/2-v.top-v.height/2);
    return {p,v,distance};
  }).sort((a,b)=>a.distance-b.distance);
  const segments=[];
  const line=(x1,y1,x2,y2,kind)=>segments.push({x1,y1,x2,y2,kind});
  const p=plan.p;
  const y1=q=>Math.min(r.top,q.top),y2=q=>Math.max(r.top+r.height,q.top+q.height);
  const x1=q=>Math.min(r.left,q.left),x2=q=>Math.max(r.left+r.width,q.left+q.width);
  const vertical=(match,x,kind)=>{
    const found=refs.find(o=>match(o.p));
    if(found)line(x,y1(found.v),x,y2(found.v),kind);
  };
  const horizontal=(match,y,kind)=>{
    const found=refs.find(o=>match(o.p));
    if(found)line(x1(found.v),y,x2(found.v),y,kind);
  };
  if(!dir||dir.includes('w'))vertical(q=>q.x===p.x,r.left,'edge');
  if(!dir||dir.includes('e'))vertical(q=>q.x+q.w===p.x+p.w,r.left+r.width,'edge');
  if(!dir||dir.includes('n'))horizontal(q=>q.y===p.y,r.top,'edge');
  if(!dir||dir.includes('s'))horizontal(q=>q.y+q.h===p.y+p.h,r.top+r.height,'edge');
  if(!dir){
    vertical(q=>2*q.x+q.w===2*p.x+p.w,r.left+r.width/2,'center');
    horizontal(q=>2*q.y+q.h===2*p.y+p.h,r.top+r.height/2,'center');
  }
  // Equal width/height rulers are not equal-spacing or distribution guides.
  const rulerWidth=q=>{
    const y=q.top+5;
    line(q.left,y,q.left+q.width,y,'size');
    line(q.left,y-4,q.left,y+4,'size');
    line(q.left+q.width,y-4,q.left+q.width,y+4,'size');
  };
  const rulerHeight=q=>{
    const x=q.left+5;
    line(x,q.top,x,q.top+q.height,'size');
    line(x-4,q.top,x+4,q.top,'size');
    line(x-4,q.top+q.height,x+4,q.top+q.height,'size');
  };
  if(dir&&/[ew]/.test(dir)){
    const found=refs.find(o=>o.p.w===p.w);
    if(found){rulerWidth(r);rulerWidth(found.v);}
  }
  if(dir&&/[ns]/.test(dir)){
    const found=refs.find(o=>o.p.h===p.h);
    if(found){rulerHeight(r);rulerHeight(found.v);}
  }
  return segments;
}
