import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

type PanelProps={anchor:HTMLElement;title:string;width?:number;onClose:()=>void;children:ReactNode;panelId?:string};

/** Non-modal editor/menu: anchor to the clicked control and leave the workspace unchanged. */
export function EditPopover({anchor,title,width=420,onClose,children,panelId}:PanelProps){
 const panel=useRef<HTMLDivElement>(null),generatedId=useId();
 const close=useRef(onClose);close.current=onClose;
 const root=anchor.closest('.tempo-workspace');
 useLayoutEffect(()=>{
  const p=panel.current;if(!p)return;
  const place=()=>{
   if(!anchor.isConnected){close.current();return}
   const rect=anchor.getBoundingClientRect(),gap=8,margin=12;
   const w=Math.min(width,Math.max(0,window.innerWidth-2*margin));
   p.style.width=w+'px';
   p.style.maxHeight=Math.max(0,window.innerHeight-2*margin)+'px';
   const h=p.getBoundingClientRect().height;
   const right=window.innerWidth-rect.right-gap-margin,left=rect.left-gap-margin;
   let x:number,y:number;
   if(right>=w){x=rect.right+gap;y=rect.top}
   else if(left>=w){x=rect.left-gap-w;y=rect.top}
   else{x=rect.right-w;y=rect.bottom+gap;if(y+h>window.innerHeight-margin&&rect.top-gap-h>=margin)y=rect.top-gap-h}
   p.style.left=Math.max(margin,Math.min(x,window.innerWidth-margin-w))+'px';
   p.style.top=Math.max(margin,Math.min(y,window.innerHeight-margin-h))+'px';
   p.style.visibility='visible';
  };
  place();
  window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(place);
  observer?.observe(p);observer?.observe(anchor);
  if(!p.contains(document.activeElement))p.focus({preventScroll:true});
  return()=>{observer?.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true)};
 },[anchor,width]);
 useEffect(()=>{
  const outside=(event:PointerEvent)=>{const target=event.target;if(target instanceof Node&&!anchor.contains(target)&&!panel.current?.contains(target))close.current()};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.stopPropagation();event.preventDefault();close.current();if(anchor.isConnected)anchor.focus({preventScroll:true})}};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true)};
 },[anchor]);
 if(!root)return null;
 return createPortal(<div ref={panel} id={panelId??generatedId} className="tp-anchored-popover" role="dialog" aria-label={title} tabIndex={-1} style={{position:'fixed',visibility:'hidden'}}><div className="tp-popover-heading"><strong>{title}</strong><button type="button" aria-label="닫기" onClick={()=>{onClose();if(anchor.isConnected)anchor.focus({preventScroll:true})}}>×</button></div><div className="tp-edit-popover-body">{children}</div></div>,root);
}

type Props={label:string;icon:ReactNode;open:boolean;onToggle:()=>void;onClose:()=>void;title:string;width?:number;children:ReactNode;triggerRef?:RefObject<HTMLButtonElement>};
export function AnchoredPopover({label,icon,open,onToggle,onClose,title,width=320,children,triggerRef}:Props){
 const localAnchor=useRef<HTMLButtonElement>(null),anchor=triggerRef??localAnchor,panelId=useId();
 return <><button ref={anchor} type="button" className="tp-popover-trigger" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?panelId:undefined} onClick={onToggle}>{icon}</button>{open&&anchor.current&&<EditPopover anchor={anchor.current} title={title} width={width} onClose={onClose} panelId={panelId}>{children}</EditPopover>}</>;
}
