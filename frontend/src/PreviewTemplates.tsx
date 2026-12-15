import { useEffect, useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { id, isBlankRow, dataBoxFormat, selectDataBoxFormat, IMAGE_MIME, MAX_IMAGE_BYTES, validImage, type PreviewContent, type TemplateInstance, type DataColumn, type DataRow, type ColumnDisplay } from './workspaceModel';
import { AnchoredPopover } from './AnchoredPopover';
type Props = { template: TemplateInstance; data: PreviewContent; onChange: (next: PreviewContent) => void };
const dateKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function PreviewCalendar({template,data,onChange}:Props) {
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [selected,setSelected]=useState(()=>dateKey(new Date()));
 const [text,setText]=useState('');
 const [editing,setEditing]=useState<string|null>(null);
 const [manage,setManage]=useState(false);
 const showMemos=template.settings.showSelectedMemos!==false;
 const selectedMemos=data.events.filter(v=>v.date===selected);
 const offset=template.settings.weekStart==='SUNDAY'?0:1;
 const labels=offset===0?['일','월','화','수','목','금','토']:['월','화','수','목','금','토','일'];
 const start=(month.getDay()-offset+7)%7;
 const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const cells=Array.from({length:Math.ceil((start+days)/7)*7},(_,i)=>new Date(month.getFullYear(),month.getMonth(),i-start+1));
 const move=(delta:number)=>{const next=new Date(month.getFullYear(),month.getMonth()+delta,1);choose(next);setManage(false)};
 const choose=(date:Date)=>{setSelected(dateKey(date));setEditing(null);setText('');if(date.getMonth()!==month.getMonth()||date.getFullYear()!==month.getFullYear())setMonth(new Date(date.getFullYear(),date.getMonth(),1))};
 const save=(e:FormEvent)=>{e.preventDefault();const value=text.trim();if(!value)return;onChange({...data,events:editing?data.events.map(v=>v.id===editing?{...v,text:value,date:selected}:v):[...data.events,{id:id(),date:selected,text:value}]});setText('');setEditing(null)};
 const editor=<div className="tp-event-list"><strong>{selected}</strong>{selectedMemos.map(v=><div className="tp-event" key={v.id}><span>{v.text}</span><button type="button" onClick={()=>{setEditing(v.id);setText(v.text)}}>수정</button><button type="button" onClick={()=>{onChange({...data,events:data.events.filter(e=>e.id!==v.id)});if(editing===v.id){setEditing(null);setText('')}}}>삭제</button></div>)}<form className="tp-inline" onSubmit={save}><input aria-label="일정 내용" maxLength={250} value={text} placeholder="일정 또는 메모" onChange={e=>setText(e.target.value)}/><button className="tp-primary" type="submit" disabled={!text.trim()}>{editing?'저장':'추가'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setText('')}}>취소</button>}</form></div>;
 return <div className="tp-calendar">
  <div className="tp-calendar-head"><button type="button" aria-label="이전 달" onClick={()=>move(-1)}>‹</button><strong>{month.getFullYear()}년 {month.getMonth()+1}월</strong><button type="button" aria-label="다음 달" onClick={()=>move(1)}>›</button><button type="button" onClick={()=>{choose(new Date());setManage(false)}}>오늘</button></div>
  <div className="tp-calendar-grid">{labels.map(d=><span className="tp-weekday" key={d}>{d}</span>)}{cells.map(d=>{
    const key=dateKey(d),events=data.events.filter(v=>v.date===key), cls='tp-day'+(d.getMonth()!==month.getMonth()?' outside':'')+(key===selected?' selected':'')+(key===dateKey(new Date())?' today':'');
    const label=key+' 일정 '+events.length+'개', content=<><span>{d.getDate()}</span>{events.length>0&&<span className="tp-memo-dot" aria-hidden="true"/>}</>;
    return showMemos?<button type="button" className={cls} key={key} aria-label={label} aria-pressed={key===selected} onClick={()=>{choose(d);setManage(false)}}>{content}</button>:<AnchoredPopover key={key} triggerClassName={cls} label={label} icon={content} open={manage&&key===selected} onToggle={()=>{choose(d);setManage(!(manage&&key===selected))}} onClose={()=>setManage(false)} title="날짜 메모">{editor}</AnchoredPopover>
  })}</div>
  {showMemos&&<section className="tp-calendar-memos" aria-label="선택 날짜 메모"><div className="tp-memo-head"><strong>{Number(selected.slice(5,7))}월 {Number(selected.slice(8))}일</strong><span>메모 {selectedMemos.length}개</span><AnchoredPopover triggerClassName="tp-memo-edit" label="메모 수정" icon="메모 수정" open={manage} onToggle={()=>setManage(!manage)} onClose={()=>setManage(false)} title="날짜 메모">{editor}</AnchoredPopover></div><div className="tp-memo-list">{selectedMemos.length?selectedMemos.map(v=><div className="tp-memo-card" key={v.id}>{v.text}</div>):<p className="tp-muted">등록된 메모가 없습니다.</p>}</div></section>}
 </div>;
}
function emptyValue():string {return ''}
export function PreviewDataBox(props:Props) {
 const {data,onChange}=props;
 const [open,setOpen]=useState(false);
 const format=dataBoxFormat(data);
 const choose=(kind:'TABLE'|'IMAGE')=>{onChange(selectDataBoxFormat(data,kind));setOpen(false)};
 if(format==='TABLE')return <TableDataBox {...props}/>;
 if(format==='IMAGE')return <ImageDataBox {...props}/>;
 return <div className="tp-databox-empty" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false)}}}>
  <div className="tp-format-anchor"><button type="button" className="tp-format-plus" aria-label="DataBox 양식 추가" title="양식 추가" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>+</button>
  {open&&<div className="tp-format-popup" role="group" aria-label="DataBox 양식 선택"><strong>어떤 양식으로 채울까요?</strong><button type="button" onClick={()=>choose('IMAGE')}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m4 18 6-6 4 4 3-3 4 4"/></svg><span>이미지<small>사진 및 이미지 기록</small></span></button><button type="button" onClick={()=>choose('TABLE')}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M10 4v16M3 15h18"/></svg><span>테이블<small>행과 열로 구성된 데이터</small></span></button><button type="button" className="tp-format-cancel" onClick={()=>setOpen(false)}>취소</button></div>}</div>
  {!open&&<small>양식 추가</small>}
 </div>;
}
function ImageDataBox({data,onChange}:Props) {
 const input=useRef<HTMLInputElement>(null);
 const reader=useRef<FileReader|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>()=>{if(reader.current?.readyState===FileReader.LOADING)reader.current.abort()},[]);
 const upload=(e:ChangeEvent<HTMLInputElement>)=>{
  const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file||busy)return;
  setMessage('');
  if(!(IMAGE_MIME as readonly string[]).includes(file.type)){setMessage('PNG, JPEG, WebP, GIF 이미지만 사용할 수 있습니다.');return}
  if(file.size>MAX_IMAGE_BYTES||!file.size){setMessage('이미지는 1MB 이하의 파일만 사용할 수 있습니다.');return}
  if(data.image&&!window.confirm('현재 이미지를 교체할까요?'))return;
  const task=new FileReader();reader.current=task;setBusy(true);
  task.onerror=()=>{setMessage('이미지를 읽지 못했습니다.');setBusy(false)};
  task.onload=()=>{const image={name:file.name.slice(0,255),src:typeof task.result==='string'?task.result:''};if(!validImage(image)){setMessage('이미지 형식이 올바르지 않습니다.');setBusy(false);return}
   const probe=new Image();probe.onload=()=>{if(reader.current!==task)return;onChange({...data,image});setBusy(false)};probe.onerror=()=>{if(reader.current!==task)return;setMessage('이미지를 표시할 수 없습니다.');setBusy(false)};probe.src=image.src;
  };
  task.readAsDataURL(file);
 };
 useEffect(()=>()=>{reader.current=null},[]);
 return <div className="tp-imagebox"><input ref={input} type="file" accept={IMAGE_MIME.join(',')} hidden onChange={upload}/>{data.image?<><div className="tp-image-frame"><img src={data.image.src} alt={data.image.name}/></div><div className="tp-box-toolbar"><button type="button" disabled={busy} onClick={()=>input.current?.click()}>이미지 교체</button><button type="button" aria-label="이미지 삭제" title="삭제" disabled={busy} onClick={()=>{if(window.confirm('이미지를 삭제할까요?')){onChange({...data,image:undefined});setMessage('')}}}>−</button><small>{data.image.name}</small></div></>:<div className="tp-image-empty"><button type="button" className="tp-format-plus" disabled={busy} aria-label="이미지 파일 선택" onClick={()=>input.current?.click()}>+</button><small>{busy?'이미지 읽는 중':'이미지 선택'}</small><small>PNG · JPEG · WebP · GIF / 1MB 이하</small><button type="button" className="tp-image-back" disabled={busy} onClick={()=>onChange({...data,format:'EMPTY',image:undefined})}>양식 다시 선택</button></div>}{message&&<p className="tp-muted" role="alert">{message}</p>}</div>;
}
const colWidth=(v:unknown)=>Math.max(60,Math.min(600,Math.round(Number(v)||120)));
function ColumnDetails({col,rows,onApply,onReset}:{col:DataColumn;rows:DataRow[];onApply:(name:string,display:ColumnDisplay)=>void;onReset:()=>void}){
 const [name,setName]=useState(col.name);
 const [width,setWidth]=useState(String(colWidth(col.display?.width)));
 const [align,setAlign]=useState<ColumnDisplay['align']>(col.display?.align??'left');
 const [wrap,setWrap]=useState(col.display?.wrap===true);
 const fit=()=>{const ctx=document.createElement('canvas').getContext('2d');if(ctx)ctx.font='12px '+getComputedStyle(document.body).fontFamily;let max=0;for(const v of [name,...rows.map(r=>r.values[col.id])])for(const line of String(v??'').split('\n'))max=Math.max(max,ctx?ctx.measureText(line).width:line.length*10);setWidth(String(colWidth(Math.ceil(max+38))))};
 return <div className="tp-editor tp-column-details"><label>열 이름<input value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label><label>열 너비 (px)<input type="number" min={60} max={600} value={width} onChange={e=>setWidth(e.target.value)}/></label><button type="button" onClick={fit}>내용에 맞춰 너비 조절</button><label>텍스트 정렬<select value={align} onChange={e=>setAlign(e.target.value as ColumnDisplay['align'])}><option value="left">왼쪽</option><option value="center">가운데</option><option value="right">오른쪽</option></select></label><label className="tp-check"><input type="checkbox" checked={wrap} onChange={e=>setWrap(e.target.checked)}/> 자동 줄바꿈</label><button type="button" onClick={onReset}>기본값 복원</button><button type="button" className="tp-primary" disabled={!name.trim()} onClick={()=>onApply(name.trim(),{width:colWidth(width),align,wrap})}>적용</button></div>;
}
function TableDataBox({template,data,onChange}:Props) {
 const [editMode,setEditing]=useState(false);
 const locked=data.columnsLocked===true;
 const editing=editMode&&!locked;
 const [sort,setSort]=useState<{key:string;asc:boolean}|null>(null);
 const [filter,setFilter]=useState('');
 const [selected,setSelected]=useState<string|null>(null);
 const [detail,setDetail]=useState<string|null>(null);
 const [previewWidth,setPreviewWidth]=useState<{key:string;width:number}|null>(null);
 const resize=useRef<{key:string;pointer:number;start:number;width:number;scale:number}|null>(null);
 const cols=data.columns;
 const widthOf=(col:DataColumn)=>previewWidth?.key===col.id?previewWidth.width:colWidth(col.display?.width);
 const selectCol=(key:string)=>{setSelected(key);setDetail(v=>v===key?v:null)};
 const setWidth=(col:DataColumn,w:number)=>patchColumn(col,{display:{width:colWidth(w),align:col.display?.align??'left',wrap:col.display?.wrap===true}});
 const hasBlank=data.rows.some(row=>isBlankRow(row,cols));
 const rows=data.rows.filter(row=>!filter.trim()||cols.some(c=>String(row.values[c.id]??'').toLowerCase().includes(filter.trim().toLowerCase())));
 if(sort){const key=sort.key;rows.sort((a,b)=>{const x=a.values[key]??'',y=b.values[key]??'';const v=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'ko',{numeric:true});return sort.asc?v:-v})}
 const patchColumn=(col:DataColumn,change:Partial<DataColumn>)=>{if(locked)return;if(change.type&&change.type!==col.type&&data.rows.some(r=>r.values[col.id]!==undefined&&r.values[col.id]!=='')){if(!window.confirm('열 타입을 변경하면 이 열의 기존 셀 값이 초기화됩니다. 계속하시겠습니까?'))return;onChange({...data,columns:cols.map(c=>c.id===col.id?{...c,...change}:c),rows:data.rows.map(r=>({...r,values:{...r.values,[col.id]:emptyValue()}}))});return}onChange({...data,columns:cols.map(c=>c.id===col.id?{...c,...change}:c)})};
 const removeColumn=(col:DataColumn)=>{if(locked)return;if(!window.confirm(col.name+' 열 및 해당 셀을 삭제할까요?'))return;onChange({...data,columns:cols.filter(c=>c.id!==col.id),rows:data.rows.map(r=>{const values={...r.values};delete values[col.id];return {...r,values}})});if(sort?.key===col.id)setSort(null)};
 const patchCell=(row:DataRow,col:DataColumn,value:string|number|boolean)=>onChange({...data,rows:data.rows.map(r=>r.id===row.id?{...r,values:{...r.values,[col.id]:value}}:r)});
 return <div className="tp-databox"><div className="tp-box-toolbar"><input aria-label="행 검색" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="행 검색"/><button type="button" onClick={()=>{setEditing(v=>!v);setSelected(null);setDetail(null)}} aria-pressed={editMode}>{editMode?'열 편집 닫기':'열 편집'}</button>{locked&&<span className="tp-lock-icon" role="img" aria-label="열 구조 잠김" title="열 구조 잠김">🔒</span>}{editMode&&<label className="tp-column-lock"><input type="checkbox" checked={locked} onChange={e=>{setSelected(null);setDetail(null);setPreviewWidth(null);resize.current=null;onChange({...data,columnsLocked:e.target.checked})}}/> 열 구조 잠금</label>}</div><div className="tp-table-scroll"><table className="tp-table tp-sized-table" style={{width:cols.reduce((n,c)=>n+widthOf(c),45),minWidth:cols.reduce((n,c)=>n+widthOf(c),45)}}><colgroup>{cols.map(c=><col key={c.id} style={{width:widthOf(c)}}/>)}<col style={{width:45}}/></colgroup><thead><tr>{template.settings.showHeader===false&&!editing?(cols.length>0?<th colSpan={cols.length} className="tp-hidden-column-labels"/>:null):cols.map(col=><th key={col.id} className={editing&&selected===col.id?"tp-col-selected":""} onClick={()=>{if(editing)selectCol(col.id)}} onFocusCapture={()=>{if(editing)selectCol(col.id)}}>{editing?<div className="tp-col-edit"><input aria-label="열 이름" value={col.name} maxLength={80} onChange={e=>patchColumn(col,{name:e.target.value})}/><select aria-label={col.name+' 타입'} value={col.type} onChange={e=>patchColumn(col,{type:e.target.value as DataColumn['type']})}>{(['TEXT','NUMBER','DATE','BOOLEAN'] as const).map(t=><option key={t}>{t}</option>)}</select><button type="button" aria-label={col.name+' 열 삭제'} title="삭제" onClick={()=>removeColumn(col)}>−</button>{selected===col.id&&<div className="tp-col-design-controls"><AnchoredPopover label={col.name+' 열 상세 설정'} icon="⋯" triggerClassName="tp-column-menu" title="열 상세 설정" open={detail===col.id} onToggle={()=>setDetail(v=>v===col.id?null:col.id)} onClose={()=>setDetail(null)}><ColumnDetails key={col.id} col={col} rows={data.rows} onApply={(name,display)=>{patchColumn(col,{name,display});setDetail(null)}} onReset={()=>{patchColumn(col,{display:undefined});setDetail(null)}}/></AnchoredPopover><button type="button" className="tp-column-handle" aria-label="열 너비 조절" title="열 너비 조절" onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();const rect=e.currentTarget.closest('th')?.getBoundingClientRect(),width=widthOf(col);resize.current={key:col.id,pointer:e.pointerId,start:e.clientX,width,scale:rect?rect.width/width:1};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=resize.current;if(d&&d.key===col.id&&d.pointer===e.pointerId)setPreviewWidth({key:col.id,width:colWidth(d.width+(e.clientX-d.start)/(d.scale||1))})}} onPointerUp={e=>{const d=resize.current;if(!d||d.pointer!==e.pointerId)return;resize.current=null;setPreviewWidth(null);setWidth(col,d.width+(e.clientX-d.start)/(d.scale||1))}} onPointerCancel={()=>{resize.current=null;setPreviewWidth(null)}} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();setWidth(col,widthOf(col)+(e.key==='ArrowLeft'?-10:10))}}}/></div>}</div>:<button type="button" onClick={()=>setSort(s=>({key:col.id,asc:s?.key===col.id?!s.asc:true}))}>{col.name||'이름 없음'} {sort?.key===col.id?(sort.asc?'↑':'↓'):''}</button>}</th>)}<th className="tp-edge-column">{!locked&&<button type="button" className="tp-edge-add" aria-label="열 추가" title="열 추가" onClick={()=>onChange({...data,columns:[...cols,{id:id(),name:'Column '+(cols.length+1),type:'TEXT'}]})}>+</button>}</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>{cols.map(col=><td key={col.id} className={editing&&selected===col.id?'tp-col-selected':''} style={{textAlign:col.display?.align??'left'}} onClick={()=>{if(editing)selectCol(col.id)}} onFocusCapture={()=>{if(editing)selectCol(col.id)}}>{col.type==='BOOLEAN'?<select aria-label={col.name} value={row.values[col.id]===true?'true':row.values[col.id]===false?'false':''} onChange={e=>patchCell(row,col,e.target.value===''?'':e.target.value==='true')}><option value="">—</option><option value="true">참</option><option value="false">거짓</option></select>:col.type==='TEXT'&&col.display?.wrap?<textarea className="tp-column-wrap" aria-label={col.name} rows={2} style={{textAlign:col.display.align}} value={String(row.values[col.id]??'')} onChange={e=>patchCell(row,col,e.target.value)}/>:<input style={{textAlign:col.display?.align??'left'}} aria-label={col.name} type={col.type==='NUMBER'?'number':col.type==='DATE'?'date':'text'} value={String(row.values[col.id]??'')} onChange={e=>patchCell(row,col,col.type==='NUMBER'&&e.target.value!==''?(Number.isFinite(e.target.valueAsNumber)?e.target.valueAsNumber:''):e.target.value)}/>}</td>)}<td><button type="button" aria-label="행 삭제" onClick={()=>{if(window.confirm('이 행을 삭제할까요?'))onChange({...data,rows:data.rows.filter(r=>r.id!==row.id)})}} title="삭제">−</button></td></tr>)}{rows.length===0&&<tr><td colSpan={cols.length+1} className="tp-empty">표시할 행이 없습니다.</td></tr>}</tbody><tfoot><tr><td colSpan={cols.length+1} className="tp-edge-row"><button type="button" className="tp-edge-add" aria-label="행 추가" disabled={!cols.length||hasBlank} title={hasBlank?'빈 행을 먼저 입력하세요.':'행 추가'} onClick={()=>{if(!cols.length||data.rows.some(row=>isBlankRow(row,cols)))return;setFilter('');onChange({...data,rows:[...data.rows,{id:id(),values:Object.fromEntries(cols.map(c=>[c.id,emptyValue()]))}]})}}>+</button></td></tr></tfoot></table></div><div className="tp-box-toolbar"><small>{rows.length} / {data.rows.length} 행</small></div></div>;
}

// Plain text is rendered by React, never interpreted as HTML.
export function PreviewTextBox({template,data,onChange}:Props) {
 return <textarea className="tp-textbox-input" aria-label={template.name+' 텍스트'} placeholder="기록하고 싶은 내용을 입력하세요." value={data.text??''} maxLength={20000} onChange={e=>onChange({...data,text:e.target.value})}/>;
}
