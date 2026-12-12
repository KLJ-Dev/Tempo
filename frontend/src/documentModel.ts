import { documentBlocks, validDocument, momentGrid, id, type Moment, type DocumentBlock, type TemplateInstance } from './workspaceModel';

// One structured document is canonical; Markdown source is an editable projection.
// Grid directives are recognized only on complete lines, outside fenced code.
export function documentSource(moment:Moment,templates:TemplateInstance[]):string {
 return documentBlocks(moment).map(b=>{
  if(b.kind==='MARKDOWN')return b.text;
  const items=templates.filter(t=>t.momentId===moment.momentId&&(t.gridBlockId??'main')===b.id);
  const t=items[0];
  if(b.align!=='full'&&items.length===1&&t.x===0&&t.y===0&&t.width===momentGrid(moment).columns)
   return '{template:'+t.templateId+' align:'+b.align+' width:'+b.width+'% height:'+t.height+' grid:'+b.id+'}';
  return ['{grid id:'+b.id+' align:'+b.align+' width:'+b.width+'%}',...items.map(t=>'{template:'+t.templateId+' type:'+t.templateType+' x:'+t.x+' y:'+t.y+' width:'+t.width+' height:'+t.height+'}'),'{/grid}'].join('\n');
 }).join('\n\n');
}
export function parseDocument(source:string,moment:Moment,templates:TemplateInstance[]):{blocks:DocumentBlock[];templates:TemplateInstance[]} {
 if(source.length>2000000)throw Error('문서가 너무 깁니다.');
 const own=templates.filter(t=>t.momentId===moment.momentId);
 const found=new Set<string>(),blocks:DocumentBlock[]=[],next:TemplateInstance[]=[];
 const lines=source.replace(/\r\n?/g,'\n').split('\n');
 let text:string[]=[],fence='',grid:Extract<DocumentBlock,{kind:'GRID'}>|null=null;
 const flush=()=>{while(text.length&&text[0]==='')text.shift();while(text.length&&text[text.length-1]==='')text.pop();if(text.length)blocks.push({id:id(),kind:'MARKDOWN',text:text.join('\n')});text=[]};
 for(const line of lines){
  if(grid){
   if(line==='{\/grid}') {blocks.push(grid);grid=null;continue}
   if(!line.trim())continue;
   const match=/^\{template:([A-Za-z0-9_-]+)(?: type:(CALENDAR|DATABOX|TEXTBOX))? x:(\d+) y:(\d+) width:(\d+) height:(\d+)\}$/.exec(line.trim());
   if(!match)throw Error('Grid 내부 Template 문법을 확인하세요.');
   const [,key,kind,x,y,w,h]=match,t=own.find(v=>v.templateId===key);
   if(!t||found.has(key)||(kind&&kind!==t.templateType))throw Error('존재하지 않거나 중복된 Template ID: '+key);
   found.add(key);next.push({...t,gridBlockId:grid.id,x:Number(x),y:Number(y),width:Number(w),height:Number(h)});continue;
  }
  const marker=/^\s{0,3}(\x60{3,}|~{3,})/.exec(line);
  if(marker){if(!fence)fence=marker[1];else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length&&line.trim()===marker[1])fence='';text.push(line);continue}
  if(fence){text.push(line);continue}
  const floating=/^\{template:([A-Za-z0-9_-]+) align:(left|right) width:(\d+)% height:(\d+)(?: grid:([A-Za-z0-9_-]{1,80}))?\}$/.exec(line.trim());
  if(floating){
   const [,key,align,width,height,gridKey]=floating,t=own.find(v=>v.templateId===key);
   if(!t||found.has(key))throw Error('존재하지 않거나 중복된 Template ID: '+key);
   flush();
   const blockId=gridKey??id();
   blocks.push({id:blockId,kind:'GRID',align:align as 'left'|'right',width:Number(width)});
   found.add(key);next.push({...t,gridBlockId:blockId,x:0,y:0,width:momentGrid(moment).columns,height:Number(height)});continue;
  }
  const match=/^\{grid id:([A-Za-z0-9_-]{1,80}) align:(full|left|right) width:(\d+)%\}$/.exec(line);
  if(match){flush();grid={id:match[1],kind:'GRID',align:match[2] as 'full'|'left'|'right',width:Number(match[3])};continue}
  if(/^\{(?:grid\b|template:|\/grid)/.test(line))throw Error('Grid/Template 문법을 확인하세요.');
  text.push(line);
 }
 if(grid)throw Error('Grid 닫기 문법이 누락되었습니다.');
 flush();
 if(found.size!==own.length)throw Error('기존 Template 참조를 모두 유지하세요. 삭제는 혼합 편집에서 진행하세요.');
 if(!validDocument({...moment,blocks},next))throw Error('Grid 범위, 중복 ID, 크기 또는 충돌을 확인하세요.');
 return {blocks,templates:next};
}

