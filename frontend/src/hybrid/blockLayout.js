import { groups } from './flow.js';
export const BLOCK_VERSION=1;
export const MAX_COLUMNS=4;
const weight=c=>Number.isFinite(c.blockWeight)&&c.blockWeight>0?c.blockWeight:1;
export function blockRows(cards){
 const rows=[];
 for(const c of cards){
  const last=rows.at(-1);
  if(c.blockRow&&last?.[0].blockRow===c.blockRow)last.push(c);
  else rows.push([c]);
 }
 return rows;
}
export function weights(row){
 const total=row.reduce((sum,c)=>sum+weight(c),0)||1;
 return row.map(c=>weight(c)/total);
}
export function tracks(row){return weights(row).map(w=>'minmax(0,'+w+'fr)').join(' ');}
export function newTextBlock(cards,text=''){
 let n=1;while(cards.some(c=>c.id==='block-text-'+n))n++;
 return {id:'block-text-'+n,kind:'markdown',title:'글',text,w:100,h:0,at:0,side:'center'};
}
function clearPosition(c){delete c.flowInset;delete c.flowTop;delete c.blockRow;delete c.blockWeight;}
function groupRow(row){
 if(row.length<2){if(row[0]){delete row[0].blockRow;delete row[0].blockWeight;}return;}
 // IDs stay stable; the group identity is based on its first member.
 const id='row:'+row[0].id;
 for(const c of row){c.blockRow=id;c.blockWeight=weight(c);}
}
function normalize(cards){for(const row of blockRows(cards))groupRow(row);}
export function migrateBlocks(doc){
 if(doc.blockVersion===BLOCK_VERSION)return doc;
 const original=doc.cards||[], ordered=[], text=String(doc.story?.text??'');
 const lines=text.split('\n'), gs=groups(lines);
 const byAnchor=new Map();
 for(const c of original){
  let at=Math.max(0,Math.min(lines.length,Number.isFinite(c.at)?Math.trunc(c.at):lines.length));
  // Never split a protected group (list, quote, table, or fenced code).
  if(at>0&&at<lines.length&&gs[at]?.a<at)at=gs[at].z+1;
  if(!byAnchor.has(at))byAnchor.set(at,[]);byAnchor.get(at).push(c);
 }
 const used=[...original];
 function addCards(at){
  const pending=byAnchor.get(at)||[];
  for(let i=0;i<pending.length;i++){
   const c=pending[i],next=pending[i+1],pair=c.side==='left'&&next?.side==='right'&&c.w+next.w<=110;
   clearPosition(c);ordered.push(c);
   if(pair){clearPosition(next);ordered.push(next);c.blockWeight=Math.max(1,c.w||50);next.blockWeight=Math.max(1,next.w||50);groupRow([c,next]);i++;}
  }
 }
 for(let i=0;i<=lines.length;i++){
  addCards(i);
  if(i===lines.length)break;
  if(text===''&&original.length)continue;
  const g=gs[i],end=g?.z??i;
  const c=newTextBlock(used,lines.slice(i,end+1).join('\n'));used.push(c);ordered.push(c);i=end;
 }
 doc.cards=ordered;doc.story={id:'story',kind:'markdown',text:''};doc.blockVersion=BLOCK_VERSION;
 return doc;
}
export function canMoveBlock(cards,id,target,mode){
 const source=cards.find(c=>c.id===id),dest=cards.find(c=>c.id===target);
 if(!source||!dest||source===dest||!['before','after','left','right'].includes(mode))return false;
 if(mode==='left'||mode==='right'){
  const row=blockRows(cards).find(r=>r.includes(dest));
  return row.filter(c=>c!==source).length<MAX_COLUMNS;
 }
 return true;
}
export function moveBlock(cards,id,target,mode){
 if(!canMoveBlock(cards,id,target,mode))return false;
 const source=cards.find(c=>c.id===id),dest=cards.find(c=>c.id===target);
 let rows=blockRows(cards),from=rows.find(r=>r.includes(source));
 const same=from.includes(dest),originalIndex=from.indexOf(source),oldWeight=weight(source);
 from.splice(originalIndex,1);
 if(!from.length)rows=rows.filter(r=>r!==from);
 const to=rows.find(r=>r.includes(dest));
 clearPosition(source);
 if(mode==='left'||mode==='right'){
  source.blockWeight=same?oldWeight:to.reduce((s,c)=>s+weight(c),0)/to.length;
  to.splice(to.indexOf(dest)+(mode==='right'?1:0),0,source);
 }else rows.splice(rows.indexOf(to)+(mode==='after'?1:0),0,[source]);
 for(const row of rows)groupRow(row);
 cards.splice(0,cards.length,...rows.flat());return true;
}
export function insertAfterBlock(cards,c,afterId){
 const row=blockRows(cards).find(r=>r.some(x=>x.id===afterId));
 const index=row?cards.indexOf(row.at(-1))+1:cards.length;
 clearPosition(c);cards.splice(index,0,c);
}
export function resizePair(row,index,ratio){
 if(index<0||index>=row.length-1||!Number.isFinite(ratio))return false;
 const ws=weights(row),total=ws[index]+ws[index+1],r=Math.min(.85,Math.max(.15,ratio));
 ws[index]=total*r;ws[index+1]=total*(1-r);
 row.forEach((c,i)=>c.blockWeight=ws[i]);return true;
}
export function removeBlock(cards,id){const i=cards.findIndex(c=>c.id===id);if(i<0)return false;cards.splice(i,1);normalize(cards);return true;}
