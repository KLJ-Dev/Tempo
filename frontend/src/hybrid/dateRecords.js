// Date-only operations for a calendar and the templates explicitly bound to its day.
const dateParts = value => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value??''))return null;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value?value.split('-').map(Number):null;
};
const eventKey=date=>{const [y,m,d]=dateParts(date);return [y,m-1,d].join('-');};
const rowsAt=(card,date)=>card.rows.map((row,index)=>({row,index})).filter(({index})=>card.rowDates?.[index]===date);
function count(card,date){
  if(card.kind==='calendar')return card.events?.[eventKey(date)]?1:0;
  if(card.kind==='textbox')return card.dailyNotes?.[date]?1:0;
  return rowsAt(card,date).length;
}
export function dateRecords(cards,calendarId,date){
  if(!dateParts(date)||!cards.some(c=>c.kind==='calendar'&&c.id===calendarId))return [];
  return cards.filter(c=>c.id===calendarId||c.calendarId===calendarId&&c.dateView?.mode==='day'&&
    ((c.kind==='databox'&&!c.connection&&Array.isArray(c.rows))||c.kind==='textbox'))
    .map(c=>({id:c.id,title:c.kind==='calendar'?'캘린더 메모':c.boxName||c.title||'메모',count:count(c,date)}))
    .filter(c=>c.count>0);
}
const combine=(a,b)=>[a,b].filter(Boolean).join('\n\n');
export function planDateRecords(cards,{calendarId,source,target,ids,mode,merge=false}){
  if(!['copy','move','delete'].includes(mode)||!dateParts(source))throw Error('원본 날짜가 올바르지 않습니다.');
  if(mode!=='delete'&&(!dateParts(target)||target===source))throw Error('다른 대상 날짜를 선택하세요.');
  const available=dateRecords(cards,calendarId,source),selected=new Set(ids);
  if(!selected.size||[...selected].some(id=>!available.some(x=>x.id===id)))throw Error('처리할 메모를 선택하세요.');
  const originals=cards.filter(c=>selected.has(c.id));
  if(mode!=='delete'&&!merge&&originals.some(c=>count(c,target)>0))throw Error('대상 날짜에 기록이 있습니다. 기존 메모에 추가를 선택하세요.');
  // Validate before cloning. All changes are applied as one undoable operation.
  const result=JSON.parse(JSON.stringify(cards));
  for(const c of result.filter(c=>selected.has(c.id))){
    if(c.kind==='calendar'){
      const from=eventKey(source),value=c.events[from];
      if(mode!=='delete'){
        const to=eventKey(target);
        c.events[to]=combine(c.events[to],value);
        if(c.eventIds&&!c.eventIds[to])c.eventIds[to]=mode==='move'&&c.eventIds[from]?c.eventIds[from]:crypto.randomUUID();
      }
      if(mode!=='copy'){delete c.events[from];if(c.eventIds)delete c.eventIds[from];}
    }else if(c.kind==='textbox'){
      if(mode!=='delete')c.dailyNotes[target]=combine(c.dailyNotes[target],c.dailyNotes[source]);
      if(mode!=='copy')delete c.dailyNotes[source];
    }else{
      const rows=rowsAt(c,source);
      if(mode==='move')for(const {index} of rows)c.rowDates[index]=target;
      if(mode==='copy')for(const {row} of rows){
        c.rows.push(JSON.parse(JSON.stringify(row)));c.rowDates[c.rows.length-1]=target;
        if(c.rowIds){while(c.rowIds.length<c.rows.length-1)c.rowIds.push(crypto.randomUUID());c.rowIds.push(crypto.randomUUID());}
      }
      if(mode==='delete')for(const {index} of rows.reverse()){c.rows.splice(index,1);c.rowDates.splice(index,1);c.rowIds?.splice(index,1);}
    }
  }
  return result;
}