export function moveToText(moment:Moment,templates:TemplateInstance[],templateId:string,textId:string,align:'full'|'left'|'right',after=false,line?:number){
 const t=templates.find(v=>v.templateId===templateId&&v.momentId===moment.momentId);
 const blocks=documentBlocks(moment),anchor=blocks.find(b=>b.id===textId&&b.kind==='MARKDOWN');
 if(!t||!anchor||anchor.kind!=='MARKDOWN')return null;
 const gridId=id(),cols=momentGrid(moment).columns,old=t.gridBlockId??'main';
 const width=align==='full'?100:Math.max(25,Math.min(75,Math.round(t.width/cols*100)));
 const moved={...t,gridBlockId:gridId,x:0,y:0,width:align==='full'?t.width:cols};
 const next=templates.map(v=>v.templateId===templateId?moved:v);
 const kept=blocks.filter(b=>b.id!==old||next.some(v=>v.momentId===moment.momentId&&(v.gridBlockId??'main')===old));
 const index=kept.findIndex(b=>b.id===textId);
 const grid:DocumentBlock={id:gridId,kind:'GRID',align,width};
 let result:DocumentBlock[];
 if(line!==undefined&&Number.isInteger(line)){
  const lines=anchor.text.split('\n'),cut=Math.max(0,Math.min(lines.length,line));
  const before=lines.slice(0,cut).join('\n'),rest=lines.slice(cut).join('\n');
  const middle:DocumentBlock[]=[...(cut>0?[{...anchor,text:before}]:[]),grid,...(cut<lines.length?[{...anchor,id:cut>0?id():anchor.id,text:rest}]:[])];
  result=[...kept.slice(0,index),...middle,...kept.slice(index+1)];
 }else{const at=index+(align==='full'&&after?1:0);result=[...kept.slice(0,at),grid,...kept.slice(at)];}

 return validDocument({...moment,blocks:result},next.filter(v=>v.momentId===moment.momentId))?{blocks:result,templates:next}:null;
}

/** Insert an independent grid at a document boundary, retaining the original template identity and content. */
export function moveToGap(moment:Moment,templates:TemplateInstance[],templateId:string,beforeId?:string){
 const t=templates.find(v=>v.templateId===templateId&&v.momentId===moment.momentId);
 const blocks=documentBlocks(moment);
 if(!t||(beforeId!==undefined&&!blocks.some(b=>b.id===beforeId)))return null;
 const old=t.gridBlockId??'main',gridId=id();
 const moved={...t,gridBlockId:gridId,x:0,y:0};
 const next=templates.map(v=>v.templateId===templateId?moved:v);
 const index=beforeId===undefined?blocks.length:blocks.findIndex(b=>b.id===beforeId);
 const result:DocumentBlock[]=[...blocks.slice(0,index),{id:gridId,kind:'GRID',align:'full',width:100},...blocks.slice(index)].filter(b=>b.id!==old||next.some(v=>v.momentId===moment.momentId&&(v.gridBlockId??'main')===old)) as DocumentBlock[];
 return validDocument({...moment,blocks:result},next.filter(v=>v.momentId===moment.momentId))?{blocks:result,templates:next}:null;
}
