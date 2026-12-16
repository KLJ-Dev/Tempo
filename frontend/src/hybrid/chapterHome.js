import { $, $$, E, I } from './dom.js';
import { forms, formDoc, toFlow } from './documents.js';
import { migrateBlocks, blockRows } from './blockLayout.js';
import { migrateCanvas, COLS, bottom, plain } from './templateCanvas.js';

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
  const parts = (doc.story?.text||'')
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
  const total=Math.max(1,bottom(doc.cards));
  const content=doc.canvasVersion===1
    ?'<span class="snapshotCanvas">'+doc.cards.slice(0,24).map((c,i)=>{const r=c.placement;return '<span class="snapshotPlace'+(plain(c)?' snapshotText':'')+'" style="left:'+r.x/COLS*100+'%;top:'+r.y/total*100+'%;width:'+r.w/COLS*100+'%;height:'+r.h/total*100+'%">'+blocks[i].html+'</span>';}).join('')+'</span>'
    :doc.blockVersion===1?blockRows(doc.cards).slice(0,8).map(row=>'<span class="snapshotRow">'+row.map(c=>blocks[doc.cards.indexOf(c)].html).join('')+'</span>').join('')
    :[...blocks,...parts].sort((a,b)=>a.at-b.at).slice(0,12).map(v=>v.html).join('');
  return (
    '<span class="snapshot" aria-hidden="true">' +
    (content || (sample ? I('plus', 24) : '빈 페이지')) +
    '</span>'
  );
}

export function homeHTML(chapters, pinned, managing, selected) {
  const cards = chapters.map(({ name, doc }, i) => {
    const home = i === pinned;
    const checked = selected.has(i);
    const action = home ? '홈 모먼트 지정 해제' : '홈 모먼트로 설정';
    const [title, , icon] = forms[doc.form] || ['자유 양식', '', 'book'];
    return `<article class="chapterCard${managing && checked ? ' selected' : ''}">
      ${managing ? `<button class="chapterSelect" role="checkbox" aria-checked="${checked}" aria-label="${E(name)} 선택" data-act="chapterSelect" data-index="${i}">${checked ? I('check', 16) : ''}</button>` : ''}
      <button class="chapterOpen" data-act="choose" data-index="${i}" aria-label="${E(name)}">
        <span class="chapterInfo"><span class="chapterIcon tone${forms[doc.form] ? Number(doc.form) : 1}">${I(icon, 22)}</span>
        <span><strong>${E(name)}</strong><small>${E(title)}</small></span></span>
      </button>
      <button class="homePin" data-act="homePin" data-index="${i}" aria-pressed="${home}" title="${action}" aria-label="${E(name)} ${action}">${I('home', 21)}</button>
      ${managing ? `<button class="chapterDelete" data-act="chapterDelete" data-index="${i}" title="삭제" aria-label="${E(name)} 삭제">${I('trash', 20)}</button>` : ''}
    </article>`;
  }).join('');
  const all = chapters.length > 0 && selected.size === chapters.length;
  return `<div class="homeTools"><h1>Moments</h1>
    <div class="chapterCommands"><button class="flat" data-act="chapterManage" aria-pressed="${managing}" ${!chapters.length && !managing ? 'disabled' : ''}>${managing ? I('check', 17) + '완료' : I('edit', 17) + '수정'}</button>
    <button class="btn" data-act="make">${I('plus', 18)}생성</button></div></div>
    <div class="chapterListTools">${managing && chapters.length ? `<button class="selectAll" data-act="chapterSelectAll" role="checkbox" aria-checked="${all ? 'true' : selected.size ? 'mixed' : 'false'}"><span class="chapterSelect">${all ? I('check', 16) : selected.size ? I('minus', 16) : ''}</span>전체 선택</button>
      ${selected.size ? `<button class="flat danger" data-act="chapterDeleteSelected">선택 삭제 (${selected.size})</button>` : ''}` : `<small>전체 ${chapters.length}개 모먼트</small>`}</div>
    <div class="chapterCards list">${cards || '<div class="chapterEmpty">등록된 모먼트가 없습니다.<button class="btn" data-act="make">새 모먼트 만들기</button></div>'}</div>`;
}

// Preserve existing chapter order and remap every index-based reference.
export function removeChapters(chapters, current, pinned, links, indices) {
  const removed = new Set(indices);
  const map = new Map();
  const remaining = chapters.filter((_, i) => {
    if (removed.has(i)) return false;
    map.set(i, map.size);
    return true;
  });
  const nextPinned = pinned === null ? null : (map.get(pinned) ?? (remaining.length ? 0 : null));
  const nextCurrent = map.get(current) ?? (remaining.length ? (nextPinned ?? 0) : -1);
  const nextLinks = links.flatMap((key) => {
    if (!/^c\d+$/.test(key)) return [key];
    const mapped = map.get(Number(key.slice(1)));
    return mapped === undefined ? [] : ['c' + mapped];
  });
  return { chapters: remaining, current: nextCurrent, pinned: nextPinned, links: nextLinks };
}

export function initChapterDialog(dialog, listen, onCreate) {
  const sampleNames = ['새 모먼트', '나의 일상', '이번 주 계획', '프로젝트 노트', '오늘의 기록'];
  const sample = (i, name, title) => {
    const doc = toFlow(formDoc(name, i, title));
    // Keep the right-hand work table beside the decisions in the compact sample.
    if (i === 3) doc.cards[0].at = doc.story.text.split('\n').indexOf('## 결정 사항');
    return preview(migrateCanvas(doc), true);
  };
  dialog.innerHTML = `<form>
    <div class="chapterHeading"><h2 id="newTitle">새 모먼트</h2><button type="button" class="icon" aria-label="닫기">${I('close', 22)}</button></div>
    <div class="chapterBody">
    <label for="newChapter">모먼트 이름</label>
    <input id="newChapter" required maxlength="42" autocomplete="off" placeholder="모먼트 이름을 입력하세요">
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
      name.setCustomValidity('모먼트 이름을 입력하세요.');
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
