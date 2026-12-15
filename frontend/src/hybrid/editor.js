import {
  fields,
  appendColumn,
  addOrFindRow,
  dataBoxHTML,
  aiHTML,
  settingsHTML,
  zoomPercent,
} from './templateTools.js';
import { $, $$, E, I, bIcon } from './dom.js';
import { columnDesign, setColumnDesign, clampWidth, fitWidth, hybridTracks, designForm } from './columnDesign.js';
import { isStandard, standardHTML, updateStandard, standardAction, output as standardOutput, timerText } from './standardTemplates.js';
import { ensureIdentity, dataset, validSource, createDraft, chooseSource, saveConnection, connectionHTML, connectionPreview, linkedHTML } from './dataConnection.js';
import { info, printChars, sourceLine, sourceHasFormat } from './markdown.js';
import { defs, clamp, copy, make, formDoc, toFlow } from './documents.js';
import { exampleChapters, loadExampleWorkspace, EXAMPLE_REVISION } from './exampleChapters.js';
import { updateStory, groups } from './flow.js';
import { resizeEdges, horizontalGeometry, flowPresentation, clearFlowPosition, pointerGhostRect, dropTargetKey, relativeTargetRect, viewportTargetRect } from './dragGeometry.js';
import { homeHTML, initChapterDialog, removeChapters } from './chapterHome.js';
import scene from './cover.svg';

