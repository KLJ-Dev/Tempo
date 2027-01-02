import { csrf } from '../authApi.ts';
import { formDoc,toFlow,copy } from './documents.js';
import { migrateCanvas } from './templateCanvas.js';
import { fields } from './templateTools.js';
import { ensureIdentity } from './dataConnection.js';

// 기존 화면의 논리 좌표와 데이터 원본을 서버 DTO로 나눈다. 로컬 샘플은 생성하지 않는다.
export function blankMoment(name, settings={}) {
  const doc = migrateCanvas(toFlow(formDoc(name,0,false)));
  doc.zoom = settings.defaultZoom || 100;
  return doc;
}
function dateToIso(key) {
  const [y,m,d] = key.split('-').map(Number);
  return [y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
}
function isoToDateKey(value) {
  const [y,m,d] = value.split('-').map(Number);
  return [y,m-1,d].join('-');
}
export function encodeMoment(doc, revision) {
  const layout = copy(doc);
  delete layout.cards;
  delete layout.chapterName;
  const templates = [];
  for (const card of doc.cards) {
    if (card.kind !== 'calendar' && card.kind !== 'databox') throw new Error('현재 서버 저장은 Calendar와 DataBox만 지원합니다.');
    ensureIdentity(card);
    const settings = copy(card);
    for (const key of ['id','kind','placement','events','eventIds','rows','columns','rowIds','rowDates']) delete settings[key];
    const entries = [], columns = [], rows = [];
    if (card.kind === 'calendar') {
      for (const key of Object.keys(card.events)) {
        entries.push({date:dateToIso(key),id:card.eventIds[key],memo:card.events[key]});
      }
    } else {
      for (const name of fields(card)) columns.push(name);
      for (let i=0;i<card.rows.length;i++) {
        rows.push({id:card.rowIds[i],date:card.rowDates?.[i] || null,values:JSON.stringify(card.rows[i])});
      }
    }
    const p=card.placement;
    templates.push({id:card.id,type:card.kind,x:p.x,y:p.y,width:p.w,height:p.h,settings:JSON.stringify(settings),entries,columns,rows});
  }
  return {revision,layout:JSON.stringify(layout),templates};
}
export function decodeMoment(response,name,settings) {
  if (!Number.isInteger(response.revision) || !Array.isArray(response.templates)) throw new Error('Moment 응답 형식 오류');
  const doc={...blankMoment(name,settings),...JSON.parse(response.layout),cards:[]};
  for (const t of response.templates) {
    const card={...JSON.parse(t.settings),id:t.id,kind:t.type,placement:{x:t.x,y:t.y,w:t.width,h:t.height}};
    if (t.type==='calendar') {
      card.events={};card.eventIds={};
      for (const entry of t.entries) {
        const key=isoToDateKey(entry.date);
        card.events[key]=entry.memo;card.eventIds[key]=entry.id;
      }
    } else if (t.type==='databox') {
      card.columns=t.columns;card.rows=[];card.rowIds=[];card.rowDates=[];
      for (const row of t.rows) {
        card.rows.push(JSON.parse(row.values));card.rowIds.push(row.id);card.rowDates.push(row.date);
      }
    } else throw new Error('지원하지 않는 서버 템플릿');
    doc.cards.push(card);
  }
  return doc;
}
export async function requestWorkspace(path,method='GET',body) {
  const headers={};
  if(method!=='GET'){
    const token=await csrf();
    headers[token.headerName]=token.token;
    headers['Content-Type']='application/json';
  }
  const options={method,headers,credentials:'same-origin',cache:'no-store'};
  if(body!==undefined)options.body=JSON.stringify(body);
  const response=await fetch(path,options);
  if(!response.ok){
    const messages={401:'로그인 세션이 만료되었습니다.',403:'보안 검증에 실패했습니다.',404:'항목을 찾을 수 없습니다.',409:'하위 항목이 존재하거나 다른 기기에서 변경되었습니다. 새로고침 전에 미저장 내용을 확인하세요.',400:'입력 또는 저장 데이터 형식을 확인해 주세요.'};
    throw new Error(messages[response.status] || '서버 연결에 실패했습니다.');
  }
  if(response.status===204)return null;
  if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('서버 응답 형식 오류');
  return response.json();
}
export function mapExplorer(items,oldChapters,settings) {
  if(!Array.isArray(items))throw new Error('탐색기 응답 형식 오류');
  const chapters=[],folders=[];
  const ids=new Set();
  for(const item of items){
    if(typeof item.id!=='string'||typeof item.name!=='string'||!Number.isInteger(item.sortOrder)||ids.has(item.id))throw new Error('탐색기 항목 형식 오류');
    ids.add(item.id);
    if(item.type==='MOMENT'){
      const existing=oldChapters.find(function(c){return c.explorerId===item.id;});
      chapters.push({name:item.name,explorerId:item.id,folderId:item.parentId,explorerOrder:item.sortOrder,doc:existing?.doc || blankMoment(item.name,settings)});
    }else if(item.type==='CHAPTER'||item.type==='FOLDER'){
      folders.push({id:item.id,name:item.name,parentId:item.parentId,explorerOrder:item.sortOrder,collection:item.type==='CHAPTER'});
    }else throw new Error('탐색기 유형 오류');
  }
  return {chapters,folders};
}

// 로그인 직후 설정·탐색기와 각 Moment의 저장 내용을 조회한다. 오류를 빈 데이터로 숨기지 않는다.
export async function loadWorkspace() {
  const settings=await requestWorkspace('/api/workspace/settings');
  const pref=await requestWorkspace('/api/workspace/preferences');
  const items=await requestWorkspace('/api/explorer');
  const result=mapExplorer(items,[],settings);
  const revisions=new Map();
  for(const chapter of result.chapters){
    const data=await requestWorkspace('/api/workspace/moments/'+encodeURIComponent(chapter.explorerId));
    chapter.doc=decodeMoment(data,chapter.name,settings);
    revisions.set(chapter.explorerId,data.revision);
  }
  return {...result,settings,preferences:JSON.parse(pref.preferences),revisions};
}
