import { E } from './dom.js';
import { menuHTML } from './menuTemplate.js';
import { dataset, ensureIdentity } from './dataConnection.js';

export const standardDefs = {
  checklist:['체크리스트','CheckList','check'],
  timeline:['타임라인','Timeline','calendar'],
  chart:['차트','Chart','table'],
  metric:['핵심 수치','Metric','table'],
  progress:['진행률','Progress','check'],
  habit:['습관 기록','Habit','calendar'],
  dday:['D-Day','D-Day','calendar'],
  timer:['타이머','Timer','calendar'],
  gallery:['갤러리','Gallery','image'],
  button:['버튼','Button','next'],
  menu:['메뉴','Menu','list'],
};
export const isStandard = kind => Object.hasOwn(standardDefs,kind);
export const defaultStandard = kind => ({
  checklist:{items:[]}, timeline:{items:[]}, chart:{items:[],chartType:'bar',sourceUid:'',labelField:'',valueField:''},
  metric:{value:'0',unit:'',aggregate:'sum',sourceUid:'',valueField:''},
  progress:{value:'0',goal:'100',unit:'',sourceUid:'',valueField:''},
  habit:{items:[],weekOffset:0}, dday:{date:''}, timer:{minutes:'25',mode:'countdown',elapsed:0,started:null},
  gallery:{items:[]}, button:{action:'message',message:'버튼을 실행했습니다.',targetUid:''}, menu:{style:'tab',items:[]},
}[kind]);
const num = v => String(v??'').trim()!=='' && Number.isFinite(Number(v)) ? Number(v) : null;
const fmt = n => Number(n).toLocaleString('ko-KR',{maximumFractionDigits:2});
const day = (d=new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateNum = v => /^\d{4}-\d{2}-\d{2}$/.test(v??'') ? Date.parse(v+'T00:00:00Z')/86400000 : NaN;
const bound = (n,l,h)=>Math.min(h,Math.max(l,n));
const input = (key,value,label,type='text',index=null) => '<input type="'+type+'" data-standard-field="'+E(key)+'" '+(index===null?'':'data-index="'+index+'"')+' aria-label="'+E(label)+'" placeholder="'+E(label)+'" value="'+E(value)+'" '+(type==='text'?'maxlength="120"':'')+'>';
const select = (key,value,items,label) => '<select data-standard-field="'+E(key)+'" aria-label="'+E(label)+'">'+items.map(([v,n])=>'<option value="'+E(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+E(n)+'</option>').join('')+'</select>';
const btn = (act,txt,label,index=null,extra='') => '<button type="button" data-act="'+act+'" '+(index===null?'':'data-index="'+index+'"')+' aria-label="'+E(label)+'" title="'+E(label)+'" '+extra+'>'+E(txt)+'</button>';
const line = (label,el)=>'<label class="stdLabel"><span>'+E(label)+'</span>'+el+'</label>';
const source = (cards,s)=>cards.find(c=>c.dataUid && c.dataUid===s.sourceUid);
const sourceData = (cards,s)=>s.sourceUid ? dataset(cards,source(cards,s)) : null;
function sourceControls(cards,c,s) {
  const src=source(cards,s), data=sourceData(cards,s);
  const options=cards.filter(x=>x!==c&&['databox','calendar'].includes(x.kind)).map(x=>[x.id,x.title]);
  if(s.sourceUid&&!src)options.unshift(['missing','원본 없음']);
  return line('원본 템플릿',select('source',src?.id??(s.sourceUid?'missing':''),[['','직접 입력'],...options],'원본 템플릿'))+
    (data&&!data.error ? (c.kind==='chart'?line('항목 열',select('labelField',s.labelField,[['','선택'],...data.fields.map(f=>[f.id,f.name])],'항목 열')):'')+
    (!(c.kind==='metric'&&s.aggregate==='count')?line('수치 열',select('valueField',s.valueField,[['','선택'],...data.fields.map(f=>[f.id,f.name])],'수치 열')):'') : '');
}
function numericRows(data,key) {
  return data?.rows.map(r=>num(r.values[key])).filter(v=>v!==null)??[];
}
function metricValue(s,data) {
  if(!data)return num(s.value);
  if(data.error)return null;
  if(s.aggregate==='count')return data.rows.length;
  const xs=numericRows(data,s.valueField);
  if(!xs.length)return null;
  const sum=xs.reduce((a,b)=>a+b,0);
  return s.aggregate==='average'?sum/xs.length:s.aggregate==='min'?Math.min(...xs):s.aggregate==='max'?Math.max(...xs):sum;
}
function chartData(s,data) {
  if(data)return data.error?[]:data.rows.map(r=>({label:String(r.values[s.labelField]??''),value:num(r.values[s.valueField])})).filter(r=>r.label&&r.value!==null);
  return s.items.map(r=>({label:r.label,value:num(r.value)})).filter(r=>r.label&&r.value!==null);
}
function chartOutput(s,data) {
  const a=chartData(s,data).slice(0,100);
  if(!a.length)return '<p>표시할 수치가 없습니다.</p>';
  const max=Math.max(1,...a.map(x=>Math.abs(x.value)));
  if(s.chartType==='line') {
    const lo=Math.min(0,...a.map(x=>x.value)),hi=Math.max(1,...a.map(x=>x.value));
    const pts=a.map((x,i)=>[10+i*220/Math.max(1,a.length-1),90-80*(x.value-lo)/(hi-lo)]);
    return '<svg viewBox="0 0 240 100" role="img" aria-label="선 차트"><polyline fill="none" stroke="currentColor" stroke-width="2" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+pts.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="2.5" fill="currentColor"/>').join('')+'</svg><div class="stdLegend">'+a.map(x=>'<span>'+E(x.label)+' · '+fmt(x.value)+'</span>').join('')+'</div>';
  }
  if(s.chartType==='pie') {
    const pos=a.filter(x=>x.value>0), total=pos.reduce((v,x)=>v+x.value,0);
    if(!total||a.some(x=>x.value<0))return '<p>원형 차트는 음수 없이 양수 값이 필요합니다.</p>';
    const colors=['#638e83','#718da9','#c29e6a','#9c8298','#9baca5','#697785'];
    let offset=0;
    const segments=pos.map((x,i)=>{const pct=x.value/total*100, color=colors[i%colors.length], seg='<circle cx="60" cy="60" r="42" pathLength="100" stroke="'+color+'" stroke-width="20" stroke-dasharray="'+pct+' '+(100-pct)+'" stroke-dashoffset="'+(-offset)+'" fill="none" transform="rotate(-90 60 60)"/>';offset+=pct;return seg});
    return '<div class="stdPie"><svg viewBox="0 0 120 120" role="img" aria-label="원형 차트">'+segments.join('')+'</svg><div>'+pos.map((x,i)=>'<div><i style="background:'+colors[i%colors.length]+'"></i>'+E(x.label)+' '+fmt(x.value/total*100)+'%</div>').join('')+'</div></div>';
  }
  return '<div class="stdBars">'+a.map(x=>'<div><span>'+E(x.label)+'</span><div class="stdTrack"><i style="width:'+Math.abs(x.value)/max*100+'%"></i></div><b>'+fmt(x.value)+'</b></div>').join('')+'</div>';
}
export function timerMs(s,now=Date.now()) {
  const elapsed=Math.max(0,Number(s.elapsed)||0)+(s.started===null?0:Math.max(0,now-s.started));
  return s.mode==='stopwatch'?elapsed:Math.max(0,bound(Number(s.minutes)||25,1,1440)*60000-elapsed);
}
export function timerText(s) {
  const seconds=Math.floor(timerMs(s)/1000);
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
export function output(c,cards) {
  const s=c.standard, data=sourceData(cards,s);
  if(data?.error)return '<p>'+E(data.error)+'</p>';
  switch(c.kind) {
    case 'metric': { const v=metricValue(s,data); return '<strong class="stdNumber">'+(v===null?'—':fmt(v))+'</strong><span>'+E(s.unit)+'</span>'; }
    case 'progress': { const v=data?metricValue({...s,aggregate:'sum'},data):num(s.value), g=num(s.goal); const pct=g>0&&v!==null?100*v/g:null; return '<strong class="stdNumber">'+(pct===null?'—':fmt(pct)+'%')+'</strong><progress max="100" value="'+bound(pct??0,0,100)+'"></progress><small>'+(v===null?'—':fmt(v))+' / '+(g===null?'—':fmt(g))+' '+E(s.unit)+'</small>'; }
    case 'chart':return chartOutput(s,data);
    case 'dday': { const diff=dateNum(s.date)-dateNum(day()); return '<strong class="stdNumber">'+(!Number.isFinite(diff)?'—':diff===0?'D-Day':diff>0?'D-'+diff:'D+'+(-diff))+'</strong><small>'+E(s.date||'목표 날짜를 설정하세요.')+'</small>'; }
    case 'timer':return '<strong class="stdNumber" data-timer-display>'+timerText(s)+'</strong>';
    case 'checklist':return '<small>'+s.items.filter(x=>x.done).length+' / '+s.items.length+' 완료</small>';
    case 'timeline': {
      const valid=s.items.filter(x=>Number.isFinite(dateNum(x.start))&&dateNum(x.end)>=dateNum(x.start));
      if(!valid.length)return '<p>시작일과 종료일을 입력하세요.</p>';
      const min=Math.min(...valid.map(x=>dateNum(x.start))),max=Math.max(...valid.map(x=>dateNum(x.end))),len=max-min+1;
      return '<small>'+E(new Date(min*86400000).toISOString().slice(0,10))+' ~ '+E(new Date(max*86400000).toISOString().slice(0,10))+'</small>'+valid.map(x=>'<div class="stdTimeline"><span>'+E(x.label||'일정')+'</span><div class="stdTrack"><i style="margin-left:'+100*(dateNum(x.start)-min)/len+'%;width:'+100*(dateNum(x.end)-dateNum(x.start)+1)/len+'%"></i></div><small>'+E(x.start)+' ~ '+E(x.end)+'</small></div>').join('');
    }
    default:return '';
  }
}
export function standardHTML(c,cards,editing) {
  const s=c.standard, items=s.items??[];
  const add=label=>editing?btn('standardAdd','+',label):'';
  const del=i=>editing?btn('standardRemove','−','삭제',i):'';
  const out='<div class="stdOutput">'+output(c,cards)+'</div>';
  let main='';
  switch(c.kind) {
    case 'menu':main=menuHTML(c,cards);break;
    case 'button':main='<button type="button" class="stdActionButton" data-act="runButton">'+E(c.title||'버튼')+'</button>';break;
    case 'checklist':
      main=items.map((x,i)=>'<div class="stdRow">'+btn('standardToggle',x.done?'✓':'○',x.done?'완료 해제':'완료',i,'aria-pressed="'+!!x.done+'"')+(editing?input('label',x.label,'할 일','text',i):'<span class="'+(x.done?'stdDone':'')+'">'+E(x.label||'할 일')+'</span>')+del(i)+'</div>').join('')+add('할 일 추가')+out;break;
    case 'timeline':
      main=out+(editing?items.map((x,i)=>'<div class="stdItem">'+input('label',x.label,'일정 이름','text',i)+'<div class="stdRow">'+input('start',x.start,'시작일','date',i)+input('end',x.end,'종료일','date',i)+del(i)+'</div></div>').join('')+add('일정 추가'):'');break;
    case 'chart':
      main=out+(editing?line('차트 종류',select('chartType',s.chartType,[['bar','막대'],['line','선'],['pie','원형']],'차트 종류'))+sourceControls(cards,c,s)+(!s.sourceUid?items.map((x,i)=>'<div class="stdRow">'+input('label',x.label,'항목','text',i)+input('value',x.value,'값','number',i)+del(i)+'</div>').join('')+add('항목 추가'):''):'');break;
    case 'metric':
      main=out+(editing?sourceControls(cards,c,s)+(s.sourceUid?line('집계',select('aggregate',s.aggregate,[['sum','합계'],['average','평균'],['count','개수'],['min','최솟값'],['max','최댓값']],'집계')):line('값',input('value',s.value,'값','number')))+line('단위',input('unit',s.unit,'단위')):'');break;
    case 'progress':
      main=out+(editing?sourceControls(cards,c,s)+(!s.sourceUid?line('현재값',input('value',s.value,'현재값','number')):'')+line('목표값',input('goal',s.goal,'목표값','number'))+line('단위',input('unit',s.unit,'단위')):'');break;
    case 'dday':main=out+(editing?line('목표 날짜',input('date',s.date,'목표 날짜','date')):'');break;
    case 'timer':main=out+'<div class="stdRow">'+btn('standardTimer',s.started===null?'시작':'일시정지','타이머 시작 또는 일시정지')+btn('standardReset','초기화','타이머 초기화')+'</div>'+(editing?line('모드',select('mode',s.mode,[['countdown','타이머 / 뽀모도로'],['stopwatch','스톱워치']],'모드'))+(s.mode==='countdown'?line('분',input('minutes',s.minutes,'분','number')):''):'');break;
    case 'habit': {
      const start=new Date();start.setDate(start.getDate()-((start.getDay()+6)%7)+7*(Number(s.weekOffset)||0));
      const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return day(d)});
      main='<div class="stdRow">'+btn('standardWeek','‹','이전 주',-1)+'<small>'+days[0]+' ~ '+days[6]+'</small>'+btn('standardWeek','›','다음 주',1)+'</div><div class="stdHabit"><div class="stdHabitRow"><span>습관</span>'+['월','화','수','목','금','토','일'].map(x=>'<span>'+x+'</span>').join('')+(editing?'<span></span>':'')+'</div>'+items.map((x,i)=>'<div class="stdHabitRow">'+(editing?input('label',x.label,'습관','text',i):'<span>'+E(x.label)+'</span>')+days.map(d=>btn('standardHabit',x.days[d]?'✓':'·',x.label+' '+d,i,'data-date="'+d+'" aria-pressed="'+!!x.days[d]+'"')).join('')+del(i)+'</div>').join('')+'</div>'+add('습관 추가');break;
    }
    case 'gallery':main='<div class="stdGallery">'+items.map((x,i)=>'<figure><img src="'+E(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.src)?x.src:'')+'" alt="'+E(x.label||'사진')+'">'+(editing?input('label',x.label,'사진 설명','text',i):'<figcaption>'+E(x.label)+'</figcaption>')+del(i)+'</figure>').join('')+'</div>'+(editing?'<label class="stdUpload">+ 사진 추가<input type="file" data-standard-upload accept="image/png,image/jpeg,image/webp" '+(items.length>=5?'disabled':'')+'></label><small>최대 5장 · 각 250KB 이하</small>':'');break;
  }
  return '<div class="standardTemplate">'+main+'</div>';
}
export function updateStandard(c,cards,t) {
  const s=c.standard, key=t.dataset.standardField, idx=t.dataset.index;
  if(key==='source') {
    const src=cards.find(x=>x.id===t.value&&['databox','calendar'].includes(x.kind));
    if(t.value&&!src)return false;
    if(src)ensureIdentity(src);
    s.sourceUid=src?.dataUid??'';s.labelField='';s.valueField='';return true;
  }
  if(idx!==undefined){const row=s.items?.[Number(idx)];if(row&&['label','value','start','end'].includes(key))row[key]=t.value;return false;}
  if(!['value','unit','goal','date','minutes','mode','chartType','aggregate','labelField','valueField'].includes(key))return false;
  s[key]=t.value;
  if(c.kind==='timer'&&['minutes','mode'].includes(key)){s.elapsed=0;s.started=null;}
  return ['mode','aggregate'].includes(key);
}
export function standardAction(c,a) {
  const s=c.standard, i=Number(a.dataset.index), item=s.items?.[i];
  switch(a.dataset.act) {
    case 'standardAdd': if((s.items?.length??0)>=100)return; s.items.push(c.kind==='checklist'?{label:'',done:false}:c.kind==='timeline'?{label:'',start:day(),end:day()}:c.kind==='habit'?{label:'',days:{}}:{label:'',value:'0'});break;
    case 'standardRemove':if(item)s.items.splice(i,1);break;
    case 'standardToggle':if(item)item.done=!item.done;break;
    case 'standardHabit':if(item&&/^\d{4}-\d{2}-\d{2}$/.test(a.dataset.date))item.days[a.dataset.date]=!item.days[a.dataset.date];break;
    case 'standardWeek':s.weekOffset=bound((Number(s.weekOffset)||0)+(i===-1?-1:1),-520,520);break;
    case 'standardTimer':if(s.started===null){if(s.mode==='countdown'&&!timerMs(s))s.elapsed=0;s.started=Date.now();}else{s.elapsed+=Math.max(0,Date.now()-s.started);s.started=null;}break;
    case 'standardReset':s.elapsed=0;s.started=null;break;
  }
}