export function mountEditor() {
  const lifecycle = new AbortController();
  function listen(target, event, handler, options = {}) {
    target.addEventListener(event, handler, {
      ...(typeof options === 'boolean' ? { capture: options } : options),
      signal: lifecycle.signal,
    });
  }
  document.body.classList.add('reading');
  $$('[data-i]').forEach((e) => (e.innerHTML = I(e.dataset.i)));
  function toast(t) {
    clearTimeout(toastTimer);
    $('#toast').textContent = t;
    $('#toast').classList.add('on');
    toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 2400);
  }
  function palette(movable) {
    return Object.entries(defs)
      .map(
        ([kind, [name, en, icon]]) =>
          `<button class="pal ${kind}" data-act="new" data-kind="${kind}" ${movable ? 'data-new="' + kind + '"' : ''} title="${movable ? '본문에 끌어 놓기 또는 클릭하여 추가' : '클릭하여 추가'}"><span class="swatch">${I(icon)}</span>${name} <span class="aux">${en}</span>${I('plus', 16)}</button>`,
      )
      .join('');
  }
  const week = ['일', '월', '화', '수', '목', '금', '토'];
  const selectedDates = new Map();
  const selectionKey = (c) => current + ':' + c.id;
  const selectedDay = (c) => {
    const [y, m] = c.ym, now = new Date();
    const chosen = selectedDates.get(selectionKey(c));
    return chosen?.[0] === y && chosen?.[1] === m ? chosen[2] : (now.getFullYear() === y && now.getMonth() === m ? now.getDate() : 1);
  };
  const memoLines = (value) => String(value ?? '').split(/\r?\n/).filter(line => line.trim());
  function calHTML(c) {
    const now = new Date();
    let [y, m] = c.ym,
      start = new Date(y, m, 1).getDay(),
      count = new Date(y, m + 1, 0).getDate();
    let h =
      '<div class="week">' +
      week.map((x) => '<span>' + x + '</span>').join('') +
      '</div><div class="days">' +
      '<i></i>'.repeat(start);
    for (let d = 1; d <= count; d++) {
      const k = [y, m, d].join('-'),
        ev = c.events[k],
        lab = `${y}년 ${m + 1}월 ${d}일 ${ev || '일정 입력'}`;
      h += `<button class="day ${c.showSelectedMemos === true && d === selectedDay(c) ? 'memoSelected' : ''} ${ev ? 'event' : ''} ${k === [now.getFullYear(), now.getMonth(), now.getDate()].join('-') ? 'today' : ''}" data-act="day" data-day="${d}" aria-pressed="${d === selectedDay(c)}" title="${E(lab)}" aria-label="${E(lab)}">${d}</button>`;
    }
    h += '</div>';
    if (c.showSelectedMemos !== true) return h;
    const day = selectedDay(c), memos = memoLines(c.events[[y, m, day].join('-')]);
    return h + `<section class="calendarMemos" aria-label="선택 날짜 메모"><div class="calendarMemoHead"><b>${m + 1}월 ${day}일</b><span>메모 ${memos.length}개</span><button class="flat" data-act="dayGo" data-id="${E(c.id)}" data-day="${day}">메모 수정</button></div><div class="calendarMemoList">${memos.length ? memos.map(memo => `<div class="calendarMemoCard">${E(memo)}</div>`).join('') : '<p class="calendarMemoEmpty">등록된 메모가 없습니다.</p>'}</div></section>`;
  }
  function natural(c) {
    return c.kind === 'calendar'
      ? (c.showSelectedMemos === true ? 435 : 286)
      : c.kind === 'databox'
        ? Math.min(620, (editing ? 140 : 115) + 40 * (c.connection ? dataset(D.cards,c).rows.length : c.rows.length))
        : c.kind==='button'?100:194;
  }
  function cardHTML(c, side = '', style = '') {
    if (['markdown', 'textbox', 'image'].includes(c.kind)) return special(c);
    const isCal = c.kind === 'calendar',
      t = c.kind === 'databox',
      head = isCal ? (c.custom ? c.title + ' · ' : '') + c.ym[0] + '년 ' + (c.ym[1] + 1) + '월' : c.title;
    return `<article class="widget ${c.kind}" data-id="${c.id}" ${side ? 'data-side="' + side + '"' : ''} style="${style}" aria-label="${E(head)}">
 <div class="wHead">
 <span class="swatch">${I(defs[c.kind][2])}</span><b>${E(head)}</b>
 ${t ? '<span class="count">' + (c.connection ? dataset(D.cards,c).rows.length + '개 연결' : c.rows.filter((r) => r[0]).length + ' / ' + c.rows.length) + '</span>' : ''}
 <span class="spacer"></span>${t && c.columnsLocked===true ? '<span class="dbLockIcon" role="img" aria-label="열 구조 잠김" title="열 구조 잠김">'+I('lock',16)+'</span>' : ''}${isCal ? '<div class="navMonth">' + bIcon('prevMonth', 'prev', '이전 달') + bIcon('nextMonth', 'next', '다음 달') + '</div>' : ''}
 <div class="wActions" role="group" aria-label="템플릿 도구"><button class="icon grip" data-grab="${c.id}" title="드래그하여 이동 · 방향키로 한 단계 이동" aria-label="${E(head)} 이동">${I('grip', 21)}</button>${bIcon('edit', 'edit', head + ' 설정')}</div></div>
 <div class="wBody">${isCal ? calHTML(c) : t ? (c.connection ? linkedHTML(D.cards,c,editing) : dataBoxHTML(c, editing)) : isStandard(c.kind) ? standardHTML(c,D.cards,editing) : aiHTML(c, editing)}</div>
 <button data-resize="${c.id}" class="grabSize" aria-label="${E(head)} 크기 조절" title="끌거나 방향키로 크기 조절">${I('size', 17)}</button>
 </article>`;
  }
  function placePop() {
    if (pop.hidden || !anchor) return;
    let r = anchor.getBoundingClientRect(),
      h = pop.offsetHeight,
      w = pop.offsetWidth;
    let left = clamp(r.right - w, 12, window.innerWidth - w - 12),
      top = r.bottom + 8;
    if (anchor?.closest('#rail')) {
      left = window.innerWidth > 720 ? Math.min(r.right + 16, innerWidth - w - 10) : r.left;
      top = r.top;
    }
    if (top + h > innerHeight - 10 && r.top >= h + 16) top = r.top - 8 - h;
    pop.style.top = clamp(top, 8, innerHeight - h - 8) + 'px';
    pop.style.left = clamp(left, 10, innerWidth - w - 10) + 'px';
  }
  function setRailPopup(button, expanded) {
    if (!button?.matches('#rail .jump,[data-act=chapterMenu]')) return;
    button.setAttribute('aria-expanded', String(expanded));
  }
  function showPop(a, title, html, cls = '') {
    setRailPopup(anchor, false);
    anchor = a;
    setRailPopup(anchor, true);
    pop.className = cls;
    pop.innerHTML = `<div class="popTitle">${E(title)}${bIcon('close', 'close', '닫기')}</div>${html}`;
    pop.hidden = false;
    pop.scrollTop = 0;
    placePop();
  }
  function closePop() {
    setRailPopup(anchor, false);
    draftBox = null;
    draftConnection = null;
    draftColumn = null;
    pendingChapterDelete = [];
    pop.hidden = true;
    pop.innerHTML = '';
    anchor = null;
  }
  let draftConnection = null;
  let selectedColumn=null, columnDrag=null, draftColumn=null;
  function columnInfo(c,key) {
    if(c.connection){const d=dataset(D.cards,c),f=d.fields.find(x=>x.id===key);return f?{name:f.name,values:d.rows.map(r=>r.values[key])}:null;}
    const i=Number(key.slice(4));return /^col:\d+$/.test(key)&&i<fields(c).length?{name:fields(c)[i],values:c.rows.map(r=>r[i+1])}:null;
  }
  function paintColumnSelection(){
    for(const el of $$('[data-db-col]',paper))el.classList.toggle('dbSelected',editing&&card(el.closest('.widget')?.dataset.id)?.columnsLocked!==true&&selectedColumn?.chapter===current&&el.closest('.widget')?.dataset.id===selectedColumn.id&&el.dataset.dbCol===selectedColumn.key);
  }
  function selectColumn(c,key){if(!c||c.columnsLocked===true||!columnInfo(c,key))return;selectedColumn={chapter:current,id:c.id,key};paintColumnSelection();}
  function columnWidth(c,key){const el=$$('.dbColumnHead',getEl(c.id)).find(x=>x.dataset.dbCol===key);return el?.offsetWidth||columnDesign(c,key).width||120;}
  function fitColumn(c,key,name){const info=columnInfo(c,key);if(!info)return 120;const ctx=document.createElement('canvas').getContext('2d'),header=$$('.dbColumnHead',getEl(c.id)).find(x=>x.dataset.dbCol===key);if(ctx&&header){const css=getComputedStyle(header);ctx.font=css.font||'14px sans-serif';}return fitWidth(name??info.name,info.values,v=>ctx?ctx.measureText(v).width:v.length*12);}
  function renameColumn(c,key,name){
    if(!c.connection){c.columns??=[...fields(c)];c.columns[Number(key.slice(4))]=name;return;}
    const extra=c.connection.extra.find(x=>'extra:'+x.id===key);if(extra){extra.name=name;return;}
    const link=c.connection;if(link.keepNames){for(const field of dataset(D.cards,c).fields){if(link.fields[field.id])link.fields[field.id].alias=field.name;}link.keepNames=false;}
    if(link.fields[key])link.fields[key].alias=name;
  }
  function previewColumnWidth(c,key,width){const root=getEl(c.id);if(!root)return;if(!c.connection){const grid=$('.dataGrid',root),s=hybridTracks(c,fields(c),editing,key,width);if(grid){grid.style.setProperty('--tracks',s.tracks);grid.style.minWidth=s.min+'px';}}else{const table=$('.dbSizedTable',root),track=table&&$$('[data-db-track]',table).find(x=>x.dataset.dbTrack===key);if(track){track.style.width=width+'px';const total=dataset(D.cards,c).fields.reduce((n,f)=>n+(f.id===key?width:columnDesign(c,f.id).width??120),0)+(editing?32:0);table.style.width=table.style.minWidth=total+'px';}}}

  function paintConnection(c) {
    const panel = $('#connectionSettings', pop);
    if (panel && draftConnection) { panel.innerHTML = connectionHTML(D.cards,c,draftConnection); placePop(); }
  }
  function buttonSettings(c){
    const s=c.standard, target=D.cards.find(x=>x.dataUid&&x.dataUid===s.targetUid);
    const options=D.cards.filter(x=>x!==c).map(x=>'<option value="'+E(x.id)+'" '+(x===target?'selected':'')+'>'+E(label(x))+'</option>').join('');
    return '<label>실행 동작<select id="buttonAction"><option value="message" '+(s.action==='message'?'selected':'')+'>안내 메시지</option><option value="navigate" '+(s.action==='navigate'?'selected':'')+'>이 챕터의 템플릿으로 이동</option></select></label><label id="buttonMessageField" '+(s.action==='navigate'?'hidden':'')+'>메시지<input id="buttonMessage" maxlength="160" value="'+E(s.message??'')+'"></label><label id="buttonTargetField" '+(s.action==='navigate'?'':'hidden')+'>이동 대상<select id="buttonTarget"><option value="">선택</option>'+options+'</select></label>';
  }
  function editCard(a, c) {
    const text = isText(c),
      title = text ? (c.kind === 'textbox' ? '텍스트 박스' : 'Markdown') : defs[c.kind][1];
    const name = text ? label(c) : c.title;
    showPop(
      a,
      title + ' 설정',
      `<label>이름<input id="rename" maxlength="60" value="${E(name)}"></label>
 ${text ? textSettings(c) : ''}
 ${c.kind === 'calendar' ? `<label class="calendarMemoOption"><input type="checkbox" id="showSelectedMemos" ${c.showSelectedMemos === true ? 'checked' : ''}> 선택 날짜 메모 표시</label>` : ''}
 ${c.kind === 'databox' ? `<label class="dbWrapOption"><input type="checkbox" id="columnLock" ${c.columnsLocked===true?'checked':''}> 열 구조 잠금</label><small>잠금 중에도 행과 셀은 편집할 수 있습니다.</small><fieldset id="connectionLockArea" class="connectionSettings dbLockArea" ${c.columnsLocked===true?'disabled':''}><legend>데이터 연결</legend><div id="connectionSettings"></div></fieldset>` : ''}
 ${c.kind === 'button' ? buttonSettings(c) : ''}
 <div class="popRow"><button class="flat" data-act="autoHeight">높이 맞춤</button><button data-act="applyName" class="btn primary">적용</button></div>
 <div class="popDanger"><button data-act="del" class="flat danger">${I('trash', 16)}템플릿 삭제</button></div>`,
    );
    pop.dataset.id = c.id;
    if (text) {
      draftBox = { id: c.id, bg: c.background || '', name };
      paintBg();
    }
    if (c.kind === 'databox') { draftConnection = createDraft(D.cards,c); paintConnection(c); }
    // Opening settings is not a text-input action. Let the user focus a field.
  }
  function dayEdit(a, c) {
    const day = a.dataset.day,
      [y, m] = c.ym,
      k = [y, m, day].join('-');
    showPop(
      a,
      `${y}년 ${m + 1}월 ${day}일`,
      `<label>메모 (한 줄에 하나)<textarea id="eventName" maxlength="${Math.max(2000, String(c.events[k] ?? '').length)}" rows="4" placeholder="메모 입력">${E(c.events[k] ?? '')}</textarea></label><div class="popRow">${c.events[k] ? '<button data-act="clearDay" class="flat danger">일정 삭제</button>' : ''}<button class="btn primary" data-act="setDay">저장</button></div>`,
    );
    pop.dataset.id = c.id;
    pop.dataset.k = k;
    $('#eventName').focus();
  }
  const KEY = 'tempo:workspace:hybrid:v2';
  const paper = $('#paper'),
    pop = $('#pop');
  const card = (id) => (id === 'story' ? D.story : D.cards.find((c) => c.id === id)),
    getEl = (id) => (id === 'story' ? $('.story', paper) : $('.widget[data-id="' + id + '"]', paper));
  const rect = (e) => e.getBoundingClientRect(),
    small = () => paper.clientWidth < 530;

  let chapters = exampleChapters(),
    current = 0,
    homeView = 0,
    managingChapters = false,
    selectedChapters = new Set(),
    pendingChapterDelete = [],
    pinned = null,
    atChapters = false,
    links = ['records', 'calendar', 'databox'];
  const openDoc = (ch) => ({ ...copy(ch.doc), chapterName: ch.name });
  const emptyDoc = () => openDoc({ name: '', doc: toFlow(formDoc('', 0, false)) });
  let D = openDoc(chapters[0]),
    quick = true,
    editing = false,
    rawOpen = false,
    showGuides = true,
    drag = null,
    anchor,
    toastTimer,
    prevState = null,
    liveBase = null,
    liveTimer,
    undo = [],
    redo = [],
    pastStack = null,
    lastSaved = true,
    swallow = false;
  let storageReadable = true;
  try {
    const {local,replaced}=loadExampleWorkspace(localStorage,KEY);
    if (local && (!Array.isArray(local.chapters) || !local.chapters.every(ch => typeof ch?.name === 'string' && Array.isArray(ch?.doc?.cards)) || !Array.isArray(local.links)))
      throw new Error('Invalid workspace');
    if (local) {
      chapters = local.chapters.map((ch) => ({ ...ch, doc: toFlow(ch.doc) }));
      if (Number.isInteger(local.pinned) && chapters[local.pinned]) pinned = local.pinned;
      current = chapters.length ? (pinned ?? 0) : -1;
      atChapters = replaced || !chapters.length;
      D = chapters.length ? openDoc(chapters[current]) : emptyDoc();
      links = local.links;
      quick = local.quick ?? true;
      showGuides = local.showGuides ?? true;
    }
  } catch {
    storageReadable = false;
    lastSaved = false;
  }
  function setStatus() {
    $('#saved').innerHTML =
      I(editing ? 'edit' : 'save', 17) +
      (editing ? '완료를 누르면 저장됩니다' : lastSaved ? '이 브라우저에 저장됨' : '이 창에서만 유지됨');
  }
  function persist() {
    if (!editing && chapters[current]) {
      chapters[current].name = D.chapterName;
      chapters[current].doc = copy(D);
      delete chapters[current].doc.chapterName;
    }
    if (!storageReadable) {
      setStatus();
      return;
    }
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ exampleRevision: EXAMPLE_REVISION, chapters, current, links, quick, showGuides, pinned, homeView }),
      );
      lastSaved = true;
    } catch {
      lastSaved = false;
    }
    setStatus();
  }
  function historyButtons() {
    $('[data-act=undo]').disabled = !undo.length && !liveBase;
    $('[data-act=redo]').disabled = !redo.length;
  }
  function record(prev) {
    if (!prev || JSON.stringify(prev) === JSON.stringify(D)) return;
    undo.push(prev);
    if (undo.length > 60) undo.shift();
    redo = [];
    historyButtons();
    if (!editing) persist();
  }
  function commitLive() {
    clearTimeout(liveTimer);
    if (liveBase) {
      let b = liveBase;
      liveBase = null;
      record(b);
    }
    historyButtons();
  }
  function live() {
    if (!liveBase) liveBase = copy(D);
    clearTimeout(liveTimer);
    liveTimer = setTimeout(commitLive, 640);
    historyButtons();
  }
  function change(fn, redraw = true) {
    commitLive();
    const p = copy(D);
    fn();
    record(p);
    if (redraw) render();
  }
  function step(back) {
    if (drag) return;
    commitLive();
    let from = back ? undo : redo,
      to = back ? redo : undo;
    if (!from.length) return;
    to.push(copy(D));
    D = from.pop();
    closePop();
    render();
    if (!editing) persist();
  }
  const navItem = (act, icon, name, attrs = '', extra = '') =>
    `<button class="jump" data-act="${act}" ${attrs}>${I(icon, 18)}<span>${E(name)}</span>${extra}</button>`;
  function options() {
    return [
      ['records', 'archive', '기록 모아보기'],
      ['calendar', 'calendar', '캘린더'],
      ['databox', 'tasks', '업무관리'],
      ...chapters.map((c, i) => ['c' + i, 'book', c.name]),
    ];
  }
  function sidebar() {
    if (anchor?.matches('#rail .jump')) closePop();
    $('#chapterName').textContent = atChapters ? 'Chapters' : D.chapterName;
    $('#chapterName').title = $('#chapterName').textContent;
    $('#mainnav').innerHTML =
      navItem('create', 'plus', '새로 만들기', 'aria-expanded="false"', I('next', 15)) +
      navItem('home', 'home', 'Home', !atChapters && current === (pinned ?? 0) ? 'aria-current="page"' : '') +
      navItem('none', 'search', '검색', 'disabled') +
      navItem('none', 'plug', '플러그인', 'disabled') +
      navItem('chapters', 'book', 'Chapters', atChapters ? 'aria-current="page"' : '') +
      navItem('grid', 'grid', '기존 그리드');
    $('#links').innerHTML =
      links
        .map((key) => {
          const o = options().find((v) => v[0] === key);
          if (!o) return '';
          return `<div class="shortrow">${navItem('shortcut', o[1], o[2], 'data-key="' + key + '"' + (key === 'records' ? ' aria-expanded="false"' : ''))}<button class="icon" data-act="unlink" data-key="${key}" aria-label="${E(o[2])} 바로가기 제거" title="바로가기 제거">${I('minus', 15)}</button></div>`;
        })
        .join('') + navItem('pluslink', 'plus', '추가', 'aria-expanded="false"');
  }
  function goChapter(i) {
    if (!chapters[i]) {
      if (!chapters.length) { atChapters = true; render(); }
      return;
    }
    if (editing && current !== i) {
      toast('다른 Chapter로 이동하려면 편집을 완료하거나 취소하세요.');
      return;
    }
    closePop();
    document.body.classList.remove('railOpen');
    const leavingChapters = atChapters;
    managingChapters = false;
    selectedChapters.clear();
    atChapters = false;
    if (current !== i) {
      persist();
      current = i;
      D = openDoc(chapters[i]);
      undo = [];
      redo = [];
      rawOpen = false;
      overrides.clear();
      render();
      persist();
    } else if (leavingChapters) render();
    window.scrollTo(0, 0);
  }
  let overrides = new Set(),
    activeLine = null;
  const isSource = (c) => (overrides.has(c.id) ? !rawOpen : rawOpen);
  const isText = (c) => c.kind === 'markdown' || c.kind === 'textbox';

  const background = (c) => (c.background === 'seoul' ? scene : c.background || '');
  const label = (c) =>
    c.id === 'story'
      ? '본문'
      : isText(c)
        ? c.boxName ||
          (c.text.split('\n').find((l) => /^#\s/.test(l)) || c.text.trimStart().split('\n')[0])
            .replace(/^#+\s*/, '')
            .slice(0, 24) ||
          (c.kind === 'textbox' ? '텍스트 박스' : '빈 글')
        : c.title;
  function special(c) {
    const md = isText(c),
      title = E(label(c)),
      raw = md && isSource(c);
    let body = md
      ? raw
        ? `<textarea class="rawInput" aria-label="${title} Markdown 원문" spellcheck="false" ${editing ? '' : 'readonly'}>${E(c.text)}</textarea>`
        : rowsHTML(c)
      : c.url
        ? `<img class="photo" alt="${title}" src="${E(c.url)}">`
        : `<button class="photoSlot" data-act="photo">${I('image', 30)}이미지 선택</button>`;
    return `<article data-id="${c.id}" aria-label="${title}" class="widget special ${c.kind} ${c.kind === 'textbox' ? 'markdown boxText' : ''} ${c.background && !raw ? 'banner' : ''} ${raw ? 'raw' : ''}">
 <div class="wActions" role="group" aria-label="블록 도구"><button class="icon grip" title="끌어서 이동" data-grab="${c.id}" aria-label="${title} 이동">${I('grip')}</button>${bIcon('edit', 'edit', title + ' 설정')}</div>
 ${c.background ? (raw ? `<div class="bgInfo" title="배경은 텍스트 박스의 연필 메뉴에서 변경할 수 있습니다"><img alt="" src="${E(background(c))}">텍스트 박스 · 배경 사진</div>` : `<img class="coverImg" alt="" src="${E(background(c))}">`) : ''}<div class="blockBody">${body}</div><button class="grabSize" data-resize="${c.id}" aria-label="${title} 크기 조절">${I('size')}</button></article>`;
  }
  // The manuscript owns the source. Templates are placed at line boundaries without inserting markup.
  const story = () => D.story;
  function setBody(c, value) {
    if (c === story()) updateStory(D, value);
    else c.text = value;
  }
  function itemHTML(c) {
    const side = c.side || 'center',
      presentation = flowPresentation(c);
    const handles = editing
      ? ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
          .map(
            (d) =>
              `<button class="edge e-${d}" data-resize="${c.id}" data-dir="${d}" title="크기 조절" aria-label="${E(label(c))} ${d} 크기 조절" style="cursor:${d}-resize"></button>`,
          )
          .join('')
      : '';
    return `<section class="object ${side}${presentation.classes}" style="${presentation.style}" data-object="${c.id}">${cardHTML(c)}${handles}</section>`;
  }
  function flowHTML() {
    let c = story(),
      lines = c.text.split('\n'),
      ranges = groups(lines);
    // Both modes share the same line anchors and wrapping. Only the line renderer changes.
    let out = '',
      rows = lines.map((l, j) => rowHTMLAt(l, j, c));
    for (let i = 0; i <= lines.length; i++) {
      out += D.cards
        .filter((o) => o.at === i)
        .map(itemHTML)
        .join('');
      if (i === lines.length) break;
      let g = ranges[i],
        t = g.t;
      if (!rawOpen && (t === '표' || t === '코드 블록')) {
        let end = i;
        while (end < g.z && !D.cards.some((o) => o.at === end + 1)) end++;
        let part = lines.slice(i, end + 1);
        out += `<section class="protected" data-start="${i}" data-end="${end}" title="더블클릭하여 Markdown 원문 편집">`;
        if (t === '표' && end === g.z && i === g.a)
          out +=
            '<table>' +
            part
              .map((l, j) =>
                j === 1
                  ? ''
                  : '<tr data-index="' +
                    (i + j) +
                    '">' +
                    l
                      .trim()
                      .replace(/^\||\|$/g, '')
                      .split('|')
                      .map((v) =>
                        j
                          ? '<td>' + printChars(info(v.trim()).tokens, true) + '</td>'
                          : '<th>' + printChars(info(v.trim()).tokens, true) + '</th>',
                      )
                      .join('') +
                    '</tr>',
              )
              .join('') +
            '</table>';
        else
          out +=
            '<pre>' +
            E(
              part
                .filter(
                  (l, k) =>
                    t === '표' || !((k === 0 || k === part.length - 1) && /^\s*(`{3,}|~{3,})/.test(l)),
                )
                .join('\n'),
            ) +
            '</pre>';
        out += '</section>';
        i = end;
      } else
        out += rows[i].replace('class="mdline', 'data-start="' + i + '" data-end="' + i + '" class="mdline');
    }
    return out;
  }
  function layout() {
    if (atChapters) return;
    for (const el of $$('.rawInput', paper)) {
      el.style.height = 'auto';
      el.style.height = Math.max(el.scrollHeight + 6, 100) + 'px';
    }
    for (let el of $$('.object', paper)) {
      let c = card(el.dataset.object),
        body = $('.blockBody', el);
      el.style.height =
        Math.max(
          c.h || natural(c),
          body ? body.offsetHeight + 6 + (isSource(c) && c.background ? 40 : 0) : 100,
        ) + 'px';
    }
  }
  function insert(kind) {
    if (!editing) startEdit({ skip: true });
    if (kind === 'markdown' || kind === 'title') {
      change(() =>
        setBody(
          story(),
          story().text + (story().text ? '\n' : '') + (kind === 'title' ? '# ' + D.chapterName : ''),
        ),
      );
      setCaret('story', story().text.split('\n').length - 1, 9999);
      return;
    }
    const cover = kind === 'cover';
    if (cover) kind = 'textbox';
    let n = 1;
    while (card(kind + '-' + n)) n++;
    let c = make(
      kind,
      n,
      0,
      0,
      cover ? 100 : 45,
      { textbox: cover ? 154 : 130, calendar: 290, databox: 254, ai: 240, image: 225, button:100 }[kind] ?? 240,
    );
    c.at = cover ? 0 : story().text.split('\n').length;
    c.side = cover ? 'center' : 'right';
    if (cover) {
      c.background = 'seoul';
      c.text = '# ' + D.chapterName;
    }
    change(() => D.cards.push(c));
    getEl(c.id).scrollIntoView({ block: 'center' });
  }
  listen(
    paper,
    'dblclick',
    (e) => {
      let el = e.target.closest('.protected');
      if (!el) return;
      e.stopImmediatePropagation();
      let i = +(e.target.closest('tr')?.dataset.index || el.dataset.start);
      if (!editing) startEdit({ skip: true });
      showView(true);
      setCaret('story', i, 0);
    },
    true,
  );
  function render() {
    if (anchor?.matches('[data-act=chapterMenu]')) closePop();
    $('#chapterHome').hidden = !atChapters;
    $('#workspace').hidden = atChapters;
    $('#actionbar').hidden = atChapters;
    for (const button of $$('.barR [data-act=undo],.barR [data-act=redo]')) button.hidden = atChapters || !editing;
    paper.style.zoom = String(zoomPercent(D.zoom) / 100);
    if (atChapters) {
      paper.innerHTML = '';
      $('#chapterHome').innerHTML = homeHTML(chapters, pinned, managingChapters, selectedChapters);
      sidebar();
      setStatus();
      return;
    }
    const sy = scrollY;
    const has = D.cards.length > 0 || !!story().text;
    document.body.classList.toggle('editing', editing);
    document.body.classList.toggle('reading', !editing);
    $('#addSpace').innerHTML =
      editing
        ? `<button class="btn ${!has ? 'primary' : ''}" data-act="add" aria-label="템플릿 추가">${I('plus')}<span class="addLong">템플릿${!has ? ' 추가' : ''}</span></button>`
        : '';
    $('.viewGroup').hidden = !editing;
    for (const b of $$('.switchBtn'))
      b.setAttribute('aria-pressed', String((b.dataset.act === 'raw') === rawOpen));
    $('#viewActions').innerHTML = editing
      ? `${bIcon('chapterSettings', 'gear', '챕터 설정')}<button class="btn primary" data-act="finish">${I('check')}완료</button>`
      : bIcon('chapterMenu', 'ellipsis', '챕터 메뉴', 'aria-expanded="false"');
    $('#viewActions').hidden = false;
    paper.className = 'newCanvas ' + (showGuides ? 'guides' : '');
    paper.innerHTML = '<article data-id="story" class="story">' + flowHTML() + '</article>';
    paintColumnSelection();
    if (editing && !rawOpen && D.cards.length && $('.protected table', paper))
      $('#addSpace').insertAdjacentHTML(
        'afterbegin',
        '<button class="flat tryDrop" data-act="tryDrop">표에 놓기 체험</button>',
      );
    if (!editing && !quick) $$('.check', paper).forEach((e) => e.setAttribute('aria-disabled', 'true'));
    sidebar();
    historyButtons();
    setStatus();
    layout();
    if (scrollY !== sy) window.scrollTo(0, sy);
  }
  function renderPaper() {
    render();
  }
  // All edits run against a draft with an independent undo history until completion.
  function startEdit(where) {
    if (editing) return;
    closePop();
    prevState = copy(D);
    D = copy(D);
    pastStack = [undo, redo];
    undo = [];
    redo = [];
    editing = true;
    render();
    if (!where) {
      const el = $('.rowText,.rawInput', paper);
      el?.focus({ preventScroll: true });
    }
  }
  function endEdit(save) {
    if (drag) cancelDrag();
    commitLive();
    closePop();
    const old = prevState;
    [undo, redo] = pastStack;
    editing = false;
    rawOpen = false;
    selectedColumn=null;columnDrag=null;
    if (!save) D = old;
    else record(old);
    overrides.clear();
    prevState = null;
    render();
    persist();
    toast(
      save
        ? lastSaved
          ? '저장했습니다.'
          : '저장 공간이 부족해 이 창에서만 유지됩니다.'
        : '수정 전으로 돌아갔습니다.',
    );
  }
  function showView(raw) {
    commitLive();
    rawOpen = editing && raw;
    overrides.clear();
    render();
  }
  function readOffset(row, node, off) {
    if (!node || !row.contains(node)) return row.textContent.length;
    const r = document.createRange();
    r.selectNodeContents(row);
    r.setEnd(node, off);
    return r.toString().length;
  }
  function caretIn(row) {
    const s = window.getSelection(),
      a = readOffset(row, s.anchorNode, s.anchorOffset),
      b = readOffset(row, s.focusNode, s.focusOffset);
    return [Math.min(a, b), Math.max(a, b)];
  }
  function pointIn(row, x, y) {
    if (document.caretPositionFromPoint) {
      let c = document.caretPositionFromPoint(x, y);
      if (c && row.contains(c.offsetNode)) return readOffset(row, c.offsetNode, c.offset);
    }
    if (document.caretRangeFromPoint) {
      let r = document.caretRangeFromPoint(x, y);
      if (r && row.contains(r.startContainer)) return readOffset(row, r.startContainer, r.startOffset);
    }
    return caretIn(row)[0];
  }
  function rowsHTML(c) {
    return c.text
      .split('\n')
      .map((l, j) => rowHTMLAt(l, j, c))
      .join('');
  }
  function rowHTMLAt(l, j, c) {
    if (rawOpen && c === story()) {
      return `<div class="mdline sourceLine"><div class="rowText" contenteditable="plaintext-only" role="textbox" data-line="${j}" spellcheck="false" aria-label="본문 Markdown ${j + 1}행">${E(l) || '<br>'}</div></div>`;
    }
    const m = info(l);
    return `<div class="mdline ${m.cls} ${l ? '' : 'blank'}">${m.mark.replace('data-ln="0"', 'data-ln="' + j + '"')}<div class="rowText" data-line="${j}" ${editing ? 'contenteditable="true" role="textbox" spellcheck="false" aria-label="' + E(label(c)) + ' ' + (j + 1) + '행"' : m.cls.startsWith('head') ? 'role="heading" aria-level="' + m.cls.slice(-1) + '"' : ''}>${printChars(m.tokens, true) || '<br>'}</div></div>`;
  }
  function lineModel(c, text) {
    return rawOpen && c === story() ? sourceLine(text) : info(text);
  }
  function ctxRow(r) {
    const c = card(r.closest('article').dataset.id),
      j = +r.dataset.line,
      lines = c.text.split('\n');
    return { c, j, lines, m: lineModel(c, lines[j]) };
  }
  function setCaret(id, j, n) {
    const row = $((id === 'story' ? ':scope > .mdline > ' : '') + '[data-line="' + j + '"]', getEl(id));
    if (!row) return;
    row.focus({ preventScroll: true });
    const w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let t = w.nextNode();
    n = clamp(n, 0, row.textContent.length);
    while (t && n > t.length) {
      n -= t.length;
      t = w.nextNode();
    }
    const range = document.createRange();
    range.setStart(t || row, t ? n : 0);
    range.collapse(true);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    activeLine = { id, j, n };
    const b = rect(row);
    if (b.top < 150 || b.bottom > innerHeight - 12) row.scrollIntoView({ block: 'center' });
  }
  function updateRow(row) {
    const { c, lines, j, m } = ctxRow(row);
    const old = m.tokens.map((v) => v.ch).join(''),
      s = row.textContent.replace(/\u00a0/g, ' ');
    if (old === s) return;
    let a = 0,
      b = 0;
    while (a < old.length && old[a] === s[a]) a++;
    while (b < old.length - a && b < s.length - a && old.at(-b - 1) === s.at(-b - 1)) b++;
    const st = m.tokens[a]?.tag === m.tokens[a - 1]?.tag ? m.tokens[a] : null;
    const body = printChars([
      ...m.tokens.slice(0, a),
      ...s
        .slice(a, s.length - b)
        .split('')
        .map((ch) => ({ ...st, ch })),
      ...m.tokens.slice(old.length - b),
    ]);
    row.parentElement.classList.toggle('blank', !s && !m.pre);
    live();
    lines[j] = m.pre + body;
    c.text = lines.join('\n');
    layout();
  }
  function redraw(c, j, n) {
    if (c === story()) render();
    else $('.blockBody', getEl(c.id)).innerHTML = rowsHTML(c);
    layout();
    setCaret(c.id, j, n);
  }
  function editLine(row, key, paste) {
    const { c, lines, j, m } = ctxRow(row),
      [a, b] = caretIn(row);
    const L = printChars(m.tokens.slice(0, a)),
      R = printChars(m.tokens.slice(b));
    let jj = j,
      n = a;
    if (key === 'Enter') {
      const pre = /^[-*] \[.\] /.test(m.pre) ? '- [ ] ' : /^[-*] /.test(m.pre) ? '- ' : '';
      if (pre && !m.s) lines[j] = '';
      else if (!a && !b && m.s) {
        lines.splice(j, 0, '');
        jj++;
      } else {
        lines.splice(j, 1, m.pre + L, pre + R);
        jj++;
      }
      n = 0;
    } else if (key === 'Paste') {
      let parts = paste.replace(/\r/g, '').split('\n');
      jj += parts.length - 1;
      n = (parts.length === 1 ? a : 0) + parts.at(-1).length;
      lines.splice(j, 1, ...(m.pre + L + parts.join('\n') + R).split('\n'));
    } else if (key === 'Backspace' && !a && !b) {
      if (m.pre) lines[j] = R;
      else if (j) {
        n = lineModel(c, lines[j - 1]).tokens.length;
        lines.splice(j - 1, 2, lines[j - 1] ? lines[j - 1] + R : lines[j]);
        jj--;
      } else return false;
    } else if (key === 'Delete' && a === m.tokens.length && j < lines.length - 1) {
      lines.splice(j, 2, lines[j] ? lines[j] + lineModel(c, lines[j + 1]).s : lines[j + 1]);
    } else return false;
    change(() => setBody(c, lines.join('\n')), false);
    redraw(c, jj, n);
    return true;
  }
  function textKeys(e, row) {
    const { c, j, lines, m } = ctxRow(row),
      [a, b] = caretIn(row);
    if (['Enter', 'Backspace', 'Delete'].includes(e.key) && editLine(row, e.key)) {
      e.preventDefault();
      return;
    }
    if (!rawOpen && e.ctrlKey && ['b', 'i'].includes(e.key) && a !== b) {
      e.preventDefault();
      const mark = e.key === 'b' ? '**' : '*',
        set = m.tokens.slice(a, b),
        off = set.every((t) => t.pre === mark);
      set.forEach((t) => {
        t.pre = t.post = off ? '' : mark;
        t.tag = off ? '' : mark === '**' ? 'strong' : 'em';
      });
      lines[j] = m.pre + printChars(m.tokens);
      change(() => setBody(c, lines.join('\n')), false);
      redraw(c, j, b);
      return;
    }
    if (!e.shiftKey && a === b) {
      const k = e.key,
        up = k === 'ArrowUp' || (k === 'ArrowLeft' && !a),
        dn = k === 'ArrowDown' || (k === 'ArrowRight' && a === m.tokens.length);
      if ((up && j) || (dn && j + 1 < lines.length)) {
        e.preventDefault();
        setCaret(c.id, j + (up ? -1 : 1), k === 'ArrowLeft' ? 99999 : k === 'ArrowRight' ? 0 : a);
      }
    }
  }
  listen(paper, 'paste', (e) => {
    const r = e.target.closest('.rowText');
    if (editing && r) {
      e.preventDefault();
      editLine(r, 'Paste', e.clipboardData.getData('text/plain'));
    }
  });
  listen(paper, 'beforeinput', (e) => {
    const r = e.target.closest('.rowText');
    if (editing && r && ['insertParagraph', 'insertLineBreak'].includes(e.inputType)) {
      e.preventDefault();
      editLine(r, 'Enter');
    }
  });
  listen(paper, 'dblclick', (e) => {
    if (editing) return;
    const el = e.target.closest('article');
    if (!el || e.target.closest('button')) return;
    const id = el.dataset.id;
    let r = e.target.closest('.rowText');
    if (!r && isText(card(id)) && !e.target.matches('textarea')) {
      const rows = $$(id === 'story' ? ':scope > .mdline > .rowText' : '.rowText', el);
      const distance = (t) => Math.max(0, rect(t).top - e.clientY, e.clientY - rect(t).bottom);
      r = rows.sort((a, b) => distance(a) - distance(b))[0];
    }
    if (r) {
      const b = rect(r),
        pos = pointIn(
          r,
          clamp(e.clientX, b.left + 1, b.right - 1),
          clamp(e.clientY, b.top + 1, b.bottom - 1),
        );
      startEdit({ skip: true });
      setCaret(id, +r.dataset.line, pos);
      return;
    }
    if (e.target.matches('input,textarea')) {
      const i = $$('input,textarea', el).indexOf(e.target),
        pos = e.target.selectionStart;
      startEdit({ skip: true });
      const f = $$('input,textarea', getEl(id))[i];
      f.focus();
      f.setSelectionRange(pos, pos);
    }
  });
  listen(paper, 'input', (e) => {
    if (!editing) return;
    const t = e.target,
      c = card(t.closest('article').dataset.id);
    if (t.closest('.rowText')) {
      updateRow(t.closest('.rowText'));
      return;
    }
    if (t.matches('[data-standard-upload]')) return;
    if (t.dataset.standardField !== undefined && c.standard) {
      live(); const rebuild=updateStandard(c,D.cards,t);
      if(rebuild){commitLive();render();}else { const out=getEl(c.id)?.querySelector('.stdOutput'); if(out)out.innerHTML=standardOutput(c,D.cards); layout(); }
      return;
    }
    live();
    if (t.matches('.aiPrompt')) c.text = t.value;
    else if (t.dataset.column !== undefined) {
      if(c.columnsLocked===true)return;
      c.columns ??= [...fields(c)];
      c.columns[Number(t.dataset.column)] = t.value;
    } else if (t.matches('.rawInput')) setBody(c, t.value);
    else if (t.dataset.linkCell !== undefined && c.connection) {
      const col = c.connection.extra.find(x=>x.id===t.dataset.linkCell);
      if (col) { col.values ??= {}; col.values[t.dataset.linkRow] = t.value; }
    } else if (t.dataset.field && !c.connection) c.rows[+t.closest('[data-row]').dataset.row][+t.dataset.field] = t.value;
    for (const linked of D.cards.filter(x=>x.connection && x!==c)) {
      const body = getEl(linked.id)?.querySelector('.wBody');
      if (body) body.innerHTML = linkedHTML(D.cards,linked,editing);
    }
    paintColumnSelection();
    for(const widget of D.cards.filter(x=>x.standard?.sourceUid)) {const out=getEl(widget.id)?.querySelector('.stdOutput');if(out)out.innerHTML=standardOutput(widget,D.cards);}
    layout();
  });
  listen(paper,'change',(e)=>{
    const t=e.target;if(!editing||!t.matches('[data-standard-upload]'))return;
    const c=card(t.closest('article')?.dataset.id), file=t.files?.[0];t.value='';
    if(!c?.standard||c.kind!=='gallery'||!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>250*1024||!file.size){toast('PNG, JPEG, WebP 250KB 이하만 추가할 수 있습니다.');return;}
    if(c.standard.items.length>=5){toast('최대 5장까지 추가할 수 있습니다.');return;}
    const reader=new FileReader();reader.onload=()=>{
      if(!editing||card(c.id)!==c||c.standard.items.length>=5)return;
      const src=String(reader.result);if(!src.startsWith('data:'+file.type+';base64,'))return;
      const img=new Image();img.onload=()=>{if(editing&&card(c.id)===c&&c.standard.items.length<5)change(()=>c.standard.items.push({src,label:file.name.slice(0,120)}));};img.onerror=()=>toast('이미지를 읽을 수 없습니다.');img.src=src;
    };reader.onerror=()=>toast('파일을 읽을 수 없습니다.');reader.readAsDataURL(file);
  });
  listen(pop, 'change', (e) => {
    if(e.target.id==='columnLock'){const area=$('#connectionLockArea',pop);if(area)area.disabled=e.target.checked;return;}
    if(e.target.id==='buttonAction'){const navigate=e.target.value==='navigate';$('#buttonMessageField',pop).hidden=navigate;$('#buttonTargetField',pop).hidden=!navigate;placePop();return;}
    if (!draftConnection||$('#columnLock',pop)?.checked) return;
    const t=e.target, c=card(pop.dataset.id);
    if (!c) return;
    const source=D.cards.find(x=>x.id===draftConnection.sourceId), columns=dataset(D.cards,source).fields;
    if (t.id==='linkSource') {
      if (draftConnection.extra.some(x=>Object.values(x.values??{}).some(v=>v!=='')) && !window.confirm('원본을 변경하면 연결된 추가 열의 값이 삭제됩니다. 계속하시겠습니까?')) { paintConnection(c); return; }
      draftConnection=chooseSource(D.cards,c,draftConnection,t.value);
    } else if (t.id==='linkKeepNames') {
      draftConnection.keepNames=t.checked;
      if(t.checked) for(const field of columns) { const rule=draftConnection.fields[field.id]??{visible:false}; draftConnection.fields[field.id]={...rule,alias:field.name}; }
    } else if (t.dataset.linkVisible!==undefined) {
      const field=columns[Number(t.dataset.linkVisible)]; if(!field)return;
      draftConnection.fields[field.id]={...(draftConnection.fields[field.id]??{alias:field.name}),visible:t.checked};
    } else return;
    paintConnection(c);
  });
  listen(pop, 'input', (e) => {
    if(!draftConnection||$('#columnLock',pop)?.checked)return;
    const t=e.target, source=D.cards.find(x=>x.id===draftConnection.sourceId);
    if(t.dataset.linkAlias!==undefined) { const field=dataset(D.cards,source).fields[Number(t.dataset.linkAlias)]; if(field&&draftConnection.fields[field.id])draftConnection.fields[field.id].alias=t.value; }
    else if(t.dataset.linkExtra!==undefined) { const extra=draftConnection.extra[Number(t.dataset.linkExtra)]; if(extra)extra.name=t.value; }
    else return;
    const preview=$('#linkPreview',pop); if(preview)preview.innerHTML=connectionPreview(D.cards,draftConnection);
  });
  listen(document, 'selectionchange', () => {
    const r = document.activeElement.closest('.rowText');
    if (!r || !editing) return;
    const { c, j } = ctxRow(r);
    activeLine = { id: c.id, j, n: caretIn(r)[0] };
  });
  function locate(x, y, c) {
    const p = rect(paper),
      lines = story().text.split('\n'),
      ranges = groups(lines);
    const side =
      narrowFlow() || c.w > 68
        ? 'center'
        : x < p.left + p.width * 0.37
          ? 'left'
          : x > p.right - p.width * 0.37
            ? 'right'
            : 'center';
    if (
      x < p.left - 8 ||
      x > p.right + 8 ||
      y < Math.max(p.top - 8, rect($('#bar')).bottom) ||
      y > p.bottom + 70
    )
      return { bad: '본문 안에 놓으세요' };
    for (let o of $$('.object', paper)) {
      const r = rect(o);
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && o.dataset.object !== c.id) {
        if (Math.min(y - r.top, r.bottom - y) > 19) return { bad: '다른 템플릿과 겹칩니다' };
        const other = card(o.dataset.object);
        return {
          at: other.at,
          side: 'center',
          y: y < r.top + 19 ? r.top : r.bottom,
          relative: other.id,
          after: y >= r.top + 19,
        };
      }
    }
    const els = $$('.story > [data-start]', paper);
    const node = els.find((el) => {
      const r = rect(el);
      return y >= r.top && y < r.bottom;
    });
    if (!node) {
      let next = els.find((el) => rect(el).top > y);
      return {
        at: next ? +next.dataset.start : lines.length,
        side,
        y: next ? rect(next).top : p.bottom - 16,
      };
    }
    let r = rect(node),
      i = +node.dataset.start,
      g = ranges[i],
      type = g.t;
    const tr = $$('tr', node).find((t) => y < rect(t).bottom);
    if (tr) i = +tr.dataset.index;
    else if (node.matches('.protected'))
      i = clamp(i + Math.floor(((y - r.top) / r.height) * (+node.dataset.end - i + 1)), i, +node.dataset.end);
    const row = $('.rowText', node);
    let pos = row ? pointIn(row, x, y) : 0;
    if (row && !type) {
      if (rawOpen ? sourceHasFormat(lines[i], pos) : info(lines[i]).tokens[pos]?.tag) type = '인라인 서식';
      if (document.elementFromPoint(x, y)?.closest('strong,em,s,mark,code,u')) type = '인라인 서식';
    }
    const first = els.find((el) => +el.dataset.start === g.a) || node,
      last = els.find((el) => +el.dataset.end === g.z) || node;
    const top = rect(first).top,
      bottom = rect(last).bottom,
      before = y < (top + bottom) / 2;
    if (type)
      return {
        type,
        side,
        at: i,
        offset: pos,
        safe: before ? g.a : g.z + 1,
        before,
        y: before ? top : bottom,
        top,
        bottom,
      };
    const after = y > r.top + r.height / 2;
    return { at: i + (after ? 1 : 0), side, y: after ? r.bottom : r.top };
  }
  // Only an explicit forced drop may split a protected range.
  function place(c, point, safe) {
    change(() => {
      let at = safe ? point.safe : point.at;
      if (point.type && !safe) {
        let l = story().text.split('\n'),
          s = l[at],
          m = lineModel(story(), s);
        let k = point.offset ?? Math.floor(m.tokens.length / 2);
        if (['표', '코드 블록', '목록'].includes(point.type)) at++;
        else if (s.length > 1) {
          let cut = m.pre.length;
          for (let j = 0; j < k && j < m.tokens.length; j++) {
            let t = m.tokens[j];
            if (t.tag && t.tag !== m.tokens[j - 1]?.tag) cut += t.pre.length;
            cut++;
            if (t.tag && t.tag !== m.tokens[j + 1]?.tag) cut += t.post.length;
          }
          cut = clamp(cut, 1, s.length - 1);
          if (/[\uDC00-\uDFFF]/.test(s[cut])) cut++;
          l.splice(at, 1, s.slice(0, cut), s.slice(cut));
          setBody(story(), l.join('\n'));
          at++;
        }
      }
      c.at = at;
      c.side = safe || point.type ? 'center' : point.side;
      clearFlowPosition(c);
      if (point.relative) {
        D.cards.splice(D.cards.indexOf(c), 1);
        D.cards.splice(D.cards.findIndex((o) => o.id === point.relative) + Number(point.after), 0, c);
      }
    });
    if (point.type)
      toast(
        safe
          ? '서식을 유지하고 ' + (point.before ? '위' : '아래') + '에 배치했습니다.'
          : '지정한 위치에 배치했습니다. 실행 취소로 복원할 수 있습니다.',
      );
    getEl(c.id)?.scrollIntoView({ block: 'nearest' });
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'warning';
  dialog.setAttribute('aria-labelledby', 'warnTitle');
  document.body.append(dialog);
  function ask(c, p) {
    const direction = p.before ? '위' : '아래';
    dialog.innerHTML = `<div class="alertTitle"><span>!</span><strong id="warnTitle">Markdown 서식이 깨질 수 있어요</strong></div><p>${p.type} 안에 그대로 배치할까요?</p><p class="desc">‘아니요’를 누르면 ${p.type} 전체를 유지하고 바로 ${direction}에 배치합니다. 취소하면 원래 자리로 돌아갑니다.</p><form method="dialog"><button value="cancel" class="flat">취소</button><button value="force" class="btn">그대로 배치</button><button value="safe" class="btn primary" autofocus>아니요 · ${direction}에 배치</button></form>`;
    dialog.returnValue = 'cancel';
    dialog.onclose = () => {
      const v = dialog.returnValue;
      if (v === 'safe' || v === 'force') place(c, p, v === 'safe');
      else toast('원래 위치를 유지했습니다.');
    };
    dialog.showModal();
  }
  const narrowFlow=()=>small()||innerWidth<=600;
  function storyBounds(){
    const el=$('.story',paper),r=rect(el),css=getComputedStyle(el),s=zoomPercent(D.zoom)/100;
    return {left:r.left+parseFloat(css.paddingLeft||0)*s,right:r.right-parseFloat(css.paddingRight||0)*s,top:r.top+parseFloat(css.paddingTop||0)*s};
  }
  // Measure the candidate in a detached copy of the same CSS flow. The active
  // document, selection, input state and pointer capture are not changed.
  function probe(d,candidate,point=null){
    const original=d.el.parentElement,base=rect(original);
    if(!d.probe){
      d.probe=original.cloneNode(true);
      d.probe.removeAttribute('data-id');d.probe.removeAttribute('id');
      d.probe.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
      d.probe.setAttribute('aria-hidden','true');d.probe.inert=true;
      d.probe.style.cssText='position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;width:'+original.offsetWidth+'px;box-sizing:border-box;z-index:-1';
      d.probeObject=[...d.probe.children].find(x=>x.dataset.object===d.c.id);
    }
    const shadow=d.probe,ghost=d.probeObject;
    if(!ghost)return null;
    const presentation=flowPresentation(candidate);
    ghost.className='object '+(candidate.side||'center')+presentation.classes;
    ghost.style.cssText=presentation.style+'height:'+candidate.h+'px';
    // Reinsert on each probe, including when the pointer returns to the original anchor.
    ghost.remove();
    const children=[...shadow.children];
    let before=null;
    if(point?.relative){
      const relative=children.find(x=>x.dataset.object===point.relative);
      before=relative?(point.after?relative.nextSibling:relative):null;
    }else{
      const order=D.cards.indexOf(d.c);
      before=children.find(el=>{
        if(el.dataset.object){
          const other=card(el.dataset.object);
          return other&&(other.at>candidate.at||(other.at===candidate.at&&D.cards.indexOf(other)>order));
        }
        return el.dataset.start!==undefined&&Number(el.dataset.start)>=candidate.at;
      })||null;
    }
    shadow.insertBefore(ghost,before);
    paper.append(shadow);
    try{
      const sr=rect(shadow),r=rect(ghost),left=base.left+r.left-sr.left,top=base.top+r.top-sr.top;
      return {left,top,right:left+r.width,bottom:top+r.height,width:r.width,height:r.height};
    }finally{shadow.remove();}
  }
  function resizeCandidate(d){
    const bounds=storyBounds(),scale=zoomPercent(D.zoom)/100,c=d.c;
    const body=$('.blockBody',d.el),minBody=body?body.offsetHeight+6+(isSource(c)&&c.background?40:0):100;
    const desired=resizeEdges(d.r,d.dir,d.x-d.sx,d.y-d.sy,bounds,scale,narrowFlow(),minBody);
    const changeWidth=/[we]/.test(d.dir)&&!narrowFlow(),changeHeight=/[ns]/.test(d.dir);
    const horizontal=horizontalGeometry(desired,bounds);
    const next={...c,w:changeWidth?horizontal.w:c.w,h:changeHeight?desired.height/scale:d.r.height/scale};
    if(changeWidth)next.flowInset=horizontal.inset;
    // North resizing may cross a text-line boundary. Move the anchor only
    // to a safe whole-block boundary, never into a protected Markdown range.
    const anchors=[c.at];
    if(d.dir.includes('n')&&desired.top<d.r.top-1){
      const ranges=groups(story().text.split('\n'));
      const near=$$('.story > [data-start]',paper).filter(el=>rect(el).top<=desired.top+1)
        .map(el=>{const i=Number(el.dataset.start);return {at:ranges[i]?.a??i,y:rect(el).top};})
        .sort((a,b)=>b.y-a.y).slice(0,4);
      for(const a of [...near,{at:0}])if(a.at<=c.at&&!anchors.includes(a.at))anchors.push(a.at);
    }
    let best=null;
    for(const at of anchors){
      const candidate={...next,at,flowTop:0};
      const baseline=probe(d,candidate);
      if(!baseline)continue;
      // A float can be pushed down by adjacent cards. Do not overlap them
      // or force a negative margin. Use the closest feasible actual position.
      const gap=desired.top-baseline.top;
      candidate.flowTop=clamp(gap/scale,0,1600);
      let actual=probe(d,candidate);
      if(!actual)continue;
      // Adjacent block margins can collapse; compensate once using measured geometry.
      const correction=(desired.top-actual.top)/scale;
      if(Math.abs(correction)>1&&candidate.flowTop+correction>=0&&candidate.flowTop+correction<=1600){
        candidate.flowTop+=correction;actual=probe(d,candidate)||actual;
      }
      if(d.dir.includes('n')){
        candidate.h=clamp((desired.bottom-actual.top)/scale,Math.max(100,minBody),1600);
        actual=probe(d,candidate)||actual;
      }
      const error=Math.abs(actual.top-desired.top)+Math.abs(actual.left-desired.left)+Math.abs(actual.right-desired.right)+Math.abs(actual.bottom-desired.bottom);
      if(!best||error<best.error){best={candidate,actual,error};if(error<2)break;}
    }
    return best;
  }
  function paintGhost(d,r,invalid=false){
    if(!d.ghost){
      const el=document.createElement('div');
      el.className='flowGhost'+(d.dir?' resizing':'');
      el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="flowGhostHead">'+I(defs[d.c.kind]?.[2]||'note',16)+'<b>'+E(label(d.c))+'</b></div>';
      $('#floating').append(el);
      d.ghost=el;
    }
    const el=d.ghost;
    // Keep a single node; move on the compositor instead of rebuilding HTML.
    el.classList.toggle('invalid',invalid);
    el.style.transform='translate3d('+r.left+'px,'+r.top+'px,0)';
    if(d.ghostW!==r.width){el.style.width=r.width+'px';d.ghostW=r.width;}
    if(d.ghostH!==r.height){el.style.height=r.height+'px';d.ghostH=r.height;}
  }
  function paintDropTarget(d,r){
    if(!r){if(d.targetHighlight)d.targetHighlight.hidden=true;return;}
    if(!d.targetHighlight){
      const el=document.createElement('div');
      el.className='flowTarget';
      el.setAttribute('aria-hidden','true');
      $('#floating').prepend(el);
      d.targetHighlight=el;
    }
    const el=d.targetHighlight;
    el.hidden=false;
    el.style.transform='translate3d('+r.left+'px,'+r.top+'px,0)';
    if(d.targetW!==r.width){el.style.width=r.width+'px';d.targetW=r.width;}
    if(d.targetH!==r.height){el.style.height=r.height+'px';d.targetH=r.height;}
  }
  function dropTargetRect(d,q){
    const base=rect(d.el.parentElement),key=dropTargetKey(q);
    if(d.targetKey!==key||!d.targetRect){
      const candidate={...d.c,at:q.type?q.safe:q.at,side:q.type?'center':q.side,h:d.r.height/(zoomPercent(D.zoom)/100)};
      clearFlowPosition(candidate);
      const r=probe(d,candidate,q);
      d.targetKey=key;
      d.targetRect=r?relativeTargetRect(r,base):null;
    }
    return d.targetRect?viewportTargetRect(d.targetRect,base):null;
  }
  function previewDrag(){
    const d=drag;if(!d||!d.live)return;
    const c=d.c;
    if(d.dir){
      const key=d.x+','+d.y;
      if(d.resizeKey!==key){d.resizeKey=key;d.resize=resizeCandidate(d);}
      if(!d.resize){paintGhost(d,d.r,true);return;}
      paintGhost(d,d.resize.actual);
      return;
    }
    // Keep the grabbed point under the pointer. A separate background shows
    // the document's actual candidate geometry without moving the grabbed card.
    const q=(d.point=locate(d.x,d.y,c));
    const pointer=pointerGhostRect(d.r,d.x,d.y,d.sx,d.sy);
    if(q.bad){
      paintDropTarget(d,null);
      paintGhost(d,pointer,true);
      return;
    }
    const target=dropTargetRect(d,q);
    if(!target){
      d.point={bad:'배치 위치를 계산하지 못했습니다.'};
      paintDropTarget(d,null);
      paintGhost(d,pointer,true);
      return;
    }
    paintDropTarget(d,target);
    paintGhost(d,pointer);
  }
  let dragPreviewFrame=0;
  function queueDragPreview(){if(dragPreviewFrame)return;dragPreviewFrame=requestAnimationFrame(()=>{dragPreviewFrame=0;previewDrag();});}
  function finishDrag(cancel = false) {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(dragPreviewFrame);dragPreviewFrame=0;
    $('#floating').innerHTML = '';
    d.el.classList.remove('moving');
    document.body.classList.remove('dragging');
    if (!d.live) return;
    swallow = true;
    setTimeout(() => (swallow = false), 60);
    if (cancel) {
      render();
      return;
    }
    if (d.dir) {
      if(!d.resize){render();return;}
      const {candidate}=d.resize;
      change(()=>{Object.assign(d.c,{w:candidate.w,h:candidate.h,at:candidate.at,flowTop:candidate.flowTop});if(Number.isFinite(candidate.flowInset))d.c.flowInset=candidate.flowInset;});
      return;
    }
    if (!d.point || d.point.bad) {
      toast('원래 위치를 유지했습니다.');
      return;
    }
    const q=d.point;
    const candidate={...d.c,at:q.type?q.safe:q.at,side:q.type?'center':q.side,h:d.r.height/(zoomPercent(D.zoom)/100)};
    clearFlowPosition(candidate);
    if(!probe(d,candidate,q)){toast('원래 위치를 유지했습니다.');return;}
    if (q.type) ask(d.c, q);
    else place(d.c, q, false);
  }
  function cancelDrag() {
    finishDrag(true);
  }
  function beginDrag(d) {
    d.live = true;
    document.body.classList.add('dragging');
    d.el.classList.add('moving');
    function tick() {
      if (drag !== d || d.armed || d.dir) return;
      let dy = d.y < 95 ? -9 : d.y > innerHeight - 45 ? 9 : 0;
      if (dy) {
        window.scrollBy(0, dy);
        queueDragPreview();
      }
      requestAnimationFrame(tick);
    }
    tick();
  }
  listen(paper,'focusin',e=>{if(!editing)return;const el=e.target.closest('[data-db-col]');if(el)selectColumn(card(el.closest('.widget')?.dataset.id),el.dataset.dbCol);});
  listen(paper,'pointerdown',e=>{if(!editing||e.button!==0)return;const el=e.target.closest('[data-db-col]');if(!el)return;const c=card(el.closest('.widget')?.dataset.id),key=el.dataset.dbCol;selectColumn(c,key);const handle=e.target.closest('[data-db-resize]');if(!handle||!c||c.columnsLocked===true)return;e.preventDefault();e.stopPropagation();commitLive();const width=columnWidth(c,key);columnDrag={c,key,start:e.clientX,width,final:width,pointer:e.pointerId,scale:zoomPercent(D.zoom)/100};handle.setPointerCapture(e.pointerId);});
  listen(paper,'pointermove',e=>{const d=columnDrag;if(!d||e.pointerId!==d.pointer)return;d.final=clampWidth(d.width+(e.clientX-d.start)/d.scale);previewColumnWidth(d.c,d.key,d.final);});
  listen(paper,'pointerup',e=>{const d=columnDrag;if(!d||e.pointerId!==d.pointer)return;columnDrag=null;if(d.width!==d.final)change(()=>setColumnDesign(d.c,d.key,{...columnDesign(d.c,d.key),width:d.final}));else render();});
  listen(paper,'pointercancel',e=>{if(columnDrag?.pointer===e.pointerId){columnDrag=null;render();}});
  listen(paper,'keydown',e=>{const handle=e.target.closest('[data-db-resize]');if(!editing||!handle||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();e.stopPropagation();const c=card(handle.closest('.widget')?.dataset.id),key=handle.dataset.dbResize;if(!c||c.columnsLocked===true)return;change(()=>setColumnDesign(c,key,{...columnDesign(c,key),width:clampWidth(columnWidth(c,key)+(e.key==='ArrowLeft'?-10:10))}));$$('[data-db-resize]',getEl(c.id)).find(x=>x.dataset.dbResize===key)?.focus();});
  listen(document, 'pointerdown', (e) => {
    if (drag?.armed) {
      e.preventDefault();
      drag.x = e.clientX;
      drag.y = e.clientY;
      previewDrag();
      finishDrag();
      return;
    }
    const a = e.target.closest('[data-grab],[data-resize]');
    if (!editing || !a || drag || e.button !== 0) return;
    e.preventDefault();
    closePop();
    commitLive();
    const el = a.closest('.object');
    drag = {
      el,
      c: card(el.dataset.object),
      r: rect(el),
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      pid: e.pointerId,
      dir: a.dataset.resize ? (a.dataset.dir||'se') : undefined,
    };
    a.setPointerCapture(e.pointerId);
  });
  listen(document, 'pointermove', (e) => {
    const d = drag;
    if (!d || (!d.armed && d.pid !== e.pointerId)) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.live && Math.hypot(d.x - d.sx, d.y - d.sy) < 4) return;
    if (!d.live) beginDrag(d);
    queueDragPreview();
  });
  listen(document, 'pointerup', (e) => {
    const d = drag;
    if (!d || d.armed || d.pid !== e.pointerId) return;
    if (d.live) {
      d.x = e.clientX;
      d.y = e.clientY;
      previewDrag();
      finishDrag();
    } else if (!d.dir) {
      d.armed = true;
      beginDrag(d);
      previewDrag();
    } else drag = null;
  });
  listen(window, 'blur', cancelDrag);
  listen(document, 'pointercancel', cancelDrag);
  function keyMove(el, key) {
    let c = card(el.closest('.object').dataset.object),
      dx = (key === 'ArrowRight') - (key === 'ArrowLeft'),
      dy = (key === 'ArrowDown') - (key === 'ArrowUp');
    if(el.dataset.resize){const object=el.closest('.object'),r=rect(object),dir=el.dataset.dir||'se',scale=zoomPercent(D.zoom)/100;const d={c,el:object,r,dir,sx:0,sy:0,x:dx*20*scale,y:dy*20*scale};const result=resizeCandidate(d);if(result){const v=result.candidate;change(()=>{Object.assign(c,{w:v.w,h:v.h,at:v.at,flowTop:v.flowTop});if(Number.isFinite(v.flowInset))c.flowInset=v.flowInset;});$$('[data-resize]',getEl(c.id)?.parentElement||paper).find(x=>x.dataset.resize===c.id&&x.dataset.dir===el.dataset.dir)?.focus({preventScroll:true});}return;}
    change(() => {
        let gs = groups(story().text.split('\n'));
        c.at = clamp(
          dy < 0 ? (gs[c.at - 1]?.a ?? 0) : dy > 0 ? (gs[c.at]?.z ?? gs.length - 1) + 1 : c.at,
          0,
          gs.length,
        );
        if (dx) c.side = dx < 0 ? 'left' : 'right';
        clearFlowPosition(c);
    });
  }
  function prefs(a) {
    const opt = (k, label, v, exp) =>
      `<button class="option" data-act="${k}" role="switch" aria-checked="${v}"><span><b>${label}</b><small>${exp}</small></span><i></i></button>`;
    showPop(
      a,
      '보기 설정',
      opt(
        'quick',
        '보기 중 체크 허용',
        quick,
        quick ? '완료 여부만 바로 바꿀 수 있습니다.' : '모든 변경은 수정을 누른 뒤에만 가능합니다.',
      ) + opt('bounds', '편집 중 블록 경계', showGuides, '글을 이동할 때는 항상 경계를 표시합니다.'),
    );
  }
  function guide(a) {
    showPop(
      a,
      '문서 편집',
      `<p>글을 더블클릭하면 편집을 시작합니다. 표와 코드 블록은 더블클릭하면 원문이 열립니다.</p><p>여섯 점을 끌어 왼쪽이나 오른쪽에 놓으면 글이 템플릿 주변을 감쌉니다. 가운데 놓으면 문단 사이에 들어갑니다.</p><p>빨간 가상 카드는 배치할 수 없는 위치입니다. Markdown 서식이 있는 곳에 놓으면 확인창을 표시합니다. ‘아니요’를 선택하면 해당 영역의 위나 아래에 배치합니다. Esc는 이동을 취소합니다.</p><p>테두리와 모서리 여덟 방향에서 크기를 바꿀 수 있습니다.</p><p>수정 중 톱니바퀴를 누르면 챕터 이름과 본문 배율을 바꾸거나 수정을 취소할 수 있습니다.</p>`,
    );
  }
  let photoId;
  function photo(id) {
    if (!editing) startEdit({ skip: true });
    photoId = id;
    $('#upload').value = '';
    $('#upload').click();
  }
  $('#upload').onchange = async (e) => {
    const pending = draftBox,
      file = e.target.files[0],
      c = card(photoId);
    if (!file || !c) return;
    try {
      const img = await createImageBitmap(file),
        cv = document.createElement('canvas'),
        scale = Math.min(1, 1500 / img.width, 1500 / img.height);
      cv.width = img.width * scale;
      cv.height = img.height * scale;
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      img.close();
      if (pending) {
        if (editing && pending === draftBox && pending.id === c.id) {
          pending.bg = cv.toDataURL('image/webp', 0.83);
          paintBg();
        }
        return;
      }
      if (editing && c === card(c.id))
        change(() => {
          const url = cv.toDataURL('image/webp', 0.83);
          if (isText(c)) {
            c.kind = 'textbox';
            c.background = url;
          } else c.url = url;
        });
    } catch {
      toast('이 이미지를 열 수 없습니다.');
    }
  };
  let draftBox = null;
  function textSettings(c) {
    return `<div class="bgField">배경 사진</div><div id="bgControls"></div>
 <div class="boxTools"><button class="flat" data-act="toggleOne">${I('code', 16)}${isSource(c) ? '화면으로 보기' : 'Markdown 원문'}</button>
 ${c.text.includes('\n') ? '<button class="flat" data-act="split">글 블록 나누기</button>' : ''}</div>`;
  }
  function paintBg() {
    const d = draftBox;
    $('#bgControls').innerHTML =
      `<button class="flat pickBg" data-act="pickBg" aria-label="배경 사진 ${d.bg ? '변경' : '추가'}">${d.bg ? `<img alt="" src="${E(background({ background: d.bg }))}">변경` : I('image', 17) + '사진 추가'}</button>
 <button class="flat" data-act="setBg">${d.bg ? '제거' : '한강 배경 적용'}</button>`;
    placePop();
  }
  function applyBox(c, fit = false) {
    const name = $('#rename').value.trim(),
      d = draftBox;
    if (!name) {
      $('#rename').focus();
      return false;
    }
    change(() => {
      if (name !== d.name) {
        const target = /^#[ \t]+/m.test(c.text) ? /^(#[ \t]+).*$/m : /^(#{1,6}[ \t]+).*/;
        if (target.test(c.text) && !c.boxName) c.text = c.text.replace(target, (_, prefix) => prefix + name);
        else c.boxName = name;
      }
      if (d.bg !== (c.background || '')) {
        c.kind = 'textbox';
        c.background = d.bg;
        if (d.bg && !c.h) c.h = 154;
      }
      if (fit) c.h = 0;
    }, false);
    return true;
  }
  function specialMenu(a, c) {
    showPop(
      a,
      label(c),
      navItem('photo', 'image', '이미지 변경') +
        `<div class="popDanger"><button class="flat danger" data-act="del">${I('trash')}블록 삭제</button></div>`,
    );
    pop.dataset.id = c.id;
  }
  const chapterDialog = $('#chapterDialog');
  const makeForm = initChapterDialog(chapterDialog, listen, (name, form, title) => {
    chapters.push({ name, doc: toFlow(formDoc(name, form, title)) });
    goChapter(chapters.length - 1);
  });

  function navigate(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1250);
  }
  function activate(e, a) {
    const act = a.dataset.act,
      inside = pop.contains(a),
      pAnchor = inside ? anchor : a;
    const node = a.closest('.widget,.story'),
      id = node?.dataset.id || (inside ? pop.dataset.id : null),
      c = card(id),
      rid = Number(a.closest('.tableRow')?.dataset.row);
    if (!inside && anchor === a && !pop.hidden) {
      closePop();
      return;
    }
    if (!inside) closePop();
    if (act.startsWith('column') && c?.kind==='databox') {
      if(!editing||c.columnsLocked===true)return;
      if(act==='columnSettings'){const key=a.dataset.dbKey,info=columnInfo(c,key);if(!info)return;selectColumn(c,key);showPop(a,'열 상세 설정',designForm(info.name,columnDesign(c,key),columnWidth(c,key)));pop.dataset.id=c.id;draftColumn={key};return;}
      if(!draftColumn)return;const key=draftColumn.key;
      if(act==='columnFit'){ $('#dbColumnWidth').value=fitColumn(c,key,$('#dbColumnName').value);return; }
      if(act==='columnReset'){closePop();change(()=>setColumnDesign(c,key,null));return;}
      if(act==='columnApply'){const name=$('#dbColumnName').value.trim();if(!name){toast('열 이름을 입력하세요.');return;}const s={width:clampWidth($('#dbColumnWidth').value),align:$('#dbColumnAlign').value,wrap:$('#dbColumnWrap').checked};const info=columnInfo(c,key);if(!info)return;closePop();change(()=>{if(name!==info.name)renameColumn(c,key,name);setColumnDesign(c,key,s);});return;}
    }
    if(act==='runButton'&&c?.kind==='button'){
      const s=c.standard;
      if(s.action==='navigate'){const target=D.cards.find(x=>x!==c&&x.dataUid&&x.dataUid===s.targetUid);const el=target&&getEl(target.id);if(el)navigate(el);else toast('이동 대상이 없습니다. 버튼 설정을 확인하세요.');}
      else toast(s.message||'버튼을 실행했습니다.');
      return;
    }
    if (act.startsWith('standard') && c?.standard) {
      const editable=['standardAdd','standardRemove'];
      if(!editing&&editable.includes(act))return;
      if(!editing&&!quick&&['standardToggle','standardHabit'].includes(act)){toast('읽기 전용입니다. 수정 버튼을 눌러 주세요.');return;}
      if(act==='standardRemove'&&!window.confirm('이 항목을 삭제할까요?'))return;
      change(()=>standardAction(c,a));return;
    }
    if (
      !editing &&
      [
        'edit',
        'autoHeight',
        'del',
        'delYes',
        'applyName',
        'addRow',
        'addColumn',
        'linkAddColumn',
        'linkRemoveColumn',
        'delRow',
        'setDay',
        'clearDay',
        'write',
        'title',
        'titleOk',
      ].includes(act)
    )
      return;
    if (!editing && !quick && ['done', 'tick'].includes(act)) {
      toast('읽기 전용입니다. 수정 버튼을 눌러 주세요.');
      return;
    }
    switch (act) {
      case 'account':
        showPop(
          a,
          'Tempo',
          navItem('profile', 'book', '프로필') +
            navItem('settings', 'sliders', '설정') +
            navItem('prefs', 'sliders', '보기 설정') +
            navItem('none', 'star', '테마', 'disabled') +
            navItem('login', 'next', '로그인') + navItem('guide', 'help', '사용 방법'),
        );
        break;
      case 'chapterMenu':
        if (!editing && !atChapters) showPop(a, D.chapterName, navItem('begin', 'edit', '수정') + navItem('none', 'share', '공유', 'disabled title="공유 기능은 아직 사용할 수 없습니다"'));
        break;
      case 'create':
        showPop(a, '새로 만들기', navItem('make', 'book', 'Chapter'));
        break;
      case 'make':
        if (editing) {
          toast('편집을 완료하거나 취소한 뒤 만들어 주세요.');
          closePop();
          break;
        }
        closePop();
        document.body.classList.remove('railOpen');
        makeForm();
        break;
      case 'pickBg':
        photo(id);
        break;
      case 'setBg':
        draftBox.bg = draftBox.bg ? '' : 'seoul';
        paintBg();
        break;
      case 'photo':
        closePop();
        photo(id);
        break;
      case 'auto':
        closePop();
        change(() => (c.h = 0));
        break;
      case 'toggleOne':
        if (!applyBox(c)) break;
        closePop();
        if (overrides.has(id)) overrides.delete(id);
        else overrides.add(id);
        render();
        $('.rawInput,.rowText', getEl(id))?.focus();
        break;
      case 'split': {
        if (!applyBox(c)) break;
        draftBox = null;
        render();
        const splitAnchor = getEl(id).querySelector('[data-act=edit]');
        let lines = c.text.split('\n');
        showPop(
          splitAnchor,
          '이 줄부터 새 블록으로',
          lines
            .slice(1)
            .map((l, i) =>
              navItem('splitHere', 'note', i + 2 + '행 · ' + (l || '빈 줄'), 'data-i="' + (i + 1) + '"'),
            )
            .join(''),
        );
        pop.dataset.id = id;
        break;
      }
      case 'splitHere': {
        const l = c.text.split('\n'),
          k = +a.dataset.i;
        let n = 1;
        while (card(c.kind + '-' + n)) n++;
        closePop();
        const next = make(c.kind, n, c.x, c.y + 1, c.w, 0, l.slice(k).join('\n'), id);
        change(() => {
          c.text = l.slice(0, k).join('\n');
          c.h = 0;
          next.at = c.at;
          next.side = 'center';
          D.cards.push(next);
        });
        break;
      }

      case 'grid':
      case 'profile':
      case 'login':
      case 'settings':
        if (editing) {
          toast('편집을 완료하거나 취소한 뒤 이동하세요.');
          break;
        }
        location.assign('?workspace=' + act);
        break;
      case 'home':
        if (editing) {
          toast('편집을 완료하거나 취소한 뒤 이동하세요.');
          break;
        }
        goChapter(pinned ?? 0);
        break;
      case 'chapters':
        if (editing) {
          toast('편집을 완료하거나 취소한 뒤 이동하세요.');
          break;
        }
        document.body.classList.remove('railOpen');
        atChapters = true;
        managingChapters = false;
        selectedChapters.clear();
        render();
        window.scrollTo(0, 0);
        break;
      case 'homePin': {
        const i = Number(a.dataset.index);
        if (!atChapters || !chapters[i]) break;
        pinned = pinned === i ? null : i;
        persist();
        render();
        $(`#chapterHome [data-act="homePin"][data-index="${i}"]`)?.focus({ preventScroll: true });
        break;
      }
      case 'chapterManage':
        if (!atChapters) break;
        managingChapters = !managingChapters;
        selectedChapters.clear();
        render();
        $('[data-act=chapterManage]')?.focus({ preventScroll: true });
        break;
      case 'chapterSelect': {
        if (!atChapters || !managingChapters) break;
        const i = Number(a.dataset.index);
        if (!chapters[i]) break;
        if (selectedChapters.has(i)) selectedChapters.delete(i);
        else selectedChapters.add(i);
        render();
        $(`[data-act=chapterSelect][data-index="${i}"]`)?.focus({ preventScroll: true });
        break;
      }
      case 'chapterSelectAll':
        if (!atChapters || !managingChapters) break;
        selectedChapters = selectedChapters.size === chapters.length ? new Set() : new Set(chapters.map((_, i) => i));
        render();
        $('[data-act=chapterSelectAll]')?.focus({ preventScroll: true });
        break;
      case 'chapterDelete':
      case 'chapterDeleteSelected': {
        if (!atChapters || !managingChapters) break;
        const indices = (act === 'chapterDelete' ? [Number(a.dataset.index)] : [...selectedChapters]).filter(i => chapters[i]);
        if (!indices.length) break;
        showPop(a, '챕터 삭제 확인', `<p>${indices.length}개 챕터의 본문과 템플릿도 함께 삭제됩니다.</p><div class="chapterDeleteNames">${indices.map(i => '<p>' + E(chapters[i].name) + '</p>').join('')}</div><div class="popRow"><button class="flat" data-act="close">취소</button><button class="btn danger" data-act="chapterDeleteConfirm">삭제</button></div>`);
        pendingChapterDelete = indices;
        break;
      }
      case 'chapterDeleteConfirm': {
        if (!inside || !atChapters || !managingChapters || !pendingChapterDelete.length) break;
        const indices = [...pendingChapterDelete];
        closePop();
        commitLive();
        persist();
        const result = removeChapters(chapters, current, pinned, links, indices);
        ({ chapters, current, pinned, links } = result);
        D = current < 0 ? emptyDoc() : openDoc(chapters[current]);
        undo = [];
        redo = [];
        rawOpen = false;
        overrides.clear();
        selectedChapters.clear();
        if (!chapters.length) managingChapters = false;
        render();
        persist();
        toast(lastSaved ? '챕터를 삭제했습니다.' : '삭제는 현재 창에만 반영되었습니다.');
        break;
      }
      case 'records':
        showPop(
          pAnchor,
          '기록 모아보기',
          chapters
            .map((c, i) =>
              navItem(
                'choose',
                i === pinned ? 'home' : 'book',
                c.name === c.doc.title ? c.name : c.name + ' · ' + c.doc.title,
                'data-index="' + i + '"',
                !atChapters && current === i ? I('check', 15) : '',
              ),
            )
            .join(''),
        );
        break;
      case 'choose':
        goChapter(+a.dataset.index);
        break;
      case 'unlink':
        links = links.filter((k) => k !== a.dataset.key);
        sidebar();
        persist();
        break;
      case 'pluslink':
        showPop(
          a,
          '바로가기 추가',
          options()
            .filter((o) => !links.includes(o[0]))
            .map(([k, ic, n]) => navItem('link', ic, n, 'data-key="' + k + '"'))
            .join('') || '<p>모든 바로가기가 추가되었습니다.</p>',
        );
        break;
      case 'link':
        links.push(a.dataset.key);
        closePop();
        sidebar();
        persist();
        break;
      case 'shortcut': {
        const k = a.dataset.key;
        if (k === 'records') {
          showPop(
            a,
            '기록 모아보기',
            chapters
              .map((c, i) =>
                navItem(
                  'choose',
                  'book',
                  c.name === c.doc.title ? c.name : c.name + ' · ' + c.doc.title,
                  'data-index="' + i + '"',
                ),
              )
              .join(''),
          );
          break;
        }
        if (/^c\d+$/.test(k)) {
          goChapter(+k.slice(1));
          break;
        }
        document.body.classList.remove('railOpen');
        if (!chapters.length) { toast('먼저 챕터를 생성하세요.'); break; }
        if (atChapters) goChapter(current);
        if (rawOpen) showView(false);
        const target = D.cards.find((c) => c.kind === k);
        if (target) navigate(getEl(target.id));
        else toast('이 Chapter에 해당 템플릿이 없습니다.');
        break;
      }

      case 'rail':
        document.body.classList.toggle(innerWidth <= 920 ? 'railOpen' : 'railOff');
        break;
      case 'close':
        closePop();
        break;
      case 'undo':
      case 'redo':
        step(act === 'undo');
        break;
      case 'gui':
      case 'raw':
        showView(act === 'raw');
        break;
      case 'guide':
        guide(pAnchor);
        break;

      case 'prefs':
        prefs(pAnchor);
        break;
      case 'quick':
      case 'bounds': {
        if (act === 'quick') quick = !quick;
        else showGuides = !showGuides;
        persist();
        if (!rawOpen) renderPaper();
        prefs(pAnchor);
        break;
      }
      case 'jump':
      case 'visit': {
        document.body.classList.remove('railOpen');
        if (!chapters.length) break;
        if (atChapters) goChapter(current);
        if (rawOpen) showView(false);
        navigate(act === 'jump' ? $('[data-pid="' + a.dataset.to + '"]', paper) : getEl(a.dataset.ref));
        break;
      }
      case 'tryDrop': {
        const table = $('.protected table', paper)?.closest('.protected');
        if (!table) break;
        let c = D.cards.find((o) => o.kind === 'databox') || D.cards[0];
        if (!c) break;
        let i = +table.dataset.start,
          z = +table.dataset.end;
        table.scrollIntoView({ block: 'center' });
        ask(c, {
          at: Math.floor((i + z) / 2),
          safe: z + 1,
          type: $('table', table) ? '표' : '코드 블록',
          before: false,
          side: 'center',
        });
        break;
      }
      case 'begin':
        // Enter edit mode without opening a mobile keyboard.
        startEdit({ skip: true });
        break;
      case 'chapterSettings':
        showPop(a, '챕터 설정', settingsHTML(D.chapterName, zoomPercent(D.zoom)));
        break;
      case 'zoomDown':
      case 'zoomUp':
      case 'zoomReset': {
        const output = $('#chapterZoom');
        const zoom = act === 'zoomReset' ? 100 : parseInt(output.value, 10) + (act === 'zoomUp' ? 10 : -10);
        output.value = zoom + '%';
        $('[data-act=zoomDown]', pop).disabled = zoom <= 50;
        $('[data-act=zoomUp]', pop).disabled = zoom >= 150;
        break;
      }
      case 'saveChapter': {
        const name = $('#chapterRename').value.trim();
        if (!name) {
          $('#chapterRename').focus();
          toast('챕터 이름을 입력하세요.');
          break;
        }
        const zoom = zoomPercent(parseInt($('#chapterZoom').value, 10));
        closePop();
        change(() => {
          if (D.title === D.chapterName) D.title = name;
          D.chapterName = name;
          D.zoom = zoom;
        });
        break;
      }
      case 'discardChapter':
        showPop(
          pAnchor,
          '수정 내용을 버릴까요?',
          '<p>이번 편집에서 변경한 본문과 설정이 모두 취소됩니다.</p><div class="popRow"><button class="flat" data-act="close">계속 편집</button><button class="btn danger" data-act="cancel">변경 버리기</button></div>',
        );
        break;
      case 'cancel':
        endEdit(false);
        break;
      case 'finish':
        endEdit(true);
        break;
      case 'add':
        showPop(a, '템플릿 추가', palette(false));
        break;
      case 'new':
        closePop();
        document.body.classList.remove('railOpen');
        insert(a.dataset.kind);
        break;
      case 'day': {
        selectedDates.set(selectionKey(c), [...c.ym, Number(a.dataset.day)]);
        if (c.showSelectedMemos === true) {
          closePop();
          render();
          const selected = $('[data-day="' + a.dataset.day + '"]', getEl(c.id));
          selected?.focus({ preventScroll: true });
          if (editing && selected) dayEdit(selected, c);
          break;
        }
        if (editing) {
          dayEdit(a, c);
          break;
        }
        const [y, m] = c.ym,
          k = [y, m, a.dataset.day].join('-');
        showPop(
          a,
          `${y}년 ${m + 1}월 ${a.dataset.day}일`,
          `<p>${E(c.events[k] || '등록된 일정이 없습니다.')}</p><div class="popRow"><button class="btn" data-act="dayGo" data-id="${c.id}" data-day="${a.dataset.day}">${I('edit', 15)}일정 수정</button></div>`,
        );
        break;
      }
      case 'dayGo': {
        let k = a.dataset.id,
          day = a.dataset.day;
        startEdit({ skip: true });
        const target = card(k);
        if (target) {
          selectedDates.set(selectionKey(target), [...target.ym, Number(day)]);
          const button = $('[data-day="' + day + '"]', getEl(k));
          if (button) dayEdit(button, target);
        }
        break;
      }
      case 'tick': {
        change(() => {
          let l = c.text.split('\n');
          l[+a.dataset.ln] = l[+a.dataset.ln].replace(/\[([xX ])\]/, (_, v) => (v === ' ' ? '[x]' : '[ ]'));
          c.text = l.join('\n');
        });
        break;
      }
      case 'done':
        change(() => (c.rows[rid][0] = !c.rows[rid][0]));
        break;
      case 'linkAddColumn': {
        if ($('#columnLock',pop)?.checked || !draftConnection || !draftConnection.sourceId || draftConnection.sourceId==='missing') break;
        let n=1; while(draftConnection.extra.some(x=>x.name==='Column'+n))n++;
        draftConnection.extra.push({id:crypto.randomUUID(),name:'Column'+n,values:{}});
        paintConnection(c); break;
      }
      case 'linkRemoveColumn': {
        if($('#columnLock',pop)?.checked)break;
        const index=Number(a.dataset.index), extra=draftConnection?.extra[index];
        if(!extra)break;
        if(Object.values(extra.values??{}).some(v=>v!=='')&&!window.confirm('추가 열 및 값을 삭제할까요?'))break;
        draftConnection.extra.splice(index,1); paintConnection(c); break;
      }
      case 'addColumn': {
        if(c.connection||c.columnsLocked===true)break;
        change(() => appendColumn(c));
        const header = $$('.columnName', getEl(id)).at(-1);
        header.focus({ preventScroll: true });
        header.select();
        header.scrollIntoView({ block: 'nearest', inline: 'end' });
        break;
      }
      case 'addRow': {
        let i;
        if(c.connection)break;
        change(() => {
          i = addOrFindRow(c);
          if(c.dataUid)ensureIdentity(c);
        });
        const field = $('.tableRow[data-row="' + i + '"] .cell', getEl(c.id));
        field.focus({ preventScroll: true });
        field.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'delRow':
        if(!c.connection)change(() => { c.rows.splice(rid,1); c.rowIds?.splice(rid,1); });
        break;
      case 'prevMonth':
      case 'nextMonth':
        change(() => {
          let [y, m] = c.ym;
          let dt = new Date(y, m + (act === 'nextMonth' ? 1 : -1), 1);
          c.ym = [dt.getFullYear(), dt.getMonth()];
        });
        break;
      case 'clearDay':
      case 'setDay': {
        const k = pop.dataset.k,
          v = $('#eventName').value.trim();
        closePop();
        change(() => {
          if (!v || act === 'clearDay') { delete c.events[k]; if(c.eventIds)delete c.eventIds[k]; }
          else { c.events[k] = v; if(c.dataUid)ensureIdentity(c); }
        });
        break;
      }
      case 'edit':
        if (c.kind === 'image') specialMenu(a, c);
        else editCard(a, c);
        break;
      case 'applyName': {
        if (isText(c)) {
          if (applyBox(c)) {
            closePop();
            render();
          }
          break;
        }
        let n = $('#rename').value.trim();
        if (!n) return;
        const showMemos = $('#showSelectedMemos')?.checked;
        const lock=$('#columnLock',pop)?.checked===true, wasLocked=c.columnsLocked===true;
        const pending=wasLocked&&lock?null:draftConnection;
        const buttonAction=c.kind==='button'?$('#buttonAction',pop)?.value:null;
        const message=c.kind==='button'?$('#buttonMessage',pop)?.value.trim():'';
        const target=buttonAction==='navigate'?D.cards.find(x=>x!==c&&x.id===$('#buttonTarget',pop)?.value):null;
        if(buttonAction==='navigate'&&!target){toast('이동 대상을 선택하세요.');break;}
        if(pending?.sourceId && pending.sourceId!=='missing' && !validSource(D.cards,c,D.cards.find(x=>x.id===pending.sourceId))) { toast('연결할 수 없는 원본입니다.'); break; }
        if(pending && !pending.sourceId && c.connection && !window.confirm('연결을 해제할까요? 연결 전 데이터는 유지되며 연결 추가 열은 삭제됩니다.'))break;
        closePop();
        change(() => {
          c.title = n;
          c.custom = true;
          if(c.kind === 'calendar') c.showSelectedMemos = showMemos === true;
          if(pending)saveConnection(D.cards,c,pending);
          if(c.kind==='databox'){
            if(lock&&!wasLocked&&c.connection){const data=dataset(D.cards,c);if(!data.error)c.lockedFields=data.fields.map(field=>({...field}));}
            if(!lock)delete c.lockedFields;
            c.columnsLocked=lock;
          }
          if(c.kind==='button'){
            if(target)ensureIdentity(target);
            c.standard={...c.standard,action:buttonAction==='navigate'?'navigate':'message',message:message||'',targetUid:target?.dataUid??''};
          }
        });
        break;
      }
      case 'autoHeight': {
        if (isText(c)) {
          if (applyBox(c, true)) {
            closePop();
            render();
          }
          break;
        }
        closePop();
        const h = natural(c);
        change(() => (c.h = h));
        break;
      }
      case 'del': {
        showPop(
          anchor,
          '템플릿을 삭제할까요?',
          `<p>이 챕터에서 ‘${E(label(c))}’과 안에 있는 내용을 삭제합니다. 실행 취소로 복원할 수 있습니다.</p><div class="popRow"><button class="flat" data-act="close">취소</button><button class="btn danger" data-act="delYes">삭제</button></div>`,
        );
        pop.dataset.id = c.id;
        break;
      }
      case 'delYes':
        closePop();
        change(() => {
          D.cards = D.cards.filter((o) => o !== c);
        });
        break;
    }
  }
  listen(
    document,
    'pointerdown',
    (e) => {
      if (!pop.hidden && !pop.contains(e.target) && !anchor?.contains(e.target)) closePop();
      if (innerWidth <= 920 && !e.target.closest('#rail,[data-act=rail],#pop'))
        document.body.classList.remove('railOpen');
    },
    true,
  );
  listen(document, 'click', (e) => {
    if (dialog.contains(e.target)) return;
    if (swallow || drag) {
      e.preventDefault();
      return;
    }
    const a = e.target.closest('[data-act]');
    if (a && !a.disabled) {
      activate(e, a);
      return;
    }
  });
  listen(document, 'keydown', (e) => {
    if (dialog.open || chapterDialog.open || e.isComposing || e.keyCode === 229) return;
    const el = e.target,
      ctrl = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') {
      if (drag) {
        cancelDrag();
        return;
      }
      if (!pop.hidden) {
        closePop();
        return;
      }
      if (document.body.classList.contains('railOpen')) {
        document.body.classList.remove('railOpen');
        return;
      }
      if (atChapters && managingChapters) { managingChapters = false; selectedChapters.clear(); render(); return; }
      if (editing) toast('완료로 저장하거나 챕터 설정에서 수정을 취소하세요.');
      return;
    }
    if (drag) {
      if (drag.armed && e.key === 'Enter') {
        e.preventDefault();
        finishDrag();
      }
      return;
    }
    if (editing && ctrl && (e.key === 'Enter' || e.key.toLowerCase() === 's') && pop.hidden) {
      e.preventDefault();
      endEdit(true);
      return;
    }
    if (el.matches('input,textarea')) {
      if (e.key === 'Enter' && el.matches('input')) {
        const b = el.closest('#pop')?.querySelector('.btn.primary');
        if (b && el.id) b.click();
        else el.blur();
      }
      return;
    }
    if (atChapters) return;
    if (ctrl && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      step(e.key.toLowerCase() === 'z' && !e.shiftKey);
      return;
    }
    const row = el.closest('.rowText');
    if (row && editing) {
      textKeys(e, row);
      return;
    }
    if (el.matches('[data-grab],[data-resize]') && e.key.startsWith('Arrow')) {
      e.preventDefault();
      keyMove(el, e.key);
      return;
    }

    if (e.key === 'Enter' && !editing && (D.cards.length || story().text) && el === document.body)
      startEdit();
  });

  // Layout writes the canvas height. Only a width change requires a new pass.
  let previousWidth = paper.clientWidth;
  let resizeFrame;
  const observer = new ResizeObserver(() => {
    if (previousWidth === paper.clientWidth) return;
    previousWidth = paper.clientWidth;
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (drag) cancelDrag();
      layout();
      if (!pop.hidden) placePop();
    });
  });
  observer.observe(paper);
  listen(
    window,
    'scroll',
    () => {
      if (!pop.hidden) placePop();
      if (drag?.live&&!drag.dir) queueDragPreview();
    },
    { passive: true },
  );

  render();
  const standardClock=setInterval(()=>{if(atChapters)return;for(const c of D.cards.filter(x=>x.kind==='timer'&&x.standard)){const el=getEl(c.id)?.querySelector('[data-timer-display]');if(el)el.textContent=timerText(c.standard);}},250);
  listen(window, 'beforeunload', (event) => {
    if (editing || !lastSaved) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return () => {
    lifecycle.abort();
    clearInterval(standardClock);
    dialog.remove();
    drag = null;
    observer.disconnect();
    cancelAnimationFrame(resizeFrame);
    cancelAnimationFrame(dragPreviewFrame);
    clearTimeout(liveTimer);
    clearTimeout(toastTimer);
    $('#upload').onchange = null;
    document.body.classList.remove('reading', 'editing', 'railOpen', 'railOff', 'dragging');
  };
}
