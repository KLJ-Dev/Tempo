import { make } from './documents.js';
import { coreMoments, CORE_REVISION, populateSchedule } from './coreMoments.js';

// All records below are fictional, public-safe examples. Dates move with the local day.
const dateAt=(base,offset)=>{const d=new Date(base);d.setDate(d.getDate()+offset);return d};
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const eventKey=d=>[d.getFullYear(),d.getMonth(),d.getDate()].join('-');
function builder(id,name,text){
 const lines=text.split('\n'),cards=[];
 const add=(kind,title,anchor,props={},side='center',width=100,height=0)=>{
   const at=typeof anchor==='number'?anchor:lines.indexOf(anchor)+1;
   if(at<0||at>lines.length||(typeof anchor!=='number'&&!lines.includes(anchor)))throw Error('Invalid example anchor');
   const c=make(kind,cards.length+1,0,0,width,height);
   Object.assign(c,{title,custom:true,at,side,w:width,h:height},props);
   cards.push(c);return c;
 };
 const table=(title,anchor,columns,rows,opts={})=>{
   const c=add('databox',title,anchor,{columns,rows},opts.side,opts.width,opts.height);
   if(opts.widths)c.columnDesign=Object.fromEntries(opts.widths.map((width,i)=>['col:'+i,{width,align:'left',wrap:true}]));
   return c;
 };
 const std=(kind,title,anchor,state,side='center',width=100)=>{const c=add(kind,title,anchor,{},side,width);Object.assign(c.standard,state);return c};
 return {add,table,std,finish:()=>({name,exampleId:id,doc:{title:name,form:-1,story:{id:'story',kind:'markdown',text},cards}})};
}
export function exampleChapters(base=new Date()){
 const dt=n=>iso(dateAt(base,n)),k=n=>eventKey(dateAt(base,n));
 const calendar=(x,title,anchor,events,side='center',w=100)=>x.add('calendar',title,anchor,{ym:[base.getFullYear(),base.getMonth()],showSelectedMemos:true,events:Object.fromEntries(events.map(([n,v])=>[k(n),v]))},side,w);
 const bind=(source,tag)=>{source.dataUid=tag;source.rowIds=source.rows.map((_,i)=>tag+'-row-'+i);return source};
 const checklist=(x,title,anchor,items,side='center',w=100)=>x.std('checklist',title,anchor,{items:items.map(([label,done])=>({label,done}))},side,w);
 const habit=(x,title,anchor,names)=>x.std('habit',title,anchor,{items:names.map((label,i)=>({label,days:{[dt(0)]:i===0,[dt(-1)]:i!==2,[dt(-2)]:true}}))});
 const schedule=builder('schedule','일정 관리 · 예시',['# 나의 스케줄','할 일과 오늘의 목표, 예정된 일정을 한곳에 정리합니다.','','## Tasks · 전체 할 일','', '## Today · 오늘 할 일','','## Upcoming · 예정 일정','','## Notes · 메모','- 오늘 꼭 해야 할 일은 세 가지로 제한하기.','- 완료하지 못한 일은 다음 날짜로 옮기기.',''].join('\n'));
 const tasks=bind(schedule.table('Tasks','## Tasks · 전체 할 일',['내용','분류','상태','중요도','기한','메모'],[[false,'자료 정리','업무','진행 중','상',dt(0),'초안 검토'],[true,'주간 계획','일상','완료','중',dt(0),''],[false,'학습 정리','학습','대기','중',dt(3),'핵심 개념 복습'],[false,'여행 준비','일상','대기','하',dt(7),'준비물 확인']],{widths:[150,75,90,65,105,150]}),'demo-schedule-tasks');
 checklist(schedule,'Today','## Today · 오늘 할 일',[['자료 초안 작성',false],['주간 계획 정리',true],['독서 20분',false]],'left',43);
 schedule.std('dday','다음 마감','## Today · 오늘 할 일',{date:dt(3)},'right',48);
 calendar(schedule,'일정','## Upcoming · 예정 일정',[[0,'자료 정리\n주간 계획'],[3,'학습 정리'],[7,'여행 준비']],'left',48);
 schedule.table('Upcoming','## Upcoming · 예정 일정',['내용','기한','메모'],[[false,'학습 정리',dt(3),'복습'],[false,'여행 준비',dt(7),'준비물'] ],{side:'right',width:47,widths:[115,105,100]});
 const study=builder('study','학습 노트 · 예시',['# 학습 노트','작은 목표를 세우고 학습 과정과 결과를 기록합니다.','','## 이번 주 학습 목표','','## 학습 기록','','## 집중과 습관','','## 복습 메모','- 이해한 개념을 한 문장으로 설명해 보기.','- 모르는 내용은 실습 예제로 확인하기.',''].join('\n'));
 study.std('progress','학습 진도','## 이번 주 학습 목표',{value:'6',goal:'10',unit:'개'},'left',48);
 checklist(study,'학습 체크','## 이번 주 학습 목표',[['개념 읽기',true],['예제 작성',false],['복습 문제',false]],'right',48);
 const log=bind(study.table('학습 기록','## 학습 기록',['주제','분류','시간(분)','회고'],[[true,'기초 문법','학습','45','예제 완성'],[true,'객체지향','학습','60','개념 정리'],[false,'데이터 모델','실습','30','추가 복습']],{widths:[130,85,90,180]}),'demo-study-log');
 study.std('metric','누적 학습 시간','## 학습 기록',{sourceUid:log.dataUid,valueField:'col:2',aggregate:'sum',unit:'분'},'left',48);
 study.std('chart','주제별 학습 시간','## 학습 기록',{sourceUid:log.dataUid,labelField:'col:0',valueField:'col:2',chartType:'bar'},'right',48);
 study.std('timer','집중 타이머','## 집중과 습관',{minutes:'25'},'left',40);
 study.std('habit','매일 공부','## 집중과 습관',{items:[{label:'독서',days:{[dt(0)]:true,[dt(-1)]:true}},{label:'복습',days:{[dt(-1)]:true}}]},'right',56);
 const finance=builder('budget','가계부 · 예시',['# 이번 달 가계부','지출 기록 하나로 합계, 예산 사용률, 차트를 함께 확인합니다.','','## 지출 현황','','## 지출 기록','','## 소비 계획','- 필요한 지출과 원하는 지출을 구분합니다.','- 매주 한 번 예산을 확인합니다.',''].join('\n'));
 const spending=bind(finance.table('지출 기록','## 지출 기록',['항목','날짜','금액','메모'],[[true,'식비',dt(-2),'25000','장보기'],[true,'교통',dt(-1),'8000','이동'],[true,'생활',dt(0),'42000','생활용품'],[true,'식비',dt(0),'16000','외식']],{widths:[105,110,110,170]}),'demo-budget-spending');
 finance.std('metric','총지출','## 지출 현황',{sourceUid:spending.dataUid,valueField:'col:2',aggregate:'sum',unit:'원'},'left',48);
 finance.std('progress','예산 사용률','## 지출 현황',{sourceUid:spending.dataUid,valueField:'col:2',goal:'300000',unit:'원'},'right',48);
 finance.std('chart','기록별 지출','## 지출 현황',{sourceUid:spending.dataUid,labelField:'col:0',valueField:'col:2',chartType:'bar'});
 const project=builder('project','프로젝트 관리 · 예시',['# 작은 프로젝트','기획부터 검증까지 단계별로 진행 상황을 관리합니다.','','## 목표와 마감','','## 일정 계획','','## 작업 목록','','## 결정 사항','- 먼저 핵심 기능을 완성합니다.','- 변경사항은 검토 후 반영합니다.',''].join('\n'));
 project.std('dday','목표일','## 목표와 마감',{date:dt(14)},'left',48);
 project.std('progress','작업 진척도','## 목표와 마감',{value:'2',goal:'5',unit:'건'},'right',48);
 project.std('timeline','프로젝트 일정','## 일정 계획',{items:[{label:'기획',start:dt(-2),end:dt(1)},{label:'개발',start:dt(2),end:dt(10)},{label:'검증',start:dt(11),end:dt(14)}]});
 project.table('작업 목록','## 작업 목록',['작업','상태','우선순위','기한'],[[true,'요구사항 정리','완료','상',dt(-1)],[true,'화면 설계','완료','상',dt(1)],[false,'기능 구현','진행 중','상',dt(10)],[false,'테스트','대기','중',dt(14)]],{widths:[170,90,80,110]});
 checklist(project,'출시 전 확인','## 결정 사항',[['기능 확인',false],['데이터 보존 확인',false],['문서 업데이트',false]]);
 const life=builder('life','일상과 습관 · 예시',['# 일상의 기록','오늘을 가볍게 기록하고 작은 습관을 이어갑니다.','','## 이번 주 습관','','## 오늘의 기록','','## 사진첩','','## 한 주 돌아보기','- 가장 기억에 남는 순간은?','- 다음 주에도 이어가고 싶은 습관은?',''].join('\n'));
 habit(life,'주간 습관','## 이번 주 습관',['운동','독서','일기']);
 calendar(life,'일상 캘린더','## 오늘의 기록',[[0,'산책하기\n하루 기록'],[2,'친구와 식사'],[5,'주말 나들이']],'left',48);
 checklist(life,'오늘의 작은 목표','## 오늘의 기록',[['물 마시기',true],['가볍게 산책하기',false],['일기 쓰기',false]],'right',48);
 life.std('gallery','나의 순간','## 사진첩',{items:[]});
 life.add('textbox','짧은 회고','## 한 주 돌아보기',{text:'## 오늘의 한 문장\n작은 일도 기록하면 오래 기억할 수 있다.'});
 return [schedule,study,finance,project,life].map(x=>x.finish());
}
// One-time versioned replacement of the local demo workspace.
export const EXAMPLE_REVISION=1;
export function loadExampleWorkspace(storage,key,base=new Date()){
 const raw=storage.getItem(key)??storage.getItem('tempo:workspace:hybrid:v1');
 let previous=null;
 if(raw!==null){try{previous=JSON.parse(raw)}catch{/* preserve raw backup */}}
 if(previous?.coreRevision===CORE_REVISION)return {local:previous,replaced:false};
 if(previous?.coreRevision===1 && Array.isArray(previous.chapters)){
   if(raw!==null)storage.setItem(key+':before-core-moments-2',raw);
   const local={...previous,coreRevision:CORE_REVISION,chapters:previous.chapters.map(populateSchedule)};
   storage.setItem(key,JSON.stringify(local));
   return {local,replaced:false};
 }
 if(previous && Array.isArray(previous.chapters)){
   // Append only; legacy examples may contain personal edits and must not be removed.
   if(raw!==null)storage.setItem(key+':before-core-moments-1',raw);
   const additions=coreMoments(base).filter(c=>!previous.chapters.some(x=>x.coreId===c.coreId));
   const folders=Array.isArray(previous.folders)?[...previous.folders]:[];
   if(additions.length){
     const id=crypto.randomUUID();folders.push({id,name:'개인관리',parentId:null,collection:true});
     for(const ch of additions)ch.folderId=id;
   }
   const local={...previous,links:Array.isArray(previous.links)?previous.links:[],folders,exampleRevision:EXAMPLE_REVISION,coreRevision:CORE_REVISION,chapters:[...previous.chapters,...additions]};
   storage.setItem(key,JSON.stringify(local));
   return {local,replaced:false};
 }
 const id=crypto.randomUUID(),chapters=coreMoments(base).map(ch=>({...ch,folderId:id}));
 const local={exampleRevision:EXAMPLE_REVISION,coreRevision:CORE_REVISION,chapters,folders:[{id,name:'개인관리',parentId:null,collection:true}],current:0,pinned:null,homeView:0,
  links:Array.isArray(previous?.links)?previous.links.filter(k=>typeof k==='string'&&!/^c\d+$/.test(k)):['records','calendar','databox'],
  quick:previous?.quick??true,showGuides:previous?.showGuides??true};
 // If backup fails, do not overwrite the active workspace.
 if(raw!==null)storage.setItem(key+':before-example-revision-1',raw);
 storage.setItem(key,JSON.stringify(local));
 return {local,replaced:true};
}
