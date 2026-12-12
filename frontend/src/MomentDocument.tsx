import { Fragment, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { EditPopover } from './AnchoredPopover';
import { documentBlocks, type DocumentBlock, type Moment, type TemplateInstance } from './workspaceModel';
import { documentSource, parseDocument } from './documentModel';

export const TEMPLATE_DRAG_TYPE='application/x-tempo-template';
export function acceptsTemplate(e:DragEvent){return e.dataTransfer.types.includes(TEMPLATE_DRAG_TYPE)}
export function draggedTemplate(e:DragEvent,momentId:string):string|null{
 try{const v=JSON.parse(e.dataTransfer.getData(TEMPLATE_DRAG_TYPE));return v.momentId===momentId&&typeof v.templateId==='string'?v.templateId:null}catch{return null}
}

function inline(text:string):ReactNode[]{
 return text.split(/(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g).map((v,i)=>{
  if(v.startsWith('\x60')&&v.endsWith('\x60')&&v.length>2)return <code key={i}>{v.slice(1,-1)}</code>;
  if(v.startsWith('**')&&v.endsWith('**')&&v.length>4)return <strong key={i}>{v.slice(2,-2)}</strong>;
  if(v.startsWith('*')&&v.endsWith('*')&&v.length>2)return <em key={i}>{v.slice(1,-1)}</em>;
  const link=/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(v);
  if(link)return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
  return v;
 });
}
// Safe initial Markdown subset: no raw HTML or executable expressions.
function MarkdownPreview({source}:{source:string}){
 const lines=source.split(/\r?\n/),nodes:ReactNode[]=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(!line.trim())continue;
  const fence=/^\s{0,3}(\x60{3,}|~{3,})/.exec(line);
  if(fence){const code:string[]=[];const marker=fence[1];const start=i;while(++i<lines.length&&!new RegExp('^\\s{0,3}'+marker[0]+'{'+marker.length+',}\\s*$').test(lines[i]))code.push(lines[i]);nodes.push(<pre key={start} data-md-start={start} data-md-end={Math.min(lines.length,i+1)}><code>{code.join('\n')}</code></pre>);continue}
  const h=/^(#{1,6})\s+(.+)$/.exec(line);
  if(h){const Tag=('h'+h[1].length) as 'h1'|'h2'|'h3'|'h4'|'h5'|'h6';nodes.push(<Tag key={i} data-md-start={i} data-md-end={i+1}>{inline(h[2])}</Tag>);continue}
  if(/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)){nodes.push(<hr key={i} data-md-start={i} data-md-end={i+1}/>);continue}
  const list=/^\s*([-*+]|\d+\.)\s+(.+)$/.exec(line);
  if(list){const start=i,ordered=/^\d/.test(list[1]),items:ReactNode[]=[];for(;i<lines.length;i++){const m=/^\s*([-*+]|\d+\.)\s+(.+)$/.exec(lines[i]);if(!m||/^\d/.test(m[1])!==ordered)break;items.push(<li key={i}>{inline(m[2])}</li>)}i--;nodes.push(ordered?<ol key={start} data-md-start={start} data-md-end={i+1}>{items}</ol>:<ul key={start} data-md-start={start} data-md-end={i+1}>{items}</ul>);continue}
  if(/^>\s?/.test(line)){nodes.push(<blockquote key={i} data-md-start={i} data-md-end={i+1}>{inline(line.replace(/^>\s?/,''))}</blockquote>);continue}
  const start=i,paragraph=[line];while(i+1<lines.length&&lines[i+1].trim()&&!/^\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|>|\x60{3,}|~{3,}|---+|\*\*\*+|___+)/.test(lines[i+1]))paragraph.push(lines[++i]);nodes.push(<p key={start} data-md-start={start} data-md-end={i+1}>{inline(paragraph.join('\n'))}</p>);
 }
 return <>{nodes.length?nodes:<p className="tp-muted">클릭하여 Markdown 입력</p>}</>;
}
type TextProps={block:Extract<DocumentBlock,{kind:'MARKDOWN'}>;onChange:(text:string)=>void;onDelete:()=>void;onDropTemplate:(e:DragEvent<HTMLDivElement>,align:'full'|'left'|'right',after:boolean,line?:number)=>void};
function MarkdownBlock({block,onChange,onDelete,onDropTemplate}:TextProps){
 const [edit,setEdit]=useState<HTMLElement|null>(null),[draft,setDraft]=useState(''),[hover,setHover]=useState('');
 const open=(anchor:HTMLElement)=>{setDraft(block.text);setEdit(anchor)};
 const editButton=useRef<HTMLButtonElement>(null);
 const position=(e:DragEvent<HTMLDivElement>)=>{const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/Math.max(1,r.width);return x<.3?'left':x>.7?'right':e.clientY>r.top+r.height/2?'after':'before'};
 return <div className={'tp-md-block'+(hover?' tp-md-drop-'+hover:'')} onDragOver={e=>{if(!acceptsTemplate(e))return;e.preventDefault();e.dataTransfer.dropEffect='move';setHover(position(e))}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setHover('')}} onDrop={e=>{if(!acceptsTemplate(e))return;e.preventDefault();e.stopPropagation();const p=position(e);const target=e.target instanceof Element?e.target.closest<HTMLElement>('[data-md-start]'):null;const after=target?e.clientY>target.getBoundingClientRect().top+target.getBoundingClientRect().height/2:p==='after';const line=target?Number(p==='left'||p==='right'||!after?target.dataset.mdStart:target.dataset.mdEnd):undefined;setHover('');onDropTemplate(e,p==='left'||p==='right'?p:'full',after,line)}}>
  <div className="tp-md-content" onClick={()=>{if(!block.text&&editButton.current)open(editButton.current)}} onDoubleClick={()=>{if(editButton.current)open(editButton.current)}}><MarkdownPreview source={block.text}/></div>
  <div className="tp-md-actions"><button type="button" ref={editButton} onClick={e=>open(e.currentTarget)} aria-label="Markdown 수정">✎</button><button type="button" onClick={onDelete} aria-label="Markdown 삭제">−</button></div>
  {edit&&<MarkdownDialog anchor={edit} title="글 수정" text={draft} onChange={setDraft} onClose={()=>setEdit(null)} onSave={()=>{onChange(draft);setEdit(null)}}/>}
 </div>;
}
function MarkdownDialog({anchor,title,text,onChange,onClose,onSave}:{anchor:HTMLElement;title:string;text:string;onChange:(value:string)=>void;onClose:()=>void;onSave:()=>void}){
 return <EditPopover anchor={anchor} title={title} width={520} onClose={onClose}><form className="tp-document-source" onSubmit={e=>{e.preventDefault();onSave()}}><textarea autoFocus aria-label="Markdown 본문" value={text} maxLength={200000} placeholder="제목, 본문, 목록 등을 자유롭게 기록하세요." onChange={e=>onChange(e.target.value)}/><div className="tp-actions"><button className="tp-primary" type="submit">변경 적용</button><button type="button" onClick={onClose}>취소</button></div></form></EditPopover>;
}
function DocumentGap({beforeId,onWrite,onGrid,onDrop}:{beforeId?:string;onWrite:(anchor:HTMLElement)=>void;onGrid:()=>void;onDrop:(e:DragEvent<HTMLDivElement>,beforeId?:string)=>void}){
 const [hover,setHover]=useState(false);
 return <div className={'tp-document-gap'+(hover?' tp-gap-active':'')} onDragOver={e=>{if(acceptsTemplate(e)){e.preventDefault();e.dataTransfer.dropEffect='move';setHover(true)}}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setHover(false)}} onDrop={e=>{if(!acceptsTemplate(e))return;e.preventDefault();e.stopPropagation();setHover(false);onDrop(e,beforeId)}}>
 <button type="button" onClick={e=>onWrite(e.currentTarget)} aria-label="이 위치에 글 작성" title="이 위치에 글 작성">＋ 글쓰기</button><button type="button" onClick={onGrid} title="이 위치에 독립 그리드 삽입">＋ Grid</button></div>;
}
function FloatingWidthHandle({block,onWidth}:{block:Extract<DocumentBlock,{kind:'GRID'}>;onWidth:(width:number)=>void}){
 const drag=useRef<{x:number;width:number;parent:number}|null>(null);
 const clamp=(value:number)=>Math.max(25,Math.min(75,Math.round(value)));
 return <button type="button" className="tp-float-width" aria-label="텍스트 옆 템플릿 너비 조절" title="드래그 또는 좌우 방향키로 너비 조절" onPointerDown={e=>{
  const parent=e.currentTarget.parentElement?.parentElement;if(e.button!==0||!parent)return;
  e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={x:e.clientX,width:block.width,parent:parent.getBoundingClientRect().width};
 }} onPointerMove={e=>{const d=drag.current;if(!d||!d.parent)return;onWidth(clamp(d.width+(e.clientX-d.x)/d.parent*100*(block.align==='left'?1:-1)))}} onPointerUp={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();onWidth(clamp(block.width+(e.key==='ArrowRight'?5:-5)*(block.align==='left'?1:-1)))}}}>⋮</button>;
}
type Props={moment:Moment;templates:TemplateInstance[];renderGrid:(b:Extract<DocumentBlock,{kind:'GRID'}>)=>ReactNode;onBlocks:(blocks:DocumentBlock[])=>void;onApply:(blocks:DocumentBlock[],templates:TemplateInstance[])=>void;onAddMarkdown:(text:string,beforeId?:string)=>void;onAddGrid:(beforeId?:string)=>void;onDropGap:(e:DragEvent<HTMLDivElement>,beforeId?:string)=>void;onDropText:(e:DragEvent<HTMLDivElement>,id:string,align:'full'|'left'|'right',after:boolean,line?:number)=>void};
export function MomentDocument({moment,templates,renderGrid,onBlocks,onApply,onAddMarkdown,onAddGrid,onDropGap,onDropText}:Props){
 const [mode,setMode]=useState<'hybrid'|'markdown'>('hybrid'),[draft,setDraft]=useState(''),[error,setError]=useState('');
 const [inserting,setInserting]=useState<{beforeId?:string;anchor:HTMLElement}|null>(null),[newText,setNewText]=useState('');
 const blocks=documentBlocks(moment);
 const switchSource=()=>{setDraft(documentSource(moment,templates));setError('');setMode('markdown')};
 const apply=()=>{try{const parsed=parseDocument(draft,moment,templates);onApply(parsed.blocks,parsed.templates);setMode('hybrid');setError('')}catch(e){setError(e instanceof Error?e.message:'문서를 적용할 수 없습니다.')}};
 const gap=(beforeId?:string)=><DocumentGap beforeId={beforeId} onWrite={anchor=>{setNewText('');setInserting({beforeId,anchor})}} onGrid={()=>onAddGrid(beforeId)} onDrop={onDropGap}/>;
 return <div className="tp-moment-document">
  <div className="tp-document-toolbar"><div className="tp-moment-views" role="group" aria-label="Moment 편집 방식"><button type="button" className={mode==='hybrid'?'active':''} aria-pressed={mode==='hybrid'} title="혼합 편집" onClick={()=>{if(mode==='markdown'&&draft!==documentSource(moment,templates)&&!window.confirm('적용하지 않은 Markdown 변경을 취소할까요?'))return;setMode('hybrid');setError('')}}>혼합형</button><button type="button" className={mode==='markdown'?'active':''} aria-pressed={mode==='markdown'} title="전체 Markdown" onClick={()=>{if(mode!=='markdown')switchSource()}}>Markdown</button></div></div>
  {mode==='markdown'?<div className="tp-document-source"><textarea aria-label="전체 Markdown 원문" spellCheck={false} value={draft} onChange={e=>setDraft(e.target.value)}/><p className="tp-muted">Template ID는 기존 템플릿을 참조합니다. 템플릿 생성·삭제 및 데이터 편집은 혼합 모드에서 진행합니다.</p>{error&&<p role="alert">{error}</p>}<button className="tp-primary" type="button" onClick={apply}>변경 적용</button></div>:<>
   <div className="tp-document-flow">{blocks.map(b=><Fragment key={b.id}>{gap(b.id)}{b.kind==='GRID'?<div className={'tp-doc-grid tp-doc-grid-'+b.align} style={{width:b.width+'%'}}>{renderGrid(b)}{b.align!=='full'&&<FloatingWidthHandle block={b} onWidth={width=>onBlocks(blocks.map(v=>v.id===b.id?{...b,width}:v))}/>}</div>:<MarkdownBlock block={b} onChange={text=>onBlocks(blocks.map(v=>v.id===b.id?{...b,text}:v))} onDelete={()=>{if(!b.text||window.confirm('Markdown 문단을 삭제할까요?'))onBlocks(blocks.filter(v=>v.id!==b.id))}} onDropTemplate={(e,align,after,line)=>onDropText(e,b.id,align,after,line)}/>}</Fragment>)}{gap()}</div>
   {inserting&&<MarkdownDialog anchor={inserting.anchor} title="글쓰기" text={newText} onChange={setNewText} onClose={()=>setInserting(null)} onSave={()=>{if(!newText.trim())return;onAddMarkdown(newText,inserting.beforeId);setInserting(null)}}/>}
  </>}
 </div>;
}
