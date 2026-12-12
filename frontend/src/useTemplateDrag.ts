import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { clampMove, clampResize, contentScale, validLayout, type GridSettings, type TemplateInstance } from './workspaceModel';

// Shared measurement keeps the live card and drag preview at the same content scale.
export function applyTemplateContentScale(body:HTMLElement):void {
 const css=getComputedStyle(body);
 const width=body.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
 const height=body.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom);
 body.style.setProperty('--tp-content-zoom',String(contentScale(width,height)));
}

export type DragGeometry = {left:number;top:number;stepX:number;stepY:number};
export function candidateAt(template:TemplateInstance,geometry:DragGeometry,clientX:number,clientY:number,grabX:number,grabY:number):TemplateInstance {
 return {...template,x:Math.round((clientX-grabX-geometry.left)/geometry.stepX),y:Math.round((clientY-grabY-geometry.top)/geometry.stepY)};
}

export function resizeCandidateAt(template:TemplateInstance,geometry:DragGeometry,clientX:number,clientY:number,edgeOffsetX:number,edgeOffsetY:number,gapX:number,gapY:number):TemplateInstance {
 return {...template,width:Math.round((clientX+edgeOffsetX-geometry.left-template.x*geometry.stepX+gapX)/geometry.stepX),height:Math.round((clientY+edgeOffsetY-geometry.top-template.y*geometry.stepY+gapY)/geometry.stepY)};
}

