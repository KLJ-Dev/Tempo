import test from 'node:test';
import assert from 'node:assert/strict';
import { forms, formDoc, defaultDoc } from '../src/hybrid/documents.js';
import { info, printChars } from '../src/hybrid/markdown.js';

test('다섯 양식의 블록 ID와 배치 기준이 유효하다', () => {
  assert.equal(forms.length, 5);
  assert.deepEqual(formDoc('빈 챕터', 0, false).cards, []);
  for (const doc of [
    defaultDoc(),
    ...forms.flatMap((_, i) => [formDoc('제목', i), formDoc('제목', i, false)]),
  ]) {
    const ids = new Set(doc.cards.map((c) => c.id));
    assert.equal(ids.size, doc.cards.length);
    for (const card of doc.cards) if (card.below) assert.ok(ids.has(card.below));
  }
});
test('사진 표지의 배경과 Markdown 제목을 분리한다', () => {
  const [cover] = formDoc('제목', 1).cards;
  assert.equal(cover.kind, 'textbox');
  assert.equal(cover.text, '# 제목');
  assert.equal(cover.background, 'seoul');
});
test('원문 왕복 시 제목·강조·이모지와 빈 줄을 유지한다', () => {
  for (const line of [
    '# 한 주의 기록',
    '📅 월요일',
    '',
    '## 한강을 달리는 저녁',
    '**운동** 목록',
    '- [x] 산책',
  ]) {
    const row = info(line);
    assert.equal(row.pre + printChars(row.tokens), line);
  }
  assert.equal(printChars(info('**기록** <b>').tokens, true), '<strong>기록</strong> &lt;b&gt;');
});
