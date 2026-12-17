import test from 'node:test';
import assert from 'node:assert/strict';
import { dateRecords, planDateRecords } from '../src/hybrid/dateRecords.js';
import { coreMoments } from '../src/hybrid/coreMoments.js';

const source='2026-11-19',target='2026-12-17';
function fixture(){
  const {cards}=coreMoments(new Date(2026,11,17))[0].doc;
  const cal=cards.find(c=>c.kind==='calendar'),today=cards.find(c=>c.title==='Today'),note=cards.find(c=>c.title==='노트');
  Object.assign(cal,{events:{'2026-10-19':'일정'},eventIds:{'2026-10-19':'event-source'}});
  Object.assign(today,{rows:[[false,'진행','상','항목','비고'],[true,'완료','하','다른 날','']],rowDates:[source,'2026-11-20'],rowIds:['row-source','row-other']});
  note.dailyNotes={[source]:'첫 줄\n둘째 줄','2026-11-20':'다른 날'};
  return {cards,cal,today,note,opts:{calendarId:cal.id,source,target,ids:[cal.id,today.id,note.id]}};
}
test('date records contain only populated, explicitly linked day templates and calendar memo',()=>{
  const {cards,cal,today,note}=fixture();
  assert.deepEqual(dateRecords(cards,cal.id,source).map(x=>x.id).sort(),[cal.id,today.id,note.id].sort());
  assert.deepEqual(dateRecords(cards,cal.id,'2026-02-30'),[]);
});
test('copy preserves original, copies content and assigns independent IDs',()=>{
  const {cards,cal,today,note,opts}=fixture(),before=JSON.stringify(cards);
  const result=planDateRecords(cards,{...opts,mode:'copy'}),get=id=>result.find(c=>c.id===id);
  assert.equal(JSON.stringify(cards),before);
  assert.deepEqual(get(today.id).rowDates,[source,'2026-11-20',target]);
  assert.deepEqual(get(today.id).rows[2],today.rows[0]);
  assert.notEqual(get(today.id).rowIds[2],today.rowIds[0]);
  assert.equal(get(note.id).dailyNotes[target],note.dailyNotes[source]);
  assert.equal(get(cal.id).events['2026-11-17'],'일정');
  assert.notEqual(get(cal.id).eventIds['2026-11-17'],'event-source');
});
test('move across months preserves content and row identity, does not change other templates',()=>{
  const {cards,cal,today,note,opts}=fixture();
  const result=planDateRecords(cards,{...opts,mode:'move'}),get=id=>result.find(c=>c.id===id);
  assert.deepEqual(get(today.id).rowDates,[target,'2026-11-20']);
  assert.deepEqual(get(today.id).rowIds,today.rowIds);
  assert.equal(get(note.id).dailyNotes[source],undefined);
  assert.equal(get(cal.id).eventIds['2026-11-17'],'event-source');
  assert.equal(get(cal.id).events['2026-10-19'],undefined);
  for(const c of cards.filter(c=>!opts.ids.includes(c.id)))assert.deepEqual(get(c.id),c);
});
test('existing target requires explicit append; note content and existing rows are retained',()=>{
  const {cards,cal,today,note,opts}=fixture();
  note.dailyNotes[target]='기존';
  cal.events['2026-11-17']='기존 일정';
  today.rows.push([false,'','','기존 행','']);today.rowDates.push(target);today.rowIds.push('existing');
  const before=JSON.stringify(cards);
  assert.throws(()=>planDateRecords(cards,{...opts,mode:'move'}),/기존 메모/);
  assert.equal(JSON.stringify(cards),before);
  const result=planDateRecords(cards,{...opts,mode:'copy',merge:true}),get=id=>result.find(c=>c.id===id);
  assert.equal(get(note.id).dailyNotes[target],'기존\n\n첫 줄\n둘째 줄');
  assert.equal(get(cal.id).events['2026-11-17'],'기존 일정\n\n일정');
  assert.equal(get(today.id).rowDates.filter(x=>x===target).length,2);
});
test('delete only selected date and templates; invalid dates or selection are rejected',()=>{
  const {cards,cal,today,note,opts}=fixture();
  const result=planDateRecords(cards,{...opts,ids:[today.id,note.id],mode:'delete'}),get=id=>result.find(c=>c.id===id);
  assert.deepEqual(get(today.id).rowDates,['2026-11-20']);
  assert.deepEqual(get(today.id).rowIds,['row-other']);
  assert.equal(get(note.id).dailyNotes[source],undefined);
  assert.equal(get(note.id).dailyNotes['2026-11-20'],'다른 날');
  assert.deepEqual(get(cal.id),cal);
  assert.throws(()=>planDateRecords(cards,{...opts,mode:'move',target:source}),/날짜/);
  assert.throws(()=>planDateRecords(cards,{...opts,mode:'copy',target:'2026-02-30'}),/날짜/);
  assert.throws(()=>planDateRecords(cards,{...opts,mode:'delete',ids:['unknown']}),/선택/);
});
