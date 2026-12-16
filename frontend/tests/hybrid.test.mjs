import test from 'node:test';
import assert from 'node:assert/strict';
import { addOrFindRow, appendColumn, fields, dataBoxHTML, aiHTML, zoomPercent } from '../src/hybrid/templateTools.js';
import { homeHTML } from '../src/hybrid/chapterHome.js';
import { groups, updateStory } from '../src/hybrid/flow.js';
import { forms, formDoc, defaultDoc, toFlow } from '../src/hybrid/documents.js';
import { info, printChars, sourceHasFormat, sourceLine } from '../src/hybrid/markdown.js';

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

test('v6 예시를 수정한 사용자도 자신의 본문과 템플릿 데이터를 유지한다', () => {
  const old = defaultDoc();
  old.cards[1].text = '## 내 글\n**보존**';
  const before = structuredClone(old),
    doc = toFlow(old);
  assert.deepEqual(old, before);
  assert.equal(
    doc.story.text,
    old.cards
      .filter((c) => c.kind === 'markdown')
      .map((c) => c.text)
      .join('\n\n'),
  );
  assert.deepEqual(
    doc.cards.find((c) => c.kind === 'databox').rows,
    old.cards.find((c) => c.kind === 'databox').rows,
  );
  assert.equal(doc.cards[0].background, 'seoul');
  assert.deepEqual(toFlow(doc), doc);
  assert.ok(!doc.story.text.includes('| 요일 |'));
});

test('빈 챕터와 5개 양식 모두 문서 위치가 유효하다', () => {
  for (let i = 0; i < 5; i++)
    for (const withTitle of [true, false]) {
      const doc = toFlow(formDoc('제목', i, withTitle));
      if (i === 0 && !withTitle) {
        assert.equal(doc.story.text, '');
        assert.equal(doc.cards.length, 0);
      }
      for (const c of doc.cards) assert.ok(c.at >= 0 && c.at <= doc.story.text.split('\n').length);
    }
});

test('본문에 줄을 삽입하고 삭제하면 그 뒤에 붙은 템플릿도 이동한다', () => {
  const doc = { story: { text: '첫 줄\n둘째 줄' }, cards: [{ at: 0 }, { at: 1 }] };
  updateStory(doc, '첫 줄\n\n둘째 줄');
  assert.deepEqual(
    doc.cards.map((c) => c.at),
    [0, 2],
  );
  updateStory(doc, '첫 줄\n둘째 줄');
  assert.deepEqual(
    doc.cards.map((c) => c.at),
    [0, 1],
  );
});

test('표와 코드, 목록, 인용문은 각각 하나의 보호 영역으로 인식한다', () => {
  for (const [name, lines] of [
    ['표', ['| a | b |', '| --- | --- |', '| 1 | 2 |']],
    ['코드 블록', ['~~~', '## 코드', '~~~']],
    ['목록', ['- 하나', '- 둘']],
    ['인용문', ['> 하나', '> 둘']],
  ]) {
    const r = groups(['앞', ...lines, '뒤']);
    for (let i = 1; i <= lines.length; i++) assert.deepEqual(r[i], { t: name, a: 1, z: lines.length });
    assert.equal(r.at(-1).t, '');
  }
});

test('원문 모드에서 제목, 이모지, 마크다운 표와 인라인 서식을 문자 그대로 편집한다', () => {
  for (const source of [
    '## 제목',
    '📅 **강조** 다음',
    '| --- | --- |',
    '- [ ] 항목',
    '> 인용',
    '<b>HTML</b>',
    '',
  ]) {
    const { tokens, pre } = sourceLine(source);
    assert.equal(pre, '');
    assert.equal(tokens.length, source.length);
    assert.equal(printChars(tokens), source);
  }
});
test('Markdown 드롭 위치는 서식 기호까지 포함한 원문 오프셋으로 판정한다', () => {
  const line = '📅 **강조** 이후 `코드`';
  for (const part of ['**강조**', '`코드`']) {
    const start = line.indexOf(part);
    assert.equal(sourceHasFormat(line, start), true);
    assert.equal(sourceHasFormat(line, start + part.length - 1), true);
    assert.equal(sourceHasFormat(line, start + part.length), false);
  }
  assert.equal(sourceHasFormat(line, line.indexOf('이후')), false);
});


test('Home 세 보기에서 챕터마다 집 버튼을 분리하고 하나만 선택한다', () => {
  const chapters = forms.map((_, i) => ({ name: '챕터 ' + i, doc: toFlow(formDoc('제목', i)) }));
  const before = JSON.stringify(chapters);
  for (const view of [0, 1, 2]) {
    const html = homeHTML(chapters, 2, false, new Set());
    const buttons = html.match(/<button class="homePin"[^>]+>/g);
    assert.equal(buttons.length, chapters.length);
    assert.equal(buttons.filter(b => b.includes('aria-pressed="true"')).length, 1);
    assert.match(buttons[2], /aria-pressed="true"/);
    assert.doesNotMatch(html.replace(/<[^>]*>/g, ''), /시작 페이지/);
    assert.doesNotMatch(homeHTML(chapters, null, false, new Set()), /class="homePin"[^>]*aria-pressed="true"/);
  }
  assert.equal(JSON.stringify(chapters), before);
});

test('Home 미리보기에서 이름과 본문을 HTML로 해석하지 않는다', () => {
  const name = '<img onerror="test">';
  const doc = toFlow(formDoc(name, 0));
  const html = homeHTML([{ name, doc }], null, false, new Set());
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});

test('기존 표에 열을 추가하면 완료 상태와 값을 유지하고 빈 행을 한 번만 만든다', () => {
  const box = { rows: [[true, '기록', '개발'], [false, '', '']] };
  appendColumn(box);
  assert.deepEqual(fields(box), ['할 일', '분류', '열 3']);
  assert.deepEqual(box.rows[0], [true, '기록', '개발', '']);
  assert.equal(addOrFindRow(box), 1);
  box.rows[1][3] = '새 열만 입력';
  appendColumn(box);
  assert.equal(addOrFindRow(box), 2);
  assert.equal(addOrFindRow(box), 2);
  assert.deepEqual(box.rows[2], [false, '', '', '', '']);
  assert.equal(box.rows.length, 3);
  assert.equal(box.rows[1][3], '새 열만 입력');
  assert.doesNotMatch(dataBoxHTML(box, false), /data-act="addColumn"/);
});

test('사용자 열 이름과 AI 프롬프트는 텍스트로 처리하고 전송은 비활성화한다', () => {
  const box = { columns: ['할 일', '분류', '"><script>'], rows: [[false, '', '', '<script>']] };
  assert.doesNotMatch(dataBoxHTML(box, true), /<script>/);
  const html = aiHTML({ text: '</textarea><script>' }, false);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /readonly/);
  assert.match(html, /disabled>전송/);
});

test('챕터 배율은 50~150 사이의 10 단위를 허용하고 기본값은 100이다', () => {
  for (let n = 50; n <= 150; n += 10) assert.equal(zoomPercent(n), n);
  for (const n of [undefined, 0, 55, 160, '120']) assert.equal(zoomPercent(n), 100);
});

