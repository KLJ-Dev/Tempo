import { visibleRows, calculatedValue } from './coreMoments.js';
import { E, I } from './dom.js';
import { columnDesign, columnHeader, hybridTracks } from './columnDesign.js';

// Keep the original row layout: completion flag first, then one value per visible field.
export function fields(c) {
  return c.columns ?? ['할 일', '분류'];
}
export function appendColumn(c) {
  if(c.columnsLocked===true)return;
  c.columns = [...fields(c), '열 ' + (fields(c).length + 1)];
  for (const row of c.rows) row.push('');
}
export function addOrFindRow(c) {
  const blank = c.rows.findIndex((row) => row.slice(1).every((value) => !value.trim()));
  if (blank >= 0) return blank;
  return c.rows.push([false, ...fields(c).map(() => '')]) - 1;
}
export function dataBoxHTML(c, editing, date = '') {
  const columns = fields(c);
  const locked = editing ? '' : 'readonly';
  const structureEditing=editing&&c.columnsLocked!==true;
  const headers = columns
    .map(
      (name, j) =>
        columnHeader('col:'+j,`<input class="columnName" data-column="${j}" aria-label="${j + 1}열 이름"
      maxlength="80" placeholder="열 ${j + 1}" value="${E(name)}" ${structureEditing ? '' : 'readonly'}>`,structureEditing),
    )
    .join('');
  const body = visibleRows(c,date)
    .map(({row,index:i}) => {
      const cells = columns
        .map((name, j) => {
          const calculated=calculatedValue(c,row,j+1,date);
          const value = calculated ?? row[j + 1] ?? '';
          const tag = j === 1 && ['개발', '운동', '일상'].includes(value) ? value : '';
          const s=columnDesign(c,'col:'+j), attrs=`data-db-col="col:${j}" data-field="${j+1}" aria-label="${i+1}행 ${E(name||'열 '+(j+1))}" style="text-align:${s.align}" ${calculated!==undefined?'readonly':locked} ${calculated!==undefined?'data-computed="true"':''} maxlength="${c.hideCompletion?2000:j===1?12:200}" placeholder="${E(name)}" autocomplete="off"`;
          const cls=(j===1?'tagInp '+tag:'cell')+(s.wrap?' dbWrap':'')+' dbValue';
          return s.wrap?`<textarea class="${cls}" rows="2" ${attrs}>${E(value)}</textarea>`:`<input class="${cls}" ${attrs} value="${E(value)}">`;
        })
        .join('');
      return `<div class="tableRow ${row[0] ? 'done' : ''}" data-row="${i}">
      <button role="checkbox" aria-checked="${row[0]}" data-act="done" class="check" ${c.hideCompletion?'hidden':''}
        aria-label="${E(row[1] || columns[0])} 완료">${I('check', 14)}</button>
      ${cells}<button class="delRow" data-act="delRow" aria-label="${i + 1}행 삭제" title="행 삭제">${I('minus', 14)}</button></div>`;
    })
    .join('');
  const layout=hybridTracks(c,columns,editing);
  return `<div class="dataScroll"><div class="dataGrid ${c.hideCompletion?'coreTable':''} ${editing ? 'dataGridEditing' : ''}" style="--more:${columns.length - 2};--tracks:${layout.tracks};min-width:${layout.min}px">
    <div class="tableRow top"><span></span>${headers}${structureEditing ? '<button type="button" class="rowAdd edgeColumnAdd" data-act="addColumn" aria-label="열 추가" title="열 추가">' + I('plus', 16) + '</button>' : ''}</div>${body}
    ${editing ? '<div class="edgeRowAdd"><button type="button" class="rowAdd" data-act="addRow" aria-label="행 추가" title="행 추가">' + I('plus', 16) + '</button></div>' : ''}
    </div></div>`;
}

export function aiHTML(c, editing) {
  return `<div class="aiBody">
    <textarea aria-label="AI 프롬프트" class="aiPrompt" placeholder="프롬프트를 작성하세요" maxlength="20000" ${editing ? '' : 'readonly'}>${E(c.text || '')}</textarea>
    <div><small>플러그인 미연결</small><button class="btn" disabled>전송</button></div>
  </div>`;
}

export function zoomPercent(value) {
  return Number.isInteger(value) && value >= 50 && value <= 150 && value % 10 === 0 ? value : 100;
}

export function settingsHTML(name, zoom, margin=10) {
  return `<label>모먼트 이름<input id="chapterRename" maxlength="42" value="${E(name)}"></label>
    <div class="zoomLine">본문 배율
      <button class="icon" data-act="zoomDown" aria-label="배율 줄이기" ${zoom === 50 ? 'disabled' : ''}>${I('minus')}</button>
      <output id="chapterZoom" aria-live="polite">${zoom}%</output>
      <button class="icon" data-act="zoomUp" aria-label="배율 늘리기" ${zoom === 150 ? 'disabled' : ''}>${I('plus')}</button>
    </div>
    <label class="chapterMarginLabel">좌우 여백 (한쪽 기준 %) <input id="chapterMargin" type="number" min="0" max="30" step="1" value="${margin}"></label>
    <div class="popRow"><button class="flat" data-act="zoomReset">100%로 복원</button><button class="btn primary" data-act="saveChapter">적용</button></div>
    <div class="popDanger"><button class="flat danger" data-act="discardChapter">${I('undo', 16)}수정 취소</button></div>`;
}
