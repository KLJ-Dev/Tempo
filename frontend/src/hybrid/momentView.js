import { E, I } from './dom.js';
import { templateTextFormat } from './markdown.js';

// 일반 Text의 문자 그대로 저장하는 형식과 일별 노트의 별도 데이터는 유지한다.
export function templateSourceVisible(c, raw, overrides = new Set()) {
  if (!['markdown','textbox'].includes(c.kind) || c.dateView?.mode === 'day') return false;
  return raw || (overrides.has(c.id) && templateTextFormat(c) === 'markdown');
}
import { dataset } from './dataConnection.js';
import { fields } from './templateTools.js';
import { dailyNoteText, visibleRows, calculatedValue } from './coreMoments.js';

// Chapter의 보기 선택 버튼과 동일한 클래스 및 접근성 상태를 사용한다.
export function momentViewButtons(raw) {
  return '<div class="explorerViewOptions momentViewOptions" role="group" aria-label="모먼트 보기 옵션">'+
    [['gui','grid','일반 보기'],['raw','code','Markdown 보기']].map(([act,icon,label])=>
      '<button type="button" class="flat" data-act="'+act+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+(raw===(act==='raw'))+'">'+I(icon,19)+'</button>').join('')+'</div>';
}

// 직선 테두리는 이동, 모서리는 리사이즈. 크기 잠금은 이동만 허용한다.
export function templateHandles(c, label) {
  const id=E(c.id), name=E(label);
  const move=['n','e','s','w'].map(dir=>'<button type="button" class="edge moveEdge e-'+dir+'" data-grab="'+id+'" title="위치 이동" aria-label="'+name+' '+dir+' 위치 이동"></button>');
  const corners=['ne','se','sw','nw'].map(dir=>'<button type="button" class="edge resizeCorner e-'+dir+'" '+(c.sizeLocked===true?'data-grab="'+id+'" title="위치 이동" aria-label="'+name+' '+dir+' 위치 이동"':'data-canvas-resize="'+id+'" data-dir="'+dir+'" title="크기 조절" aria-label="'+name+' '+dir+' 크기 조절"')+'></button>');
  return [...move,...corners].join('');
}

const cell = value => String(value??'').replaceAll('\\','\\\\').replaceAll('|','\\|').replace(/\r?\n/g,'<br>');
const table = (head,rows) => head.length ? [
  '| '+head.map(cell).join(' | ')+' |',
  '| '+head.map(()=> '---').join(' | ')+' |',
  ...rows.map(row=>'| '+row.map(cell).join(' | ')+' |')
].join('\n') : '(표시할 열 없음)';

// Markdown은 원본을 변경하지 않는 텍스트 투영이다. 배치·디자인·연결 설정은 일반 보기에 남는다.
export function momentMarkdown(doc, dateFor=()=> '') {
  const cards=[...doc.cards].sort((a,b)=>(a.placement?.y??0)-(b.placement?.y??0)||(a.placement?.x??0)-(b.placement?.x??0));
  return ['# '+doc.chapterName,...cards.map(c=>{
    if(c.kind==='markdown'||c.kind==='textbox') {
      return c.dateView?.mode==='day' ? '## '+(c.boxName||'일별 노트')+' · '+dateFor(c)+'\n\n'+dailyNoteText(c,dateFor(c)) : String(c.text??'');
    }
    const heading='## '+(c.title||c.kind);
    if(c.kind==='calendar'||(c.kind==='databox'&&c.connection)){
      const data=dataset(doc.cards,c);
      return heading+'\n\n'+(data.error||table(data.fields.map(f=>f.name),data.rows.map(r=>data.fields.map(f=>r.values[f.id]))));
    }
    if(c.kind==='databox'){
      const columns=fields(c), head=[...(c.hideCompletion?[]:['완료 여부']),...columns];
      return heading+'\n\n'+table(head,visibleRows(c,dateFor(c)).map(({row})=>[
        ...(c.hideCompletion?[]:[row[0]?'완료':'미완료']),...columns.map((_,i)=>calculatedValue(c,row,i+1,dateFor(c))??row[i+1]??'')
      ]));
    }
    if(c.kind==='checklist')return heading+'\n\n'+(c.standard?.items??[]).map(item=>'- ['+(item.done?'x':' ')+'] '+(item.text??item.label??'')).join('\n');
    if(c.kind==='ai')return heading+'\n\n'+String(c.text??'');
    return heading+'\n\n(일반 보기에서 확인하는 '+c.kind+' 템플릿)';
  })].join('\n\n');
}
