import { useState, type FormEvent } from 'react';
import { BLOCK_CATALOG, freshBlockItem, safeBookmark, daysUntil, progressPercent, type BlockData, type BlockItem } from './dataBoxBlocks';
import { id } from './workspaceModel';

const numberValue=(s:string,fallback=0)=>{const n=Number(s);return Number.isFinite(n)&&Math.abs(n)<=1e12?n:fallback};
const statuses=[['TODO','할 일'],['DOING','진행 중'],['DONE','완료']] as const;
type Props={block:BlockData;onChange:(next:BlockData)=>void};
export function DataBoxBlock({block:b,onChange}:Props){
 const [editing,setEditing]=useState(false);
 const [newText,setNewText]=useState('');
 const catalog=BLOCK_CATALOG.find(v=>v.kind===b.kind)!;
 const patch=(change:Partial<BlockData>)=>onChange({...b,...change});
 const patchItem=(item:BlockItem,change:Partial<BlockItem>)=>patch({items:b.items.map(i=>i.id===item.id?{...i,...change}:i)});
 const remove=(item:BlockItem)=>{if(window.confirm('이 항목을 삭제할까요?'))patch({items:b.items.filter(i=>i.id!==item.id)})};
 const add=(e:FormEvent)=>{e.preventDefault();const text=newText.trim();if(!text||b.items.length>=500)return;patch({items:[...b.items,freshBlockItem(id(),text)]});setNewText('')};
 const lists=['BULLETS','NUMBERED','CHECKLIST','TOGGLE','BOARD','TIMELINE','CHART'].includes(b.kind);
 const number=(label:string,key:'value'|'target')=><label>{label}<input type="number" min={key==='target'?1:-1e12} max={1e12} step="any" value={b[key]} onChange={e=>patch({[key]:key==='target'?Math.max(1,numberValue(e.target.value,b.target)):numberValue(e.target.value,b.value)})}/></label>;
 const textField=(label:string,key:'text'|'detail',multiline=false)=><label>{label}{multiline?<textarea maxLength={key==='text'?20000:2000} value={b[key]} onChange={e=>patch({[key]:e.target.value})}/>:<input maxLength={key==='text'?20000:2000} value={b[key]} onChange={e=>patch({[key]:e.target.value})}/>}</label>;
 const itemEditor=(i:BlockItem)=><div className="tp-block-item-editor"><input aria-label="항목 이름" maxLength={2000} value={i.text} onChange={e=>patchItem(i,{text:e.target.value})}/>{b.kind==='BOARD'&&<select aria-label="상태" value={i.status} onChange={e=>patchItem(i,{status:e.target.value as BlockItem['status']})}>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>}{b.kind==='TIMELINE'&&<input aria-label="날짜" type="date" max="9999-12-31" value={i.date} onChange={e=>patchItem(i,{date:e.target.value})}/>}{b.kind==='CHART'&&<input aria-label="수치" type="number" min={-1e12} max={1e12} step="any" value={i.value} onChange={e=>patchItem(i,{value:numberValue(e.target.value,i.value)})}/>}{b.kind==='TOGGLE'&&<textarea aria-label="접기 내용" maxLength={20000} value={i.detail} onChange={e=>patchItem(i,{detail:e.target.value})}/>}<button type="button" title="항목 삭제" aria-label={i.text+' 삭제'} onClick={()=>remove(i)}>−</button></div>;
 const itemView=(i:BlockItem,index:number)=><div key={i.id} className="tp-block-list-row">{b.kind==='CHECKLIST'?<label className="tp-block-check"><input type="checkbox" checked={i.done} onChange={e=>patchItem(i,{done:e.target.checked})}/><span style={{textDecoration:i.done?'line-through':undefined}}>{i.text}</span></label>:b.kind==='TOGGLE'?<details><summary>{i.text}</summary><p>{i.detail||'내용 없음'}</p></details>:<><span className="tp-muted">{b.kind==='NUMBERED'?index+1+'.':'•'}</span><span>{i.text}</span></>}{editing&&itemEditor(i)}</div>;
 const href=b.kind==='BOOKMARK'?safeBookmark(b.detail):null;
 const remaining=daysUntil(b.date);
 const percent=progressPercent(b.value,b.target);
 const max=Math.max(1,...b.items.map(i=>Math.abs(i.value)));
 return <div className="tp-block">
  <div className="tp-block-tools"><small>{catalog.label}</small><button type="button" onClick={()=>setEditing(v=>!v)} aria-pressed={editing}>{editing?'편집 닫기':'편집'}</button></div>
  {lists?<>
   {b.kind==='BOARD'?<div className="tp-block-board">{statuses.map(([status,label])=><section key={status}><strong>{label} · {b.items.filter(i=>i.status===status).length}</strong>{b.items.filter(i=>i.status===status).map(i=><div className="tp-block-board-card" key={i.id}><span>{i.text}</span><select aria-label={i.text+' 상태'} value={i.status} onChange={e=>patchItem(i,{status:e.target.value as BlockItem['status']})}>{statuses.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>{editing&&itemEditor(i)}</div>)}</section>)}</div>:b.kind==='TIMELINE'?<div className="tp-block-timeline">{[...b.items].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')).map(i=><div key={i.id} className="tp-block-list-row"><small>{i.date||'날짜 미지정'}</small><strong>{i.text}</strong>{editing&&itemEditor(i)}</div>)}</div>:b.kind==='CHART'?<div className="tp-block-chart">{b.items.map(i=><div key={i.id}><div className="tp-block-chart-label"><span>{i.text}</span><strong>{i.value.toLocaleString()}</strong></div><div className="tp-block-bar-track"><div className={i.value<0?'negative':''} style={{width:Math.abs(i.value)/max*100+'%'}}/></div>{editing&&itemEditor(i)}</div>)}</div>:<div className="tp-block-list">{b.items.map(itemView)}</div>}
   {!b.items.length&&<p className="tp-muted">아래에서 첫 항목을 추가하세요.</p>}
   {b.kind==='CHECKLIST'&&<small>{b.items.filter(i=>i.done).length} / {b.items.length} 완료</small>}
   <form className="tp-inline tp-block-add" onSubmit={add}><input aria-label="새 항목" maxLength={2000} placeholder="새 항목" value={newText} onChange={e=>setNewText(e.target.value)}/><button type="submit" disabled={!newText.trim()||b.items.length>=500}>＋ 추가</button></form>
  </>:<>
   {b.kind==='TEXT'&&<div className="tp-block-text">{b.text||'편집을 눌러 기록하세요.'}</div>}
   {b.kind==='HEADING'&&<h2 className="tp-block-heading">{b.text||'제목'}</h2>}
   {b.kind==='QUOTE'&&<blockquote className="tp-block-quote">{b.text||'인용문'}{b.detail&&<small>— {b.detail}</small>}</blockquote>}
   {b.kind==='CALLOUT'&&<div className="tp-block-callout"><strong>!</strong><span>{b.text||'중요한 기록'}</span></div>}
   {b.kind==='CODE'&&<div className="tp-block-code"><small>{b.detail||'코드'}</small><pre><code>{b.text||'// 코드를 입력하세요.'}</code></pre></div>}
   {b.kind==='BOOKMARK'&&<div className="tp-block-bookmark">{href?<a href={href} target="_blank" rel="noopener noreferrer">{b.text||href} ↗</a>:<strong>{b.text||'웹 주소를 입력하세요.'}</strong>}<small>{href||'HTTP 또는 HTTPS 주소만 열 수 있습니다.'}</small></div>}
   {b.kind==='DIVIDER'&&<div className="tp-block-divider"><span/>{b.text&&<small>{b.text}</small>}<span/></div>}
   {b.kind==='NUMBER'&&<div className="tp-block-metric"><small>{b.text||'숫자 지표'}</small><strong>{b.value.toLocaleString()} <small>{b.detail}</small></strong></div>}
   {b.kind==='PROGRESS'&&<div className="tp-block-progress"><div className="tp-block-chart-label"><strong>{b.text||'진행률'}</strong><strong>{Math.round(percent)}%</strong></div><div className="tp-block-bar-track"><div style={{width:percent+'%'}}/></div><small>{b.value.toLocaleString()} / {b.target.toLocaleString()}</small></div>}
   {b.kind==='COUNTDOWN'&&<div className="tp-block-metric"><small>{b.text||'목표 날짜'}</small><strong>{remaining===null?'—':remaining===0?'D-Day':remaining>0?'D-'+remaining:'D+'+Math.abs(remaining)}</strong><small>{b.date||'날짜 미지정'}</small></div>}
   {editing&&<div className="tp-block-form">{textField(b.kind==='CODE'?'코드':b.kind==='DIVIDER'?'구분선 제목':'내용','text',['TEXT','QUOTE','CALLOUT','CODE'].includes(b.kind))}{['QUOTE','CODE','BOOKMARK','NUMBER'].includes(b.kind)&&textField(b.kind==='QUOTE'?'출처':b.kind==='CODE'?'언어':b.kind==='BOOKMARK'?'웹 주소':'단위','detail')}{['NUMBER','PROGRESS'].includes(b.kind)&&number('현재 값','value')}{b.kind==='PROGRESS'&&number('목표 값','target')}{b.kind==='COUNTDOWN'&&<label>목표 날짜<input type="date" max="9999-12-31" value={b.date} onChange={e=>patch({date:e.target.value})}/></label>}</div>}
  </>}
 </div>;
}
