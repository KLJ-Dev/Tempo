import { E, I } from './dom.js';
import { fields } from './templateTools.js';
import { columnDesign, columnHeader, cellAttrs } from './columnDesign.js';

// Local prototype: identity is independent of display name and array position.
export function ensureIdentity(c) {
  c.dataUid ??= crypto.randomUUID();
  if (c.kind === 'databox') {
    c.rowIds ??= [];
    c.rows.forEach((_, i) => { c.rowIds[i] ??= crypto.randomUUID(); });
  }
  if (c.kind === 'calendar') {
    c.eventIds ??= {};
    for (const key of Object.keys(c.events)) c.eventIds[key] ??= crypto.randomUUID();
  }
}
const empty = (error = '') => ({fields: [], rows: [], error});
const sourceOf = (cards, connection) => cards.find(c => c.dataUid && c.dataUid === connection?.sourceUid);
export function dataset(cards, c, seen = new Set()) {
  if (!c) return empty('원본 템플릿이 없습니다.');
  if (seen.has(c)) return empty('순환 연결은 지원하지 않습니다.');
  if (c.kind === 'calendar') {
    return {
      fields: [{id:'date',name:'날짜'}, {id:'memo',name:'메모 내용'}],
      rows: Object.entries(c.events).filter(([, value]) => String(value).trim()).sort(([a],[b]) => {
        const toDate = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y,m,d).getTime(); };
        return toDate(a) - toDate(b);
      }).map(([key, memo]) => {
        const [y,m,d] = key.split('-').map(Number);
        return {id: c.eventIds?.[key] ?? 'preview:' + key, values: {date: [y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-'), memo}};
      })
    };
  }
  if (c.kind !== 'databox') return empty('지원하지 않는 원본입니다.');
  if (!c.connection) {
    const columns = fields(c).map((name,i) => ({id:'col:'+i,name}));
    return {fields: [{id:'completed',name:'완료 여부'}, ...columns], rows: c.rows.map((row,i) => ({
      id: c.rowIds?.[i] ?? 'preview:'+i,
      values: Object.fromEntries([['completed',row[0]?'완료':'미완료'], ...columns.map((col,j) => [col.id,row[j+1]??''])])
    }))};
  }
  const link = c.connection;
  const upstream = dataset(cards, sourceOf(cards, link), new Set([...seen,c]));
  if (upstream.error) return upstream;
  const result=project(upstream, link);
  if(c.columnsLocked!==true||!Array.isArray(c.lockedFields))return result;
  return {fields:c.lockedFields,rows:result.rows.map(r=>({id:r.id,values:Object.fromEntries(c.lockedFields.map(field=>[field.id,r.values[field.id]??'']))}))};
}
export function project(upstream, link) {
  const columns = upstream.fields.filter(field => link.fields[field.id]?.visible).map(field => ({
    id: field.id, name: link.keepNames ? field.name : (link.fields[field.id].alias?.trim() || field.name)
  }));
  const extras = link.extra.map(x => ({id:'extra:'+x.id,name:x.name.trim() || '추가 열'}));
  return {fields:[...columns,...extras], rows:upstream.rows.map(row => ({
    id:row.id, values:Object.fromEntries([...columns.map(f=>[f.id,row.values[f.id]??'']), ...link.extra.map(x=>['extra:'+x.id,x.values?.[row.id]??''])])
  }))};
}
export function validSource(cards, target, source) {
  if (!source || source === target || !['calendar','databox'].includes(source.kind)) return false;
  const seen = new Set([target]);
  let current = source;
  while (current) {
    if (seen.has(current)) return false;
    seen.add(current);
    if (!current.connection) return true;
    current = sourceOf(cards,current.connection);
  }
  return false;
}
export function createDraft(cards,c) {
  const link = c.connection;
  const source = sourceOf(cards,link);
  return {sourceId:source?.id ?? (link ? 'missing' : ''), keepNames:link?.keepNames ?? true, fields:JSON.parse(JSON.stringify(link?.fields ?? {})), extra:JSON.parse(JSON.stringify(link?.extra ?? []))};
}
export function chooseSource(cards,c,draft,id) {
  if (!id) return {sourceId:'',keepNames:true,fields:{},extra:[]};
  const source = cards.find(x=>x.id===id);
  if (!validSource(cards,c,source)) return draft;
  const data = dataset(cards,source);
  return {sourceId:id,keepNames:true,fields:Object.fromEntries(data.fields.map(f=>[f.id,{visible:true,alias:f.name}])),extra:[]};
}
export function saveConnection(cards,c,draft) {
  if (!draft.sourceId) { delete c.connection; return; }
  if (draft.sourceId === 'missing') return;
  const source = cards.find(x=>x.id===draft.sourceId);
  if (!validSource(cards,c,source)) throw new Error('연결할 수 없는 원본입니다.');
  ensureIdentity(source);
  // All records referenced through a chain already have identities at their root.
  c.connection = {sourceUid:source.dataUid,keepNames:draft.keepNames,fields:draft.fields,extra:draft.extra};
}
const esc = E;
function previewTable(data) {
  if (data.error) return '<p>'+esc(data.error)+'</p>';
  if (!data.fields.length) return '<p>출력할 열을 선택하세요.</p>';
  return '<table class="connectionTable"><thead><tr>'+data.fields.map(f=>'<th>'+esc(f.name)+'</th>').join('')+'</tr></thead><tbody>'+data.rows.slice(0,10).map(r=>'<tr>'+data.fields.map(f=>'<td>'+esc(r.values[f.id])+'</td>').join('')+'</tr>').join('')+'</tbody></table><small>'+data.rows.length+'개 원본 데이터</small>';
}
export function connectionPreview(cards,draft) {
  const source=cards.find(x=>x.id===draft.sourceId);
  return source ? previewTable(project(dataset(cards,source),draft)) : '<p>원본 템플릿을 선택하세요.</p>';
}
export function connectionHTML(cards,c,draft) {
  const source=cards.find(x=>x.id===draft.sourceId);
  const data=dataset(cards,source);
  const options=cards.filter(x=>validSource(cards,c,x));
  const selected=id=>draft.sourceId===id?'selected':'';
  const row=(f,i)=> {
    const rule=draft.fields[f.id]??{visible:false,alias:f.name};
    return '<tr><td><input type="checkbox" data-link-visible="'+i+'" aria-label="'+esc(f.name)+' 출력" '+(rule.visible?'checked':'')+'></td><td>'+esc(f.name)+'</td><td><input data-link-alias="'+i+'" aria-label="'+esc(f.name)+' 출력 이름" maxlength="80" value="'+esc(draft.keepNames?f.name:rule.alias??f.name)+'" '+(draft.keepNames||!rule.visible?'disabled':'')+'></td><td></td></tr>';
  };
  return '<label>원본 템플릿<select id="linkSource"><option value="">연결 안 함</option>'+(draft.sourceId==='missing'?'<option selected value="missing" disabled>원본 없음</option>':'')+options.map(x=>'<option value="'+esc(x.id)+'" '+selected(x.id)+'>'+esc(x.title || x.kind)+'</option>').join('')+'</select></label>'+
  (source ? '<label class="linkKeep"><input type="checkbox" id="linkKeepNames" '+(draft.keepNames?'checked':'')+'> 원본 이름 유지</label>'+
    '<div class="connectionScroll"><table class="connectionTable"><thead><tr><th>출력</th><th>열 이름</th><th>출력 이름</th><th><button type="button" class="flat" data-act="linkAddColumn" aria-label="열 추가" title="열 추가">+</button></th></tr></thead><tbody>'+
    data.fields.map(row).join('')+draft.extra.map((x,i)=>'<tr><td>✓</td><td>추가 열</td><td><input data-link-extra="'+i+'" aria-label="추가 열 이름" maxlength="80" value="'+esc(x.name)+'"></td><td><button class="flat" data-act="linkRemoveColumn" data-index="'+i+'" aria-label="추가 열 삭제">−</button></td></tr>').join('')+'</tbody></table></div>'+
    '<details><summary>조건식 설정</summary><p>상세 설계 예정</p></details><details open><summary>출력 미리보기</summary><div id="linkPreview" class="connectionScroll">'+connectionPreview(cards,draft)+'</div></details>' : '');
}
export function linkedHTML(cards,c,editing) {
  const data=dataset(cards,c);
  if (data.error) return '<p class="linkEmpty">'+esc(data.error)+'</p>';
  const structureEditing=editing&&c.columnsLocked!==true;
  const extraIds = new Set(c.connection.extra.map(x=>'extra:'+x.id));
  const widths=data.fields.map(f=>columnDesign(c,f.id).width??120);
  const total=widths.reduce((a,b)=>a+b,0)+(structureEditing?32:0);
  const cols='<colgroup>'+data.fields.map((f,i)=>'<col data-db-track="'+esc(f.id)+'" style="width:'+widths[i]+'px">').join('')+(structureEditing?'<col style="width:32px">':'')+'</colgroup>';
  const head=data.fields.map(f=>'<th>'+columnHeader(f.id,'<span class="dbColTitle">'+esc(f.name)+'</span>',structureEditing)+'</th>').join('');
  const body=data.rows.map(row=>'<tr>'+data.fields.map(f=>{
    const s=columnDesign(c,f.id),value=esc(row.values[f.id]),attrs='maxlength="200" aria-label="'+esc(f.name)+'" data-link-cell="'+esc(f.id.slice(6))+'" data-link-row="'+esc(row.id)+'" style="text-align:'+s.align+'"';
    return '<td '+cellAttrs(f.id,s)+'>'+(extraIds.has(f.id)&&editing?(s.wrap?'<textarea rows="2" '+attrs+'>'+value+'</textarea>':'<input '+attrs+' value="'+value+'">'):'<span>'+value+'</span>')+'</td>';
  }).join('')+(structureEditing?'<td></td>':'')+'</tr>').join('');
  return '<div class="connectionScroll"><table class="connectionTable linkedTable dbSizedTable" style="width:'+total+'px;min-width:'+total+'px">'+cols+'<thead><tr>'+head+(structureEditing?'<th><button class="rowAdd" data-act="edit" aria-label="열 설정 및 추가" title="열 설정 및 추가">'+I('plus',16)+'</button></th>':'')+'</tr></thead><tbody>'+body+'</tbody></table></div>'+(data.fields.length&&data.rows.length?'':'<p class="linkEmpty">'+(data.fields.length?'표시할 행이 없습니다.':'출력할 열을 선택하세요.')+'</p>');
}
