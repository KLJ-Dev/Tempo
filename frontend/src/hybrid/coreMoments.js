import { make } from './documents.js';
import { initialHeight } from './templateCanvas.js';
import { scheduleSeed } from './scheduleSeed.js';

export const CORE_REVISION = 2;
export const isoDate = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const dateNumber = s => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s??'')) return NaN;
  const d = new Date(s+'T00:00:00Z');
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s ? +d/86400000 : NaN;
};
export function dday(due, date) {
  const delta=dateNumber(due)-dateNumber(date);
  return Number.isFinite(delta)?delta===0?'D-DAY':delta>0?'D-'+delta:'D+'+(-delta):'';
}
export function visibleRows(c,date) {
  return c.rows.map((row,index)=>({row,index})).filter(({row,index})=>{
    if(c.dateView?.mode==='day')return c.rowDates?.[index]===date;
    if(c.dateView?.mode==='upcoming'){
      const due=row[c.dateView.dueField];
      return !Number.isFinite(dateNumber(due))||dateNumber(due)>dateNumber(date);
    }
    return true;
  });
}
export function addDateRow(c,date) {
  const blank=visibleRows(c,date).find(({row})=>row.slice(1).every(value=>!String(value??'').trim()));
  if(blank)return blank.index;
  const row=[false,...c.columns.map(()=>'')];
  const index=c.rows.push(row)-1;
  if(c.dateView?.mode==='day'){c.rowDates??=[];c.rowDates[index]=date;}
  return index;
}
const amount = value => {
  const s=String(value??'').trim().replaceAll(',','');
  return s===''?0:Number.isFinite(Number(s))?Number(s):NaN;
};
export function calculatedValue(c,row,field,date){
  if(c.calculatedFields?.[field]==='dday')return dday(row[c.dueField],date);
  if(c.calculatedFields?.[field]==='annual')return String(row[3]??'').trim()?(Number.isFinite(amount(row[3]))?String(amount(row[3])*12):'금액 오류'):'';
  return undefined;
}
export function summaryValues(c,cards,date){
  return (c.summaries??[]).map(rule=>{
    const value=rule.parts.reduce((total,part)=>{
      const source=cards.find(x=>x.id===part.card);
      if(!source||source.kind!=='databox')return NaN;
      return total+(part.sign??1)*source.rows.reduce((sum,row)=>sum+(part.match&&row[part.match.field]!==part.match.value?0:amount(calculatedValue(source,row,part.field,date)??row[part.field])),0);
    },0);
    return {label:rule.label,value:Number.isFinite(value)?value:null};
  });
}
// Daily notes share the selected calendar date without storing an active-date copy in text.
export function dailyNoteText(c,date){return c.dailyNotes?.[date]??'';}
export function setDailyNote(c,date,value){
  if(!Number.isFinite(dateNumber(date)))return;
  c.dailyNotes??={};
  if(value)c.dailyNotes[date]=value;else delete c.dailyNotes[date];
}
// One-time upgrade: preserve the old note contents and append only missing seed rows.
export function populateSchedule(chapter){
  if(chapter?.coreId!=='core-schedule')return chapter;
  const cards=chapter.doc.cards, find=title=>cards.find(c=>c.title===title);
  const addRows=(c,rows,date)=>{
    if(!c||c.kind!=='databox')return;
    if(c.dateView?.mode==='day')c.rowDates??=[];
    for(const values of rows){
      if(c.rows.some((old,i)=>old.slice(1).join('\u0000')===values.join('\u0000')&&(!date||c.rowDates?.[i]===date)))continue;
      const index=c.rows.push([false,...values])-1;
      if(date)c.rowDates[index]=date;
    }
  };
  addRows(find('Tasks'),scheduleSeed.tasks);
  addRows(find('Today'),scheduleSeed.today,scheduleSeed.date);
  addRows(find('Upcoming'),scheduleSeed.upcoming);
  const note=find('노트');
  if(note?.kind==='databox'){
    const notes={};
    note.rows.forEach((row,i)=>{
      const date=note.rowDates?.[i],value=String(row[1]??'');
      if(value&&Number.isFinite(dateNumber(date)))notes[date]=[notes[date],value].filter(Boolean).join('\n');
    });
    Object.assign(note,{kind:'textbox',boxName:'노트',text:'',textFormat:'text',dailyNotes:notes,commonStyle:{...note.commonStyle,showTitle:true}});
    delete note.rows;delete note.rowDates;delete note.columns;
  }
  if(note?.kind==='textbox'&&note.dateView?.mode==='day'){
    const old=dailyNoteText(note,scheduleSeed.date);
    if(!old.includes(scheduleSeed.note))setDailyNote(note,scheduleSeed.date,[old,scheduleSeed.note].filter(Boolean).join('\n\n'));
  }
  return chapter;
}
export function coreMoments(base=new Date()){
  const makeMoment=(id,name,build)=>{
    const cards=[];let y=0;
    const add=(kind,title,props={},x=0,w=24,h=0)=>{
      const c=Object.assign(make(kind,cards.length+1,0,0,100,h),{id:id+'-'+cards.length,title,custom:true},props);
      c.placement={x,y,w,h:initialHeight(c,w)};
      cards.push(c);return c;
    };
    const next=(...items)=>{y=Math.max(y,...items.map(c=>c.placement.y+c.placement.h))+2;};
    const heading=text=>next(add('markdown',text,{text:'## '+text}));
    const title=add('markdown',name,{text:'# '+name});next(title);
    const table=(name,columns,rows=[],props={},x=0,w=24)=>add('databox',name,{
      columns,rows:rows.map(r=>[false,...r]),hideCompletion:true,columnsLocked:true,
      columnDesign:Object.fromEntries(columns.map((name,i)=>['col:'+i,{align:/금액|잔액|상환예정액|월 환산액/.test(name)?'right':'left',wrap:/내용|비고|메모|기록/.test(name),...(/상태|중요도|D-Day/.test(name)?{width:65}:/기한|날짜/.test(name)?{width:100}:{})}])),
      ...props
    },x,w);
    build({add,next,heading,table});
    return {name,coreId:id,doc:{title:name,form:-1,canvasVersion:1,blockVersion:1,story:{id:'story',kind:'markdown',text:''},cards}};
  };
  const schedule=makeMoment('core-schedule','스케줄관리',({add,next,table})=>{
    const calendar=add('calendar','캘린더',{ym:[base.getFullYear(),base.getMonth()],events:{},dateSelector:true,showSelectedMemos:false});
    next(calendar);
    const tasks=table('Tasks',['상태','중요도','내용','기한','D-Day','비고'],[],{calendarId:calendar.id,dueField:4,calculatedFields:{5:'dday'}},0,13);
    const today=table('Today',['상태','중요도','내용','비고'],[],{dateView:{mode:'day'},calendarId:calendar.id,rowDates:[]},13,11);
    next(tasks,today);
    next(table('Upcoming',['중요도','내용','기한','D-Day','비고'],[],{dateView:{mode:'upcoming',dueField:3},calendarId:calendar.id,dueField:3,calculatedFields:{4:'dday'}}));
    next(add('textbox','노트',{boxName:'노트',text:'',textFormat:'text',commonStyle:{showTitle:true},dateView:{mode:'day'},calendarId:calendar.id,dailyNotes:{}}));
    next(table('실업급여',['내용','비고'],[]));
  });
  const finance=makeMoment('core-finance','자금관리',({add,next,heading,table})=>{
    const sum=(label,c,field)=>({label,parts:[{card:c.id,field}]});
    heading('소득');heading('실업급여');
    const benefit=table('수급 내역',['입금날짜','비고','금액']);benefit.summaries=[sum('수급 계',benefit,3)];next(benefit);
    const unpaid=table('미지급 급여 및 퇴직금 지급·정산 현황',['내용','비고','금액'],[['미지급 급여','',''],['퇴직금','','']]);
    unpaid.summaries=[sum('미지급 급여 및 퇴직금 계',unpaid,3)];next(unpaid);
    const settlement=table('정산내역',['입금날짜','비고','금액']);
    settlement.summaries=[sum('정산 계',settlement,3),{label:'정산 잔액',parts:[{card:unpaid.id,field:3},{card:settlement.id,field:3,sign:-1}]}];next(settlement);
    const expected=table('예상 소득',['내용','비고','금액'],[['실업급여','',''],['정산','','']]);expected.summaries=[sum('계',expected,3)];next(expected);
    heading('플랜');next(add('textbox','플랜',{text:'',commonStyle:{showTitle:false}}));
    const fixed=table('고정비',['내용','비고','금액'],['주택청약 적금','학자금대출 상환 플랜','데이트 통장','핸드폰 요금','넷플릭스','한달 생활비','주유비','하이패스값','핸드폰 할부금'].map(x=>[x,'','']));fixed.summaries=[sum('계',fixed,3)];next(fixed);
    const assets=table('자산 현황',['구분','내용','비고','잔액'],[['적금','주택청약','',''],['적금','적금통장','',''],['입출금','금고계좌','',''],['입출금','생활계좌','','']]);
    assets.summaries=[sum('계',assets,4),{label:'유동 자산 계(적금 제외)',parts:[{card:assets.id,field:4,match:{field:1,value:'입출금'}}]}];next(assets);
    heading('학자금대출 상환 플랜');
    const loan=table('대출액 계',['내용','금액'],[['대출액 계','']]);next(loan);
    const payments=table('상환 플랜',['연도','비고','월 환산액','상환예정액'],Array.from({length:12},(_,i)=>[String(base.getFullYear()+i),'','','']),{calculatedFields:{4:'annual'}});
    payments.summaries=[sum('상환 계',payments,4),{label:'대출 잔액',parts:[{card:loan.id,field:2},{card:payments.id,field:4,sign:-1}]}];next(payments);
  });
  return [populateSchedule(schedule),finance];
}
