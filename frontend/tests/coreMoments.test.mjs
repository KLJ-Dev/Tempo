import assert from 'node:assert/strict';
import test from 'node:test';
import { coreMoments, addDateRow, visibleRows, dday, calculatedValue, summaryValues, dailyNoteText, setDailyNote } from '../src/hybrid/coreMoments.js';
import { loadExampleWorkspace } from '../src/hybrid/exampleChapters.js';
import { dataBoxHTML } from '../src/hybrid/templateTools.js';
import { canPlace } from '../src/hybrid/templateCanvas.js';
const base=new Date(2026,11,17);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('fresh workspace contains only two core Moments and all placements are valid',()=>{
 const {local}=loadExampleWorkspace(storage(),'k',base);
 assert.deepEqual(local.chapters.map(x=>x.name),['스케줄관리','자금관리']);
 for(const {doc} of local.chapters)assert.ok(doc.cards.every(c=>canPlace(doc.cards,c,c.placement)));
});
test('existing local documents stay unchanged; migration is not repeated after user removal',()=>{
 const st=storage(),old={exampleRevision:1,chapters:[{name:'edited',doc:{cards:[{text:'my note'}]}}],links:[],pinned:0};
 st.setItem('k',JSON.stringify(old));
 const {local}=loadExampleWorkspace(st,'k',base);
 assert.deepEqual(local.chapters[0],old.chapters[0]);
 assert.equal(local.chapters.length,3);
 assert.equal(st.getItem('k:before-core-moments-1'),JSON.stringify(old));
 local.chapters.pop();st.setItem('k',JSON.stringify(local));
 assert.equal(loadExampleWorkspace(st,'k',base).local.chapters.length,2);
});
test('Today and notes isolate dates, preserve actual row indexes and survive JSON round trip',()=>{
 const {doc}=coreMoments(base)[0],today=doc.cards.find(c=>c.title==='Today'),notes=doc.cards.find(c=>c.title==='노트');
 assert.deepEqual(today.columns,['상태','중요도','내용','비고']);
 const i=addDateRow(today,'2026-12-17');today.rows[i].splice(1,4,'완료','상','운동','테스트');
 const j=addDateRow(today,'2026-12-18');today.rows[j][3]='내일';
 assert.equal(visibleRows(today,'2026-12-17')[0].row[3],'운동');
 assert.equal(visibleRows(today,'2026-12-18')[0].index,j);
 assert.ok(dataBoxHTML(today,true,'2026-12-18').includes('data-row="'+j+'"'));
 assert.doesNotMatch(dataBoxHTML(today,true,'2026-12-18'),/운동/);
 setDailyNote(notes,'2026-12-17','기록');
 assert.equal(dailyNoteText(JSON.parse(JSON.stringify(notes)),'2026-12-17'),'기록');
 assert.equal(dailyNoteText(notes,'2026-12-18'),'');
 today.rows.splice(i,1);today.rowDates.splice(i,1);
 assert.equal(visibleRows(today,'2026-12-18')[0].row[3],'내일');
});
test('Upcoming date filters and D-day work for future and past dates',()=>{
 const upcoming=coreMoments(base)[0].doc.cards.find(c=>c.title==='Upcoming');
 upcoming.rows=[[false,'상','A','2026-12-17','',''],[false,'중','B','2026-12-18','',''],[false,'하','C','','','']];
 assert.deepEqual(visibleRows(upcoming,'2026-12-17').map(x=>x.index),[1,2]);
 assert.equal(dday('2026-12-17','2026-12-17'),'D-DAY');
 assert.equal(dday('2026-12-18','2026-12-17'),'D-1');
 assert.equal(dday('2026-12-16','2026-12-17'),'D+1');
 assert.equal(dday('2026-02-30','2026-12-17'),'');
});
test('finance totals include every new row, and derived annual and liquid balance update',()=>{
 const {cards}=coreMoments(base)[1].doc;
 const unpaid=cards.find(c=>c.title.startsWith('미지급')),settlement=cards.find(c=>c.title==='정산내역');
 unpaid.rows[0][3]='1000';unpaid.rows[1][3]='2000';
 settlement.rows.push([false,'2026-12-01','','100'],[false,'2026-12-17','','200']);
 assert.deepEqual(summaryValues(settlement,cards).map(x=>x.value),[300,2700]);
 const assets=cards.find(c=>c.title==='자산 현황');assets.rows[0][4]='100';assets.rows[2][4]='200';
 assert.deepEqual(summaryValues(assets,cards).map(x=>x.value),[300,200]);
 const loan=cards.find(c=>c.title==='대출액 계'),payments=cards.find(c=>c.title==='상환 플랜');
 loan.rows[0][2]='1200';payments.rows[0][3]='100';
 assert.equal(calculatedValue(payments,payments.rows[0],4),'1200');
 assert.deepEqual(summaryValues(payments,cards).map(x=>x.value),[1200,0]);
 settlement.rows[0][3]='not money';assert.equal(summaryValues(settlement,cards)[0].value,null);
});

test('기존 노트 DataBox를 날짜별 TextBox로 1회 이관하며 사용자 기록과 자금관리를 보존한다',()=>{
 const st=storage(),chapters=coreMoments(base),note=chapters[0].doc.cards.find(c=>c.title==='노트');
 Object.assign(note,{kind:'databox',rows:[[false,'기존 기록'],[false,'다른 기록']],rowDates:['2026-12-17','2026-12-18'],columns:['기록']});delete note.dailyNotes;
 const old={coreRevision:1,exampleRevision:1,chapters,links:[]};
 const finance=JSON.stringify(chapters[1]);st.setItem('k',JSON.stringify(old));
 const {local}=loadExampleWorkspace(st,'k',base);
 const n=local.chapters[0].doc.cards.find(c=>c.title==='노트');
 assert.equal(n.kind,'textbox');assert.equal(dailyNoteText(n,'2026-12-17'),'기존 기록');assert.equal(dailyNoteText(n,'2026-12-18'),'다른 기록');
 assert.ok(dailyNoteText(n,'2026-11-19').length>0);
 assert.equal(JSON.stringify(local.chapters[1]),finance);
 assert.equal(st.getItem('k:before-core-moments-2'),JSON.stringify(old));
 assert.deepEqual(loadExampleWorkspace(st,'k',base).local,local);
});
