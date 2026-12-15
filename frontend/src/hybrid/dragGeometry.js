// Geometry is expressed in viewport pixels during a gesture and converted to
// responsive document percentages / unzoomed height at commit.
const clamp=(n,min,max)=>Math.min(Math.max(n,min),max);
const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;
export function resizeEdges(start,dir,dx,dy,bounds,scale=1,narrow=false,minBody=100){
 const minW=Math.min(start.width,Math.max(1,Math.min(190*scale,bounds.right-bounds.left)));
 const minH=Math.min(start.height,Math.max(100,minBody)*scale);
 let {left,right,top,bottom}=start;
 if(!narrow&&dir.includes('w'))left=clamp(left+dx,Math.min(bounds.left,left),right-minW);
 if(!narrow&&dir.includes('e'))right=clamp(right+dx,left+minW,Math.max(bounds.right,right));
 if(dir.includes('n'))top=clamp(top+dy,Math.min(top,Math.max(bounds.top,bottom-1600*scale)),bottom-minH);
 if(dir.includes('s'))bottom=clamp(bottom+dy,top+minH,Math.max(bottom,top+1600*scale));
 return {left,right,top,bottom,width:right-left,height:bottom-top};
}
export function horizontalGeometry(rect,bounds){
 const total=Math.max(1,bounds.right-bounds.left);
 const w=clamp(rect.width/total*100,0.01,100);
 return {w,inset:clamp((rect.left-bounds.left)/total*100,0,100-w)};
}
export function flowPresentation(c){
 const w=clamp(finite(c.w,44),0.01,100),hasX=Number.isFinite(c.flowInset),hasY=Number.isFinite(c.flowTop);
 const inset=clamp(finite(c.flowInset,0),0,100-w);
 return {classes:(hasX?' positioned-x':'')+(hasY?' positioned-y':''),
 style:'width:'+w+'%;'+(hasX?'--flow-inset:'+inset+'%;--flow-right:'+Math.max(0,100-w-inset)+'%;':'')+(hasY?'--flow-top:'+clamp(c.flowTop,0,1600)+'px;':'')};
}
export function clearFlowPosition(c){delete c.flowInset;delete c.flowTop;}

/** Keep the originally grabbed point under the pointer, including during scroll. */
export function pointerGhostRect(start,x,y,sx,sy){
 return {left:start.left+(x-sx),top:start.top+(y-sy),width:start.width,height:start.height};
}

// Cache only semantic candidate geometry, never the pointer-following card.
export function dropTargetKey(q){
 return JSON.stringify([q.type?q.safe:q.at,q.type?'center':q.side,q.relative??null,!!q.after]);
}
export function relativeTargetRect(r,base){
 return {left:r.left-base.left,top:r.top-base.top,width:r.width,height:r.height};
}
export function viewportTargetRect(r,base){
 return {left:r.left+base.left,top:r.top+base.top,width:r.width,height:r.height};
}
