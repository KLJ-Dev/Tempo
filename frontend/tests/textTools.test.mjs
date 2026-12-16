import test from 'node:test';
import assert from 'node:assert/strict';
import { emojiCommand, searchEmojis, formatSelection } from '../src/hybrid/textTools.js';
import { info, printChars, templateTextFormat } from '../src/hybrid/markdown.js';
test('콜론 자동완성과 /emoji는 입력 커서 앞의 명령만 식별한다',()=>{
  assert.deepEqual(emojiCommand('오늘 :cal',7),{start:3,end:7,query:'cal',picker:false});
  assert.equal(emojiCommand('https://x',9),null);
  assert.equal(emojiCommand('12:30',5),null);
  assert.deepEqual(emojiCommand('/emoji',6),{start:0,end:6,query:'',picker:true});
  assert.ok(searchEmojis('축구').some(e=>e.emoji==='⚽'));
  assert.ok(searchEmojis('calendar').some(e=>e.emoji==='📅'));
  assert.equal(searchEmojis('calendar','표정').length,0);
});
test('선택 서식은 주변 원문과 유니코드 문자를 보존한다',()=>{
  const result=formatSelection('오늘 ⚽ 운동',3,4,'bold');
  assert.equal(result.text,'오늘 **⚽** 운동');
  assert.equal(formatSelection(result.text,result.start,result.end,'bold').text,'오늘 ⚽ 운동');
  assert.equal(formatSelection('한\n둘',0,3,'strike').text,'~~한~~\n~~둘~~');
  assert.equal(formatSelection('링크',0,2,'link','javascript:alert(1)'),null);
});
test('밑줄·색상은 제한된 안전한 마크업만 렌더링하고 원문을 왕복한다',()=>{
  const raw='<u>밑줄</u> <span style="color:#0969da">색상</span>';
  assert.equal(printChars(info(raw).tokens),raw);
  assert.equal(printChars(info(raw).tokens,true),raw);
  assert.equal(templateTextFormat({kind:'markdown',text:raw}),'markdown');
  assert.equal(printChars(info('<span onclick="alert(1)">x</span>').tokens,true),'&lt;span onclick=&quot;alert(1)&quot;&gt;x&lt;/span&gt;');
  assert.equal(printChars(info('[검색](https://example.com)').tokens,true),'<a href="https://example.com" target="_blank" rel="noopener noreferrer">검색</a>');
});
