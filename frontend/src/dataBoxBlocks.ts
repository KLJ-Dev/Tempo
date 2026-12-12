// Content catalog is independent of grid, account, and server entities.
export const BLOCK_CATALOG = [
 {kind:'TEXT',group:'기록',label:'텍스트',icon:'T',description:'메모와 일기'},
 {kind:'HEADING',group:'기록',label:'제목',icon:'H',description:'큰 제목과 소제목'},
 {kind:'QUOTE',group:'기록',label:'인용',icon:'“',description:'문장과 출처'},
 {kind:'CALLOUT',group:'기록',label:'강조 메모',icon:'!',description:'중요한 내용'},
 {kind:'CODE',group:'기록',label:'코드',icon:'<>',description:'코드 스니펫 (실행하지 않음)'},
 {kind:'BULLETS',group:'목록',label:'글머리 목록',icon:'•',description:'항목 기록'},
 {kind:'NUMBERED',group:'목록',label:'번호 목록',icon:'1.',description:'순서가 있는 항목'},
 {kind:'CHECKLIST',group:'목록',label:'체크리스트',icon:'✓',description:'완료 상태 관리'},
 {kind:'TOGGLE',group:'목록',label:'접기 목록',icon:'▸',description:'내용 펼치기·접기'},
 {kind:'BOARD',group:'계획',label:'칸반 보드',icon:'▥',description:'할 일·진행·완료'},
 {kind:'TIMELINE',group:'계획',label:'타임라인',icon:'↦',description:'날짜순 기록'},
 {kind:'COUNTDOWN',group:'계획',label:'D-Day',icon:'D',description:'목표 날짜까지 남은 날'},
 {kind:'CHART',group:'수치',label:'막대 차트',icon:'▥',description:'직접 입력한 수치 비교'},
 {kind:'PROGRESS',group:'수치',label:'진행률',icon:'%',description:'현재 값과 목표 값'},
 {kind:'NUMBER',group:'수치',label:'숫자 지표',icon:'#',description:'금액·횟수·수량'},
 {kind:'BOOKMARK',group:'미디어·기타',label:'북마크',icon:'↗',description:'제목과 웹 주소'},
 {kind:'DIVIDER',group:'미디어·기타',label:'구분선',icon:'—',description:'공간을 나누는 선'}
] as const;
export type BlockKind=typeof BLOCK_CATALOG[number]['kind'];
export const isBlockKind=(value:unknown):value is BlockKind=>BLOCK_CATALOG.some(b=>b.kind===value);
export type BlockItem={id:string;text:string;detail:string;done:boolean;status:'TODO'|'DOING'|'DONE';date:string;value:number};
export type BlockData={kind:BlockKind;text:string;detail:string;date:string;value:number;target:number;items:BlockItem[]};
export const freshBlock=(kind:BlockKind):BlockData=>({kind,text:'',detail:'',date:'',value:0,target:100,items:[]});
export const freshBlockItem=(id:string,text:string):BlockItem=>({id,text,detail:'',done:false,status:'TODO',date:'',value:0});
const str=(x:unknown,max:number)=>typeof x==='string'&&x.length<=max;
const num=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e12;
const date=(x:unknown)=>typeof x==='string'&&(x===''||(/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x));
export function validBlock(value:unknown,kind:BlockKind):value is BlockData{
 if(!value||typeof value!=='object')return false;
 const v=value as BlockData;
 return v.kind===kind&&str(v.text,20000)&&str(v.detail,2000)&&date(v.date)&&num(v.value)&&num(v.target)&&v.target>0&&Array.isArray(v.items)&&v.items.length<=500&&v.items.every(i=>i&&str(i.id,100)&&str(i.text,2000)&&str(i.detail,20000)&&typeof i.done==='boolean'&&['TODO','DOING','DONE'].includes(i.status)&&date(i.date)&&num(i.value))&&new Set(v.items.map(i=>i.id)).size===v.items.length;
}
export function safeBookmark(value:string):string|null{
 try{const url=new URL(value);return (url.protocol==='https:'||url.protocol==='http:')&&!url.username&&!url.password?url.href:null}catch{return null}
}
export function daysUntil(target:string,now=new Date()):number|null{
 if(!target||!date(target))return null;
 const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 return Math.round((Date.parse(target)-today)/86400000);
}
export const progressPercent=(value:number,target:number)=>Math.max(0,Math.min(100,target>0?value/target*100:0));
