import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Props = {
 label: string; icon: ReactNode; open: boolean; onToggle: () => void; onClose: () => void;
 title: string; width?: number; modal?: boolean; children: ReactNode;
};

// Portal to the workspace root so template overflow and grid scrolling cannot clip the editor.
export function AnchoredPopover({label,icon,open,onToggle,onClose,title,width=320,modal=false,children}:Props) {
 const anchor=useRef<HTMLButtonElement>(null);
 const panel=useRef<HTMLDivElement>(null);
 const panelId=useId();
 useLayoutEffect(()=>{
  if(!open||modal)return;
  const place=()=>{
   const a=anchor.current,p=panel.current;if(!a||!p)return;
   const rect=a.getBoundingClientRect(),gap=8,margin=12;
   const w=Math.min(width,Math.max(0,window.innerWidth-2*margin));
   p.style.width=w+'px';
   p.style.maxHeight=Math.max(0,window.innerHeight-2*margin)+'px';
   const h=p.getBoundingClientRect().height;
   const right=window.innerWidth-rect.right-gap-margin;
   const left=rect.left-gap-margin;
   let x:number,y:number;
   if(right>=w){x=rect.right+gap;y=rect.top}
   else if(left>=w){x=rect.left-gap-w;y=rect.top}
   else{x=rect.right-w;y=rect.bottom+gap;if(y+h>window.innerHeight-margin&&rect.top-gap-h>=margin)y=rect.top-gap-h}
   p.style.left=Math.max(margin,Math.min(x,window.innerWidth-margin-w))+'px';
   p.style.top=Math.max(margin,Math.min(y,window.innerHeight-margin-h))+'px';
   p.style.visibility='visible';
  };
  place();
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,true);
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(place);
  if(panel.current)observer?.observe(panel.current);
  return()=>{observer?.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true)};
 },[open,width,modal]);
 useEffect(()=>{
  if(!open||modal)return;
  const outside=(event:PointerEvent)=>{const target=event.target;if(target instanceof Node&&!anchor.current?.contains(target)&&!panel.current?.contains(target))onClose()};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.stopPropagation();event.preventDefault();onClose();anchor.current?.focus()}};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true)};
 },[open,onClose,modal]);
 useLayoutEffect(()=>{if(open&&!modal)panel.current?.focus()},[open,modal]);
 const root=open?anchor.current?.closest('.tempo-workspace'):null;
 return <><button ref={anchor} type="button" className="tp-popover-trigger" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?panelId:undefined} onClick={onToggle}>{icon}</button>{open&&modal&&<EditDialog title={title} width={width} onClose={onClose}>{children}</EditDialog>}{open&&!modal&&root&&createPortal(<div ref={panel} id={panelId} className="tp-anchored-popover" role="dialog" aria-label={title} tabIndex={-1} style={{position:'fixed',visibility:'hidden'}}><div className="tp-popover-heading"><strong>{title}</strong><button type="button" aria-label="닫기" onClick={()=>{onClose();anchor.current?.focus()}}>×</button></div>{children}</div>,root)}</>;
}

/** Centered modal for edits. Native dialog supplies focus trapping and an inert background. */
export function EditDialog({title,width=520,onClose,children}:{title:string;width?:number;onClose:()=>void;children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null),titleId=useId();
 useLayoutEffect(()=>{
  const node=dialog.current;if(!node)return;
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  node.showModal();
  return()=>{if(node.open)node.close();if(previous?.isConnected)previous.focus()};
 },[]);
 return <dialog ref={dialog} className="tp-edit-dialog" aria-labelledby={titleId} style={{width}} onCancel={e=>{e.preventDefault();onClose()}} onKeyDown={e=>{if(e.key==='Escape')e.stopPropagation()}}>
  <div className="tp-popover-heading"><strong id={titleId}>{title}</strong><button type="button" aria-label="닫기" onClick={onClose}>×</button></div><div className="tp-edit-dialog-body">{children}</div>
 </dialog>;
}
