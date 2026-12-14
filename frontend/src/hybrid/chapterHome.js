import { $, $$, E, I } from './dom.js';
import { forms, formDoc, toFlow } from './documents.js';

const views = [
  ['list', '리스트형'],
  ['windows', '창형'],
  ['grid', '요약형'],
];

function excerpt(text) {
  return E(
    text
      .replace(/^[#> -]+/gm, '')
      .replace(/\*\*/g, '')
      .trim()
      .slice(0, 140),
  );
}

// A read-only projection. Never mount editor controls or duplicate IDs in the overview.
function preview(doc, sample = false) {
  const parts = doc.story.text
    .split('\n')
    .map((line, i) =>
      line.trim()
        ? {
            at: i,
            html: /^#+ /.test(line)
              ? '<strong>' + excerpt(line) + '</strong>'
              : '<span>' + excerpt(line) + '</span>',
          }
        : null,
    )
    .filter(Boolean);
  const blocks = doc.cards.map((c) => {
    let html;
    if (c.kind === 'databox') {
      const rows = c.rows.filter((r) => r[1]).slice(0, 3);
      html =
        '<b>' +
        E(c.title) +
        '</b>' +
        (rows.length
          ? rows.map((r) => '<span>' + (r[0] ? '☑ ' : '☐ ') + E(r[1]) + '</span>').join('')
          : '<i></i><i></i><i></i>');
    } else if (c.kind === 'calendar') {
      html = '<b>' + E(c.ym[1] + 1) + '월</b><span class="monthDots">' + '<i></i>'.repeat(28) + '</span>';
    } else {
      const url = c.background === 'seoul' ? null : c.background || c.url;
      html =
        (url
          ? '<img loading="lazy" alt="" src="' + E(url) + '">'
          : c.kind === 'image'
            ? I('image', 26)
            : '') + (c.text ? '<strong>' + excerpt(c.text) + '</strong>' : '');
    }
    const side = ['left', 'right'].includes(c.side) ? c.side : 'center';
    return {
      at: c.at,
      html:
        '<span class="snapshotBlock ' +
        side +
        ' ' +
        (c.kind === 'image' ? 'picture' : c.background === 'seoul' ? 'seoul' : '') +
        '">' +
        html +
        '</span>',
    };
  });
  const content = [...blocks, ...parts]
    .sort((a, b) => a.at - b.at)
    .slice(0, 12)
    .map((v) => v.html)
    .join('');
  return (
    '<span class="snapshot" aria-hidden="true">' +
    (content || (sample ? I('plus', 24) : '빈 페이지')) +
    '</span>'
  );
}

export function homeHTML(chapters, pinned, view) {
  const controls = views
    .map(
      ([icon, label], i) =>
        `<button data-act="homeView" data-index="${i}" title="${label}" aria-label="${label}" aria-pressed="${i === view}">${I(icon, 20)}</button>`,
    )
    .join('');
  const cards = chapters
    .map(({ name, doc }, i) => {
      const selected = i === pinned;
      const action = selected ? '홈 챕터 지정 해제' : '홈 챕터로 설정';
      const [title, , icon] = forms[doc.form] || ['자유 양식', '', 'book'];
      return `<article class="chapterCard">
      <button class="chapterOpen" data-act="choose" data-index="${i}" aria-label="${E(name)}">
      <span class="chapterInfo"><span class="chapterIcon tone${forms[doc.form] ? Number(doc.form) : 1}">${I(icon, 22)}</span>
      <span><strong>${E(name)}</strong><small>${E(title)}</small></span></span>
      ${view ? preview(doc) : ''}</button>
      <button class="homePin" data-act="homePin" data-index="${i}" aria-pressed="${selected}" aria-label="${E(name)} ${action}">${I('home', 21)}</button>
    </article>`;
    })
    .join('');
  return `<div class="homeTools"><h1>Chapters</h1><small>${chapters.length}개 챕터</small>
    <div role="group" aria-label="챕터 보기">${controls}</div>
    <button class="mobileCreate" aria-label="새 챕터" data-act="make">${I('plus', 21)}</button></div>
    <div class="chapterCards ${views[view][0]}">${cards}</div>`;
}

export function initChapterDialog(dialog, listen, onCreate) {
  const sampleNames = ['새 챕터', '나의 일상', '이번 주 계획', '프로젝트 노트', '오늘의 기록'];
  const sample = (i, name, title) => {
    const doc = toFlow(formDoc(name, i, title));
    // Keep the right-hand work table beside the decisions in the compact sample.
    if (i === 3) doc.cards[0].at = doc.story.text.split('\n').indexOf('## 결정 사항');
    return preview(doc, true);
  };
  dialog.innerHTML = `<form>
    <div class="chapterHeading"><h2 id="newTitle">새 챕터</h2><button type="button" class="icon" aria-label="닫기">${I('close', 22)}</button></div>
    <div class="chapterBody">
    <label for="newChapter">챕터 이름</label>
    <input id="newChapter" required maxlength="42" autocomplete="off" placeholder="챕터 이름을 입력하세요">
    <fieldset><legend>시작 양식</legend><div class="chapterOptions">${forms
      .map(
        ([name], i) => `<label>
      <input type="radio" name="form" value="${i}" ${i === 0 ? 'checked' : ''}>
      <span class="miniPage">${sample(i, sampleNames[i], i !== 0)}<span class="chosen">${I('check', 15)}</span></span>
      ${name}</label>`,
      )
      .join('')}</div></fieldset>
    <div class="chapterDetail"></div></div>
    <div class="chapterFoot"><label><input type="checkbox" id="withTitle">본문에 제목 넣기</label>
    <button type="button" class="flat">취소</button><button class="btn primary" type="submit">만들기</button></div></form>`;
  const form = $('form', dialog),
    name = $('#newChapter', dialog),
    title = $('#withTitle', dialog);
  const index = () => Number($('input:checked[type=radio]', dialog).value);
  function refresh() {
    const i = index();
    $('.chapterDetail', dialog).innerHTML =
      `<div><strong>${forms[i][0]}</strong><p>${forms[i][1]}</p></div>${sample(i, name.value.trim() || sampleNames[i], title.checked)}`;
  }
  listen(form, 'input', (e) => {
    if (e.target.type === 'radio') title.checked = index() !== 0;
    name.setCustomValidity('');
    refresh();
  });
  listen(form, 'submit', (e) => {
    e.preventDefault();
    if (!name.value.trim()) {
      name.setCustomValidity('챕터 이름을 입력하세요.');
      name.reportValidity();
      return;
    }
    dialog.close();
    onCreate(name.value.trim(), index(), title.checked);
  });
  for (const button of $$('button[type=button]', dialog)) listen(button, 'click', () => dialog.close());
  return () => {
    form.reset();
    name.setCustomValidity('');
    refresh();
    dialog.showModal();
    $('.chapterBody', dialog).scrollTop = 0;
    if (innerWidth > 760) name.focus();
  };
}