type Options = {mode?:'move'|'resize';dynamicRows?:boolean;template:TemplateInstance;grid:GridSettings;siblings:TemplateInstance[];onCommit:(next:TemplateInstance)=>void;onStart:()=>void;onInvalid:()=>void};
export function useTemplateDrag() {
 const stopRef=useRef<(()=>void)|null>(null);
 useEffect(()=>()=>stopRef.current?.(),[]);
 function start(event:ReactPointerEvent<HTMLButtonElement>,options:Options) {
  if(event.button!==0||!event.isPrimary)return;
  const handle=event.currentTarget;
  const cardElement=handle.closest<HTMLElement>('.tp-template');
  const gridElement=handle.closest<HTMLElement>('.tp-grid');
  const rootElement=handle.closest<HTMLElement>('.tempo-workspace');
  const scrollElement=gridElement?.closest<HTMLElement>('.tp-grid-scroll');
  if(!cardElement||!gridElement||!rootElement||!scrollElement||getComputedStyle(gridElement).display!=='grid')return;
  const card:HTMLElement=cardElement,grid:HTMLElement=gridElement,root:HTMLElement=rootElement;
  event.preventDefault();
  stopRef.current?.();
  const {template,grid:settings,siblings,onCommit,onStart,onInvalid,mode='move',dynamicRows=false}=options;
  const originalRows=grid.style.getPropertyValue('--tp-rows');
  const otherRows=Math.max(1,...siblings.filter(t=>t.templateId!==template.templateId&&t.momentId===template.momentId&&(t.gridBlockId??'main')===(template.gridBlockId??'main')).map(t=>t.y+t.height));
  const resizing=mode==='resize';
  const pointerId=event.pointerId,source=card.getBoundingClientRect();
  const grabX=event.clientX-source.left,grabY=event.clientY-source.top;
  const startX=event.clientX,startY=event.clientY;
  const edgeOffsetX=source.right-startX,edgeOffsetY=source.bottom-startY;
  let x=startX,y=startY,started=false,ended=false,raf=0;
  let ghost:HTMLElement|null=null,target:HTMLElement|null=null,status:HTMLElement|null=null;
  const geometry=()=>{
   const rect=grid.getBoundingClientRect(),css=getComputedStyle(grid);
   const gapX=parseFloat(css.columnGap)||0,gapY=parseFloat(css.rowGap)||0;
   const step=(rect.width+gapX)/settings.columns;
   return {rect,stepX:step,stepY:step,gapX,gapY};
  };
  const current=()=>{
   const g=geometry();
   const geo={left:g.rect.left,top:g.rect.top,stepX:g.stepX,stepY:g.stepY};
   const next=resizing?clampResize(resizeCandidateAt(template,geo,x,y,edgeOffsetX,edgeOffsetY,g.gapX,g.gapY),settings):clampMove(candidateAt(template,geo,x,y,grabX,grabY),settings);
   // Both operations validate the actual clamped footprint, not the raw pointer.
   return {...g,next,valid:validLayout(next,siblings,settings)};
  };
  function activate(){
   started=true;onStart();
   const g=geometry();
   grid.style.setProperty('--tp-drag-step',g.stepX+'px');
   grid.classList.add('tp-grid-dragging');
   ghost=card.cloneNode(true) as HTMLElement;
   ghost.removeAttribute('id');ghost.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
   ghost.setAttribute('aria-hidden','true');ghost.setAttribute('inert','');
   ghost.classList.remove('selected');ghost.classList.add('tp-drag-ghost');if(resizing)ghost.classList.add('tp-resize-ghost');
   Object.assign(ghost.style,{position:'fixed',left:'0px',top:'0px',width:source.width+'px',height:source.height+'px',maxHeight:'none',minHeight:'0px',margin:'0',gridColumn:'auto',gridRow:'auto'});
   target=document.createElement('div');target.className='tp-drop-target';target.setAttribute('aria-hidden','true');
   status=document.createElement('div');status.className='tp-drop-status';ghost.appendChild(status);
   grid.append(target);root.append(ghost);card.classList.add('tp-drag-source');
  }
  function paint(){
   if(!ghost||!target||!status)return;
   const {rect,stepX,stepY,gapX,gapY,next,valid}=current();
   const rows=dynamicRows?Math.max(otherRows,next.y+next.height):settings.rows;
   if(dynamicRows)grid.style.setProperty('--tp-rows',String(rows));
   const bottom=dynamicRows?rect.top+rows*stepY-gapY:rect.bottom;
   const cx=resizing?template.x:Math.max(0,Math.min(settings.columns-template.width,next.x));
   const cy=resizing?template.y:Math.max(0,Math.min(settings.rows-template.height,next.y));
   const left=rect.left+cx*stepX,top=rect.top+cy*stepY;
   const previewW=next.width;
   const previewH=next.height;
   const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
   const ghostLeft=resizing?left:clamp(x-grabX,rect.left,rect.right-source.width);
   const ghostTop=resizing?top:clamp(y-grabY,rect.top,bottom-source.height);
   ghost.style.transform='translate3d('+ghostLeft+'px,'+ghostTop+'px,0)';
   if(resizing){
    const maxW=rect.right-left;
    const maxH=dynamicRows?(settings.rows-template.y)*stepY-gapY:rect.bottom-top;
    ghost.style.width=clamp(x+edgeOffsetX-left,Math.min(stepX-gapX,maxW),maxW)+'px';
    ghost.style.height=clamp(y+edgeOffsetY-top,Math.min(stepY-gapY,maxH),maxH)+'px';
    if(template.style.proportionalContent){const body=ghost.querySelector<HTMLElement>('.tp-template-body');if(body)applyTemplateContentScale(body)}
   }
   target.style.transform='translate3d('+(cx*stepX)+'px,'+(cy*stepY)+'px,0)';
   target.style.width=Math.max(1,previewW*stepX-gapX)+'px';target.style.height=Math.max(1,previewH*stepY-gapY)+'px';
   target.dataset.valid=String(valid);ghost.dataset.valid=String(valid);
   const label=resizing?(valid?'✓ ':'× ')+next.width+' × '+next.height+(valid?' · 변경 가능':' · 변경 불가'):(valid?'✓ 배치 가능':'× 배치 불가');if(status.textContent!==label)status.textContent=label;
  }
  function frame(){
   raf=0;if(ended||!started)return;
   paint();raf=requestAnimationFrame(frame);
  }
  function move(e:PointerEvent){
   if(e.pointerId!==pointerId||ended)return;
   x=e.clientX;y=e.clientY;
   if(!started&&Math.hypot(x-startX,y-startY)>=4){activate();frame()}
  }
  function finish(commit:boolean,e?:PointerEvent){
   if(ended)return;
   if(e&&e.pointerId!==pointerId)return;
   if(e){x=e.clientX;y=e.clientY}
   ended=true;cancelAnimationFrame(raf);
   const result=started?current():null;
   const valid=!!(commit&&result?.valid);
   const destination=valid&&result?{left:result.rect.left+result.next.x*result.stepX,top:result.rect.top+result.next.y*result.stepY,width:result.next.width*result.stepX-result.gapX,height:result.next.height*result.stepY-result.gapY}:card.getBoundingClientRect();
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);window.removeEventListener('keydown',key,true);window.removeEventListener('blur',abort);window.removeEventListener('resize',abort);handle.removeEventListener('lostpointercapture',lost);
   if(handle.hasPointerCapture(pointerId))handle.releasePointerCapture(pointerId);
   grid.classList.remove('tp-grid-dragging');grid.style.removeProperty('--tp-drag-step');
   if(dynamicRows){if(originalRows)grid.style.setProperty('--tp-rows',originalRows);else grid.style.removeProperty('--tp-rows')}
   target?.remove();status?.remove();card.classList.remove('tp-drag-source');stopRef.current=null;
   if(ghost){
    const node=ghost;ghost=null;
    const from=node.getBoundingClientRect();
    if(typeof node.animate==='function'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&commit){
     const animation=node.animate([{transform:'translate3d('+from.left+'px,'+from.top+'px,0)',width:from.width+'px',height:from.height+'px',opacity:.94},{transform:'translate3d('+destination.left+'px,'+destination.top+'px,0)',width:destination.width+'px',height:destination.height+'px',opacity:.15}],{duration:170,easing:'cubic-bezier(.2,.75,.25,1)'});
     animation.onfinish=animation.oncancel=()=>node.remove();
    }else node.remove();
   }
   if(valid&&result){if(result.next.x!==template.x||result.next.y!==template.y||result.next.width!==template.width||result.next.height!==template.height)onCommit(result.next)}
   else if(commit&&started)onInvalid();
  }
  const up=(e:PointerEvent)=>finish(true,e);
  const cancel=(e:PointerEvent)=>finish(false,e);
  const lost=(e:PointerEvent)=>finish(false,e);
  const abort=()=>finish(false);
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(false)}};
  stopRef.current=abort;
  handle.setPointerCapture(pointerId);
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);window.addEventListener('keydown',key,true);window.addEventListener('blur',abort);window.addEventListener('resize',abort);handle.addEventListener('lostpointercapture',lost);
 }
 return {start,cancel:()=>stopRef.current?.()};
}
