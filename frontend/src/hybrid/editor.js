import { $, $$, E, I, bIcon } from './dom.js';
import { info, printChars } from './markdown.js';
import { defs, clamp, copy, forms, make, formDoc, defaultDoc } from './documents.js';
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
  function rowHTML(c) {
    return (
      `<div class="tableRow top"><span></span><span>할 일</span><span>분류</span></div>` +
      c.rows
        .map(
          ([done, name, tag], i) =>
            `<div class="tableRow ${done ? 'done' : ''}" data-row="${i}"><button role="checkbox" aria-checked="${done}" data-act="done" class="check" aria-label="${E(name) || '할 일'} 완료">${I('check', 14)}</button><input class="cell" ${!editing ? 'readonly' : ''} value="${E(name)}" aria-label="${i + 1}행 할 일" placeholder="할 일 입력" data-field="1" maxlength="200" autocomplete="off"><input aria-label="${i + 1}행 분류" ${!editing ? 'readonly' : ''} class="tagInp ${['개발', '운동', '일상'].includes(tag) ? tag : ''}" data-field="2" value="${E(tag)}" maxlength="12" placeholder="분류" autocomplete="off"><button class="delRow" data-act="delRow" aria-label="${i + 1}행 삭제" title="행 삭제">${I('minus', 14)}</button></div>`,
        )
        .join('') +
      `<button class="rowAdd" data-act="addRow">${I('plus')}행 추가</button>`
    );
  }
  const week = ['일', '월', '화', '수', '목', '금', '토'];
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
      h += `<button class="day ${ev ? 'event' : ''} ${k === [now.getFullYear(), now.getMonth(), now.getDate()].join('-') ? 'today' : ''}" data-act="day" data-day="${d}" title="${E(lab)}" aria-label="${E(lab)}">${d}</button>`;
    }
    return h + '</div>';
  }
  function natural(c) {
    return c.kind === 'calendar'
      ? 286
      : c.kind === 'databox'
        ? Math.min(620, (editing ? 140 : 115) + 40 * c.rows.length)
        : 194;
  }
  function cardHTML(c, side = '', style = '') {
    if (['markdown', 'textbox', 'image'].includes(c.kind)) return special(c);
    const isCal = c.kind === 'calendar',
      t = c.kind === 'databox',
      head = isCal ? (c.custom ? c.title + ' · ' : '') + c.ym[0] + '년 ' + (c.ym[1] + 1) + '월' : c.title;
    return `<article class="widget ${c.kind}" data-id="${c.id}" ${side ? 'data-side="' + side + '"' : ''} style="${style}" aria-label="${E(head)}">
 <div class="wHead">
 <span class="swatch">${I(defs[c.kind][2])}</span><b>${E(head)}</b>
 ${t ? '<span class="count">' + c.rows.filter((r) => r[0]).length + ' / ' + c.rows.length + '</span>' : ''}
 <span class="spacer"></span>${isCal ? '<div class="navMonth">' + bIcon('prevMonth', 'prev', '이전 달') + bIcon('nextMonth', 'next', '다음 달') + '</div>' : ''}
 <div class="wActions" role="group" aria-label="템플릿 도구"><button class="icon grip" data-grab="${c.id}" title="드래그하여 이동 · 방향키로 한 단계 이동" aria-label="${E(head)} 이동">${I('grip', 21)}</button>${bIcon('edit', 'edit', head + ' 설정')}</div></div>
 <div class="wBody">${isCal ? calHTML(c) : t ? rowHTML(c) : '<textarea ' + (!editing ? 'readonly ' : '') + 'class="memo" placeholder="메모를 남겨 보세요." aria-label="메모 내용" maxlength="20000">' + E(c.text) + '</textarea>'}</div>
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
  function showPop(a, title, html, cls = '') {
    anchor = a;
    pop.className = cls;
    pop.innerHTML = `<div class="popTitle">${E(title)}${bIcon('close', 'close', '닫기')}</div>${html}`;
    pop.hidden = false;
    pop.scrollTop = 0;
    placePop();
  }
  function closePop() {
    draftBox = null;
    pop.hidden = true;
    pop.innerHTML = '';
    anchor = null;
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
 <div class="popRow"><button class="flat" data-act="autoHeight">높이 맞춤</button><button data-act="applyName" class="btn primary">적용</button></div>
 <div class="popDanger"><button data-act="del" class="flat danger">${I('trash', 16)}템플릿 삭제</button></div>`,
    );
    pop.dataset.id = c.id;
    if (text) {
      draftBox = { id: c.id, bg: c.background || '', name };
      paintBg();
    }
    $('#rename').select();
  }
  function dayEdit(a, c) {
    const day = a.dataset.day,
      [y, m] = c.ym,
      k = [y, m, day].join('-');
    showPop(
      a,
      `${y}년 ${m + 1}월 ${day}일`,
      `<label>일정<input id="eventName" maxlength="140" placeholder="일정 입력" value="${E(c.events[k])}"></label><div class="popRow">${c.events[k] ? '<button data-act="clearDay" class="flat danger">일정 삭제</button>' : ''}<button class="btn primary" data-act="setDay">저장</button></div>`,
    );
    pop.dataset.id = c.id;
    pop.dataset.k = k;
    $('#eventName').focus();
  }
  const KEY = 'tempo:workspace:hybrid:v1';
  const paper = $('#paper'),
    pop = $('#pop');
  const card = (id) => D.cards.find((c) => c.id === id),
    getEl = (id) => $('.widget[data-id="' + id + '"]', paper);
  const rect = (e) => e.getBoundingClientRect(),
    round = Math.round,
    small = () => paper.clientWidth < 530;

  let chapters = [{ name: '나의 일상', doc: defaultDoc() }],
    current = 0,
    links = ['records', 'calendar', 'databox'];
  let D = copy(chapters[0].doc),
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
    const local = JSON.parse(localStorage.getItem(KEY));
    if (local && (!Array.isArray(local.chapters?.[local.current]?.doc?.cards) || !Array.isArray(local.links)))
      throw new Error('Invalid workspace');
    if (local) {
      chapters = local.chapters;
      current = local.current;
      D = copy(chapters[current].doc);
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
    if (!editing) chapters[current].doc = copy(D);
    if (!storageReadable) {
      setStatus();
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify({ chapters, current, links, quick, showGuides }));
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
    $('#chapterName').textContent = chapters[current].name;
    $('#crumbName').textContent = current ? 'Chapter' : '주간 기록';
    $('#mainnav').innerHTML =
      navItem('create', 'plus', '새로 만들기', '', I('next', 15)) +
      navItem('home', 'home', 'Home') +
      navItem('none', 'search', '검색', 'disabled') +
      navItem('none', 'plug', '플러그인', 'disabled') +
      navItem('chapters', 'book', 'Chapter', '', I('down', 14)) +
      navItem('grid', 'grid', '기존 그리드');
    $('#links').innerHTML =
      links
        .map((key) => {
          const o = options().find((v) => v[0] === key);
          if (!o) return '';
          return `<div class="shortrow">${navItem('shortcut', o[1], o[2], 'data-key="' + key + '"')}<button class="icon" data-act="unlink" data-key="${key}" aria-label="${E(o[2])} 바로가기 제거" title="바로가기 제거">${I('minus', 15)}</button></div>`;
        })
        .join('') + navItem('pluslink', 'plus', '추가');
  }
  function goChapter(i) {
    if (editing && current !== i) {
      toast('다른 Chapter로 이동하려면 편집을 완료하거나 취소하세요.');
      return;
    }
    closePop();
    document.body.classList.remove('railOpen');
    if (current !== i) {
      persist();
      current = i;
      D = copy(chapters[i].doc);
      undo = [];
      redo = [];
      rawOpen = false;
      overrides.clear();
      render();
      persist();
    }
    window.scrollTo(0, 0);
  }
  let overrides = new Set(),
    boxes = [],
    activeLine = null;
  const isSource = (c) => (overrides.has(c.id) ? !rawOpen : rawOpen);
  const isText = (c) => c.kind === 'markdown' || c.kind === 'textbox';

  const background = (c) => (c.background === 'seoul' ? scene : c.background || '');
  const label = (c) =>
    isText(c)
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
  const intersects = (a, b, g = 0) =>
    a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
  // Resolve attachments first, then move intersecting blocks down without changing saved coordinates.
  function layout() {
    const W = paper.clientWidth;
    if (!W) return;
    const phone = small(),
      arr = [...D.cards].sort((a, b) => a.y - b.y || a.x - b.x);
    boxes = [];
    function put(c, seen = new Set()) {
      if (!c || seen.has(c.id)) return;
      const existing = boxes.find((b) => b.id === c.id);
      if (existing) return existing;
      seen.add(c.id);
      const parent = put(card(c.below), seen),
        el = getEl(c.id);
      if (!el) return;
      const w = phone ? W : Math.min(W, Math.max(194, (W * c.w) / 100)),
        x = phone ? 0 : clamp((W * c.x) / 100, 0, W - w);
      el.style.width = w + 'px';
      const raw = $('.rawInput', el);
      if (raw) {
        raw.style.height = '0px';
        raw.style.height = Math.max(78, raw.scrollHeight + 3) + 'px';
      }
      const h = isText(c)
        ? Math.max(c.h, Math.ceil($('.blockBody', el).offsetHeight) + (raw && c.background ? 40 : 3), 81)
        : c.h || natural(c);
      const b = { id: c.id, x, y: phone ? 0 : parent ? parent.y + parent.h + 22 : c.y, w, h };
      let clash;
      while ((clash = boxes.find((o) => intersects(b, o, 10)))) b.y = clash.y + clash.h + 22;
      boxes.push(b);
      el.style.cssText = `left:${x}px;top:${b.y}px;width:${w}px;height:${h}px`;
      return b;
    }
    arr.forEach((c) => put(c));
    paper.style.height = (boxes.length ? Math.max(...boxes.map((b) => b.y + b.h)) + 120 : 0) + 'px';
  }
  function render() {
    const sy = scrollY;
    const has = D.cards.length > 0;
    document.body.classList.toggle('editing', editing);
    document.body.classList.toggle('reading', !editing);
    $('#hint').textContent = has
      ? editing
        ? '여섯 점을 끌어 템플릿을 옮기세요.'
        : '본문을 더블클릭해 수정하세요.'
      : '';
    $('#addSpace').innerHTML =
      editing || !has
        ? `<button class="btn ${!has ? 'primary' : ''}" data-act="add" aria-label="템플릿 추가">${I('plus')}<span class="addLong">템플릿${!has ? ' 추가' : ''}</span></button>`
        : '';
    $('.viewGroup').hidden = !has;
    for (const b of $$('.switchBtn'))
      b.setAttribute('aria-pressed', String((b.dataset.act === 'raw') === rawOpen));
    $('#viewActions').innerHTML = editing
      ? `<button class="flat" data-act="cancel">취소</button><button class="btn primary" data-act="finish">${I('check')}완료</button>`
      : has
        ? `<button class="btn primary" data-act="begin">${I('edit')}수정</button>`
        : '';
    $('#viewActions').hidden = !editing && !has;
    paper.className = 'newCanvas ' + (showGuides ? 'guides' : '');
    paper.innerHTML = D.cards.map((c) => cardHTML(c)).join('');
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
    if (!save) D = old;
    else {
      const empty = new Set(D.cards.filter((c) => c.kind === 'markdown' && !c.text.trim()).map((c) => c.id));
      D.cards = D.cards.filter((c) => !empty.has(c.id));
      for (const c of D.cards)
        if (empty.has(c.below)) {
          c.below = null;
          c.y = 0;
        }
      record(old);
    }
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
    rawOpen = raw;
    overrides.clear();
    render();
  }
  function insert(kind) {
    if (!editing) startEdit({ skip: true });
    const isCover = kind === 'cover',
      isTitle = kind === 'title';
    if (isCover) kind = 'textbox';
    else if (isTitle) kind = 'markdown';
    let n = 1;
    while (card(kind + '-' + n)) n++;
    const y = Math.max(0, ...boxes.map((b) => b.y + b.h + 22)),
      c = make(
        kind,
        n,
        0,
        y,
        kind === 'markdown' || kind === 'image' ? 100 : 46,
        { markdown: 0, image: 220, databox: 244, calendar: 292, textbox: 118 }[kind],
      );
    if (isCover || isTitle)
      Object.assign(c, {
        background: isCover ? 'seoul' : '',
        w: 100,
        text: '# ' + chapters[current].name,
        h: isCover ? 154 : 0,
      });
    change(() => D.cards.push(c));
    const el = getEl(c.id);
    el.scrollIntoView({ block: 'center' });
    $('.rowText,.rawInput,.cell,.memo', el)?.focus({ preventScroll: true });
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
      .map((l, j) => {
        const m = info(l);
        return `<div class="mdline ${m.cls} ${l ? '' : 'blank'}">${m.mark.replace('data-ln="0"', 'data-ln="' + j + '"')}<div class="rowText" data-line="${j}" ${editing ? 'contenteditable="true" role="textbox" spellcheck="false" aria-label="' + E(label(c)) + ' ' + (j + 1) + '행"' : m.cls.startsWith('head') ? 'role="heading" aria-level="' + m.cls.slice(-1) + '"' : ''}>${printChars(m.tokens, true) || '<br>'}</div></div>`;
      })
      .join('');
  }
  function ctxRow(r) {
    const c = card(r.closest('article').dataset.id),
      j = +r.dataset.line,
      lines = c.text.split('\n');
    return { c, j, lines, m: info(lines[j]) };
  }
  function setCaret(id, j, n) {
    const row = $('[data-line="' + j + '"]', getEl(id));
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
    $('.blockBody', getEl(c.id)).innerHTML = rowsHTML(c);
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
        n = info(lines[j - 1]).tokens.length;
        lines.splice(j - 1, 2, lines[j - 1] ? lines[j - 1] + R : lines[j]);
        jj--;
      } else return false;
    } else if (key === 'Delete' && a === m.tokens.length && j < lines.length - 1) {
      lines.splice(j, 2, lines[j] ? lines[j] + info(lines[j + 1]).s : lines[j + 1]);
    } else return false;
    change(() => (c.text = lines.join('\n')), false);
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
    if (e.ctrlKey && ['b', 'i'].includes(e.key) && a !== b) {
      e.preventDefault();
      const mark = e.key === 'b' ? '**' : '*',
        set = m.tokens.slice(a, b),
        off = set.every((t) => t.pre === mark);
      set.forEach((t) => {
        t.pre = t.post = off ? '' : mark;
        t.tag = off ? '' : mark === '**' ? 'strong' : 'em';
      });
      lines[j] = m.pre + printChars(m.tokens);
      change(() => (c.text = lines.join('\n')), false);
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
      const rows = $$('.rowText', el);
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
    live();
    if (t.matches('.rawInput')) c.text = t.value;
    else if (t.dataset.field) c.rows[+t.closest('[data-row]').dataset.row][+t.dataset.field] = t.value;
    layout();
  });
  listen(document, 'selectionchange', () => {
    const r = document.activeElement.closest('.rowText');
    if (!r || !editing) return;
    const { c, j } = ctxRow(r);
    activeLine = { id: c.id, j, n: caretIn(r)[0] };
  });
  function previewDrag() {
    let d = drag;
    if (!d) return;
    const W = paper.clientWidth,
      p = rect(paper),
      b = d.b,
      c = d.c,
      dx = d.x - d.sx,
      dy = d.y - d.sy;
    let x = b.x,
      y = b.y,
      w = b.w,
      h = b.h,
      below = c.below,
      reason = '',
      target;
    const rest = boxes.filter((o) => o.id !== c.id);
    if (d.size) {
      w = small() ? W : clamp(b.w + dx, Math.min(194, W), W - x);
      h = clamp(
        b.h + dy,
        isText(c) ? Math.max(81, $('.blockBody', getEl(c.id)).offsetHeight + 3) : 125,
        2400,
      );
    } else {
      below = null;
      x = small() ? 0 : clamp(d.x - p.left - (d.armed ? w / 2 : d.offX), 0, W - w);
      y = Math.max(0, d.y - p.top - d.offY);
      const cursorX = d.x - p.left,
        cy = d.y - p.top;
      target = rest.find((o) => cursorX >= o.x && cursorX <= o.x + o.w && Math.abs(cy - o.y - o.h) < 36);
      if (target) {
        below = target.id;
        y = target.y + target.h + 22;
        x = target.x;
        w = target.w;
      } else {
        for (let edge of [0, (W - w) / 2, W - w, ...rest.map((o) => o.x)])
          if (Math.abs(edge - x) < 15 && edge + w <= W) x = edge;
      }
      if (d.x < p.left - 15 || d.x > p.right + 15 || d.y < p.top - 12 || d.y < rect($('#actionbar')).bottom)
        reason = '본문 안에 놓으세요';
    }
    function child(o) {
      const seen = new Set();
      let a = card(o.id);
      while (a?.below && !seen.has(a.id)) {
        seen.add(a.id);
        if (a.below === c.id) return true;
        a = card(a.below);
      }
      return false;
    }
    if (target && child(target)) reason = '하위 블록 아래에는 놓을 수 없습니다';
    const hit = rest.find((o) => (!d.size || !child(o)) && intersects({ x, y, w, h }, o, 9));
    if (hit && !target && !small() && !(child(hit) && !d.size && y < d.b.y + 45))
      reason = '다른 블록과 겹칩니다';
    d.valid = !reason;
    d.patch = {
      x: (100 * x) / W,
      w: (100 * w) / W,
      y: Math.round(y),
      below,
      h: d.size ? Math.round(h) : c.h,
    };
    if (small() && !d.size) {
      d.order = rest.filter((o) => d.y - p.top > o.y + o.h / 2).length;
      d.patch.w = c.w;
      d.patch.x = c.x;
    }
    const f = $('#floating');
    f.classList.toggle('bad', !!reason);
    $('.dropCard', f).style.cssText = `left:${p.left + x}px;top:${p.top + y}px;width:${w}px;height:${h}px`;
    const l = $('.placeLabel', f);
    l.textContent = reason
      ? '× ' + reason
      : d.size
        ? Math.round(w) + ' × ' + Math.round(h)
        : target
          ? label(card(target.id)) + ' 바로 아래'
          : small()
            ? d.order + 1 + '번째 위치'
            : (x + w / 2 < W * 0.36 ? '왼쪽' : x + w / 2 > W * 0.64 ? '오른쪽' : '가운데') + ' · 배치 가능';
    l.style.left = clamp(p.left + x + (w - l.offsetWidth) / 2, 4, innerWidth - l.offsetWidth - 4) + 'px';
    l.style.top = clamp(p.top + y + 18, 80, innerHeight - 55) + 'px';
    $$('.busyMark,.attach', paper).forEach((el) => el.classList.remove('busyMark', 'attach'));
    if (target) getEl(target.id).classList.add('attach');
    else if (hit) getEl(hit.id).classList.add('busyMark');
  }
  function beginDrag(d) {
    d.live = true;
    document.body.classList.add('dragging');
    getEl(d.c.id).classList.add('dragOrigin');
    $('#floating').innerHTML =
      `<div class="dropCard" inert>${cardHTML(d.c)}</div><div class="placeLabel"></div>`;
    function scroll() {
      if (!drag || drag !== d || d.armed) return;
      const v = d.y > innerHeight - 40 ? 9 : d.y < 130 ? -9 : 0;
      if (v) {
        window.scrollBy(0, v);
        previewDrag();
      }
      requestAnimationFrame(scroll);
    }
    scroll();
  }
  function finishDrag(cancel = false) {
    const d = drag;
    if (!d) return;
    drag = null;
    $('#floating').innerHTML = '';
    document.body.classList.remove('dragging');
    if (!d.live) return;
    swallow = true;
    setTimeout(() => (swallow = false), 75);
    if (!cancel && d.valid) {
      change(() => {
        if (small() && !d.size) {
          const list = boxes.filter((b) => b.id !== d.c.id).sort((a, b) => a.y - b.y);
          list.splice(d.order, 0, d.b);
          let y = 0;
          for (const b of list) {
            Object.assign(card(b.id), { below: null, y });
            y += b.h + 22;
          }
        } else {
          const next = d.patch;
          if (!d.size && next.below !== d.c.below) {
            for (const o of D.cards)
              if (o.below === d.c.id) {
                o.below = d.c.below;
                o.y = d.c.y;
              }
          }
          if (next.below && !d.size && next.below !== d.c.below) {
            for (const o of D.cards)
              if (o.below === next.below && o.id !== d.c.id && Math.abs(o.x - next.x) < 2) o.below = d.c.id;
          }
          Object.assign(d.c, next);
        }
      });
    } else {
      render();
      if (!cancel) toast('원래 위치를 유지했습니다.');
    }
  }
  function cancelDrag() {
    finishDrag(true);
  }
  listen(document, 'pointerdown', (e) => {
    if (drag?.armed) {
      e.preventDefault();
      drag.x = e.clientX;
      drag.y = e.clientY;
      previewDrag();
      finishDrag();
      return;
    }
    const el = e.target.closest('[data-grab],[data-resize]');
    if (!el || !editing || e.button !== 0 || drag) return;
    e.preventDefault();
    commitLive();
    closePop();
    el.focus({ preventScroll: true });
    const c = card(el.closest('article').dataset.id),
      b = boxes.find((o) => o.id === c.id),
      p = rect(paper);
    drag = {
      c,
      b,
      size: !!el.dataset.resize,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      offX: e.clientX - p.left - b.x,
      offY: e.clientY - p.top - b.y,
      pid: e.pointerId,
    };
    el.setPointerCapture(e.pointerId);
  });
  listen(document, 'pointermove', (e) => {
    const d = drag;
    if (!d || (!d.armed && d.pid !== e.pointerId)) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.live && Math.hypot(d.x - d.sx, d.y - d.sy) < 4) return;
    if (!d.live) beginDrag(d);
    previewDrag();
  });
  listen(document, 'pointerup', (e) => {
    const d = drag;
    if (!d || d.armed || d.pid !== e.pointerId) return;
    if (d.live) {
      d.x = e.clientX;
      d.y = e.clientY;
      previewDrag();
      finishDrag();
    } else if (!d.size) {
      d.armed = true;
      beginDrag(d);
      previewDrag();
      toast('원하는 위치를 클릭하세요. Esc로 취소합니다.');
    } else drag = null;
  });
  listen(window, 'blur', cancelDrag);
  listen(document, 'pointercancel', cancelDrag);
  function keyMove(el, key) {
    const c = card(el.closest('article').dataset.id),
      b = boxes.find((o) => o.id === c.id);
    const dx = (key === 'ArrowRight') - (key === 'ArrowLeft'),
      dy = (key === 'ArrowDown') - (key === 'ArrowUp');
    const s = !!el.dataset.resize;
    change(() => {
      if (s) {
        c.w = clamp(c.w + dx * 2, 20, 100 - c.x);
        c.h = Math.max(81, b.h + dy * 18);
      } else {
        c.below = null;
        c.x = clamp(c.x + dx * 2, 0, 100 - c.w);
        c.y = Math.max(0, b.y + dy * 18);
      }
    });
    $(s ? '[data-resize]' : '[data-grab]', getEl(c.id)).focus({ preventScroll: true });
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
      '템플릿 편집',
      `<p>사진 표지는 배경을 넣은 텍스트 박스입니다. 텍스트 박스의 연필 메뉴에서 배경 사진을 바꾸거나 제거할 수 있습니다. 페이지 제목을 수정해도 메뉴의 챕터 이름은 유지됩니다.</p><p>글을 더블클릭하면 그 자리에서 수정할 수 있습니다. Enter는 현재 글 안에서 줄을 바꿉니다.</p><p>연필 왼쪽의 여섯 점을 끌거나 한 번 클릭해 이동하세요. 다른 블록의 아래쪽 가장자리에 놓으면 바로 아래에 맞춰집니다.</p><p>연필 메뉴에서 글을 나누거나 원문을 엽니다. 오른쪽 아래 손잡이로 폭과 최소 높이를 조절하세요.</p><p>완료하면 이 브라우저에 저장됩니다.</p>`,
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
  function makeForm(a) {
    showPop(
      a,
      '새 Chapter',
      `<label>이름<input id="newChapter" maxlength="42" placeholder="Chapter 이름" autocomplete="off"></label>
 <div class="formlist">${forms.map(([name, sub, ic], i) => `<label class="formitem"><input type="radio" name="form" value="${i}" ${i ? '' : 'checked'}><span class="formPic f${i}">${I(ic)}</span><span><b>${name}</b><small>${sub}</small></span>${I('check', 16)}</label>`).join('')}</div>
 <label class="titleOption"><input type="checkbox" id="withTitle" checked>챕터 이름을 Markdown 제목으로 추가</label>
 <div class="popRow"><button class="btn primary" data-act="makeOk">만들기</button></div>`,
      'largePop',
    );
    $('#newChapter').focus();
  }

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
    const node = a.closest('.widget'),
      id = node?.dataset.id || (inside ? pop.dataset.id : null),
      c = card(id),
      rid = Number(a.closest('.tableRow')?.dataset.row);
    if (!inside && anchor === a && !pop.hidden) {
      closePop();
      return;
    }
    if (!inside) closePop();
    if (
      !editing &&
      [
        'edit',
        'autoHeight',
        'del',
        'delYes',
        'applyName',
        'addRow',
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
            navItem('login', 'next', '로그인'),
        );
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
        makeForm(pAnchor);
        break;
      case 'makeOk': {
        const name = $('#newChapter').value.trim();
        if (!name) {
          $('#newChapter').focus();
          toast('Chapter 이름을 입력하세요.');
          return;
        }
        if (editing) {
          toast('먼저 편집을 완료하거나 취소하세요.');
          return;
        }
        chapters.push({
          name,
          doc: formDoc(name, +$('input[name=form]:checked').value, $('#withTitle').checked),
        });
        goChapter(chapters.length - 1);
        break;
      }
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
          D.cards.filter((o) => o.below === id).forEach((o) => (o.below = next.id));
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
        goChapter(0);
        break;
      case 'chapters':
      case 'records':
        showPop(
          pAnchor,
          act === 'records' ? '기록 모아보기' : 'Chapter',
          chapters
            .map((c, i) =>
              navItem(
                'choose',
                i ? 'book' : 'home',
                act === 'records' ? (c.name === c.doc.title ? c.name : c.name + ' · ' + c.doc.title) : c.name,
                'data-index="' + i + '"',
                current === i ? I('check', 15) : '',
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
        guide(a);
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
        if (rawOpen) showView(false);
        navigate(act === 'jump' ? $('[data-pid="' + a.dataset.to + '"]', paper) : getEl(a.dataset.ref));
        break;
      }
      case 'begin':
        startEdit();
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
        dayEdit($('[data-day="' + day + '"]', getEl(k)), card(k));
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
      case 'addRow': {
        let i = c.rows.findIndex((r) => !r[1].trim() && !r[2].trim());
        if (i < 0) {
          i = c.rows.length;
          change(() => c.rows.push([false, '', '']));
        }
        const field = $('.tableRow[data-row="' + i + '"] .cell', getEl(c.id));
        field.focus({ preventScroll: true });
        field.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'delRow':
        change(() => c.rows.splice(rid, 1));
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
          if (!v || act === 'clearDay') delete c.events[k];
          else c.events[k] = v;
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
        closePop();
        change(() => {
          c.title = n;
          c.custom = true;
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
          for (const o of D.cards)
            if (o.below === id) {
              o.below = c.below;
              o.y = c.y;
            }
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
    if (e.isComposing || e.keyCode === 229) return;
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
      if (editing) toast('완료를 눌러 저장하거나 취소를 눌러 돌아가세요.');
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

    if (e.key === 'Enter' && !editing && D.cards.length && el === document.body) startEdit();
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
      if (drag?.armed) previewDrag();
    },
    { passive: true },
  );

  render();
  listen(window, 'beforeunload', (event) => {
    if (editing || !lastSaved) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return () => {
    lifecycle.abort();
    observer.disconnect();
    cancelAnimationFrame(resizeFrame);
    clearTimeout(liveTimer);
    clearTimeout(toastTimer);
    $('#upload').onchange = null;
    document.body.classList.remove('reading', 'editing', 'railOpen', 'railOff', 'dragging');
  };
}
