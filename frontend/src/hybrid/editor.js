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
import { info, printChars, templateTextFormat, normalizeTextFormats, templateLine } from './markdown.js';
import { templateSourceVisible, momentViewButtons, templateHandles } from './momentView.js';
import { defs, clamp, copy, make, formDoc, toFlow } from './documents.js';
import { loadExampleWorkspace, EXAMPLE_REVISION } from './exampleChapters.js';
import { coreMoments, CORE_REVISION, isoDate, visibleRows, addDateRow, calculatedValue, summaryValues, dailyNoteText, setDailyNote } from './coreMoments.js';
import { groups } from './flow.js';
import { dateRecords, planDateRecords } from './dateRecords.js';
import { newTextBlock, removeBlock } from './blockLayout.js';
import { CANVAS_VERSION, COLS, STEP, GAP, plain, initialHeight, migrateCanvas, insertTemplate, bottom, canPlace, moveRect, resizeRect, viewportRect, planInsertion, planResize, planContentGrowth } from './templateCanvas.js';
import { pointerGhostRect } from './dragGeometry.js';
import { snapPlacement, sameNeighborPlan, alignmentSegments } from './alignmentGuides.js';
import { combineSelection, selectionBounds, rectangleSelection, planGroupMove, templateSelectionIntent } from './templateSelection.js';
import { initChapterDialog, removeChapters } from './chapterHome.js';
import { newId, normalizeExplorer, descendants, collectionTreeHTML, favoriteHeaderHTML, treeMenuButtonHTML, socialNavHTML, johnnyPopupHTML, explorerHTML, normalizeExplorerTypes, explorerCreateMenuHTML, explorerFilterHTML, placeExplorerItem, planExplorerDrop, applyExplorerDrop, explorerDropZone } from './explorer.js';
import scene from './cover.svg';
import { mountTextTools, formatSelection } from './textTools.js';
import { propertiesHTML, readProperties, styleAttributes, sideMargin, updateBorderEditor } from './templateStyle.js';

import { encodeMoment, decodeMoment, mapExplorer, requestWorkspace } from './workspaceApi.js';

export function mountEditor(accountEmail = '', onLogout = null, workspaceData = null) {
  const serverMode = workspaceData !== null;
  const lifecycle = new AbortController();
  function listen(target, event, handler, options = {}) {
    target.addEventListener(event, handler, {
      ...(typeof options === 'boolean' ? { capture: options } : options),
      signal: lifecycle.signal,
    });
  }
  document.body.classList.add('reading');
  $$('[data-i]').forEach((e) => (e.innerHTML = I(e.dataset.i)));
  $('#socialnav').innerHTML = socialNavHTML();
  function toast(t) {
    clearTimeout(toastTimer);
    $('#toast').textContent = t;
    $('#toast').classList.add('on');
    toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 2400);
  }
  function palette(movable) {
    return Object.entries(defs)
      .filter(function(entry) { return !serverMode || ['calendar','databox'].includes(entry[0]); })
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
  const viewDate=c=>{
    const calendar=D.cards.find(x=>x.id===c.calendarId&&x.kind==='calendar');
    return calendar?isoDate(new Date(...calendar.ym,selectedDay(calendar))):c.calendarId?'':isoDate(new Date());
  };
  const summaryHTML=c=>summaryValues(c,D.cards,viewDate(c)).map(r=>'<div class="coreSummaryRow"><b>'+E(r.label)+'</b><span>'+E(r.value===null?'원본 또는 금액 확인':r.value.toLocaleString('ko-KR'))+'</span></div>').join('');
  const selectedDate=c=>isoDate(new Date(...c.ym,selectedDay(c)));
  const dateMenuButton=()=>bIcon('dateMemoMenu','ellipsis','선택 날짜 메모 관리');
  function dateActionMenu(a,c){
    const date=selectedDate(c),records=dateRecords(D.cards,c.id,date),disabled=records.length?'':' disabled';
    showPop(a,date,'<div class="dateMemoActions"><button class="jump" data-act="dateMemoTransfer"'+disabled+'>'+I('copy',18)+'<span>메모 이동/복사</span></button><button class="jump danger" data-act="dateMemoDelete"'+disabled+'>'+I('trash',18)+'<span>메모 삭제</span></button></div>'+(records.length?'':'<p>선택 날짜에 메모가 없습니다.</p>'),'dateMemoPop');
    pop.dataset.id=c.id;pop.dataset.sourceDate=date;
  }
  function dateActionForm(a,c,mode,source){
    const items=dateRecords(D.cards,c.id,source);
    const fields=items.map(item=>'<label class="dateMemoCheck"><input type="checkbox" data-date-record="'+E(item.id)+'" checked><span>'+E(item.title)+' ('+item.count+')</span></label>').join('');
    const transfer=mode!=='delete';
    const body='<p>원본: '+E(source)+'</p>'+ (transfer?'<label>대상 날짜<input id="dateMemoTarget" type="date" value="'+(isoDate(new Date())===source?'':isoDate(new Date()))+'"></label><label class="dateMemoCheck"><input id="dateMemoCopy" type="checkbox">복사본 만들기</label><label class="dateMemoCheck"><input id="dateMemoMerge" type="checkbox">대상 날짜의 기존 메모에 추가</label>':'<p>선택한 날짜의 아래 메모만 삭제합니다. 실행 취소할 수 있습니다.</p>')+'<fieldset class="dateMemoItems"><legend>메모 선택</legend>'+fields+'</fieldset><p id="dateMemoError" role="alert" hidden></p><div class="popRow"><button class="flat" data-act="close">취소</button><button class="btn '+(transfer?'primary':'danger')+'" data-act="'+(transfer?'dateMemoApply':'dateMemoDeleteApply')+'">'+(transfer?'확인':'삭제')+'</button></div>';
    showPop(a,transfer?'메모 이동/복사':'메모 삭제',body,'dateMemoPop');
    pop.dataset.id=c.id;pop.dataset.sourceDate=source;
  }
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
        ev = c.events[k] || (c.dateSelector && D.cards.some(x=>x.calendarId===c.id&&x.dateView?.mode==='day'&&(x.kind==='textbox'?!!dailyNoteText(x,isoDate(new Date(y,m,d))).trim():x.kind==='databox'&&visibleRows(x,isoDate(new Date(y,m,d))).some(({row})=>row.slice(1).some(v=>String(v??'').trim()))))?'기록 있음':''),
        lab = `${y}년 ${m + 1}월 ${d}일 ${ev || '일정 입력'}`;
      h += `<button class="day ${(c.showSelectedMemos === true || c.dateSelector) && d === selectedDay(c) ? 'memoSelected' : ''} ${ev ? 'event' : ''} ${k === [now.getFullYear(), now.getMonth(), now.getDate()].join('-') ? 'today' : ''}" data-act="day" data-day="${d}" aria-pressed="${d === selectedDay(c)}" title="${E(lab)}" aria-label="${E(lab)}">${d}</button>`;
    }
    h += '</div>';
    const records=dateRecords(D.cards,c.id,selectedDate(c)),recordCount=records.reduce((sum,r)=>sum+r.count,0);
    if (c.showSelectedMemos !== true) return h+(c.dateSelector?'<div class="dateMemoFooter"><b>'+E(selectedDate(c))+'</b><span>메모 '+recordCount+'개</span>'+dateMenuButton()+'</div>':'');
    const day = selectedDay(c), memos = memoLines(c.events[[y, m, day].join('-')]);
    return h + `<section class="calendarMemos" aria-label="선택 날짜 메모"><div class="calendarMemoHead"><b>${m + 1}월 ${day}일</b><span>메모 ${memos.length}개</span><button class="flat" data-act="dayGo" data-id="${E(c.id)}" data-day="${day}">메모 수정</button>${dateMenuButton()}</div><div class="calendarMemoList">${memos.length ? memos.map(memo => `<div class="calendarMemoCard">${E(memo)}</div>`).join('') : '<p class="calendarMemoEmpty">등록된 메모가 없습니다.</p>'}</div></section>`;
  }
  function natural(c) {
    return c.kind === 'calendar'
      ? (c.showSelectedMemos === true ? 435 : 286)
      : c.kind === 'databox'
        ? Math.min(620, (editing ? 140 : 115) + 40 * (c.connection ? dataset(D.cards,c).rows.length : visibleRows(c,viewDate(c)).length))
        : c.kind==='button'?100:194;
  }
  function cardHTML(c, side = '', style = '') {
    if (['markdown', 'textbox', 'image'].includes(c.kind)) return special(c);
    const isCal = c.kind === 'calendar',
      t = c.kind === 'databox',
      head = isCal ? (c.custom ? c.title + ' · ' : '') + c.ym[0] + '년 ' + (c.ym[1] + 1) + '월' : c.title+(c.dateView?.mode==='day'?' · '+viewDate(c):'');
    const appearance=styleAttributes(c.commonStyle);
    return `<article class="widget ${c.kind} ${appearance.classes}" data-id="${c.id}" ${side ? 'data-side="' + side + '"' : ''} style="${style};${appearance.css}" aria-label="${E(head)}">
 <div class="wHead">
 <span class="swatch">${I(defs[c.kind][2])}</span>${c.commonStyle?.showTitle===false?'':'<b>'+E(head)+'</b>'}
 ${t ? '<span class="count">' + (c.connection ? dataset(D.cards,c).rows.length + '개 연결' : c.hideCompletion?visibleRows(c,viewDate(c)).length+'개':c.rows.filter((r) => r[0]).length + ' / ' + c.rows.length) + '</span>' : ''}
 <span class="spacer"></span>${t && c.columnsLocked===true ? '<span class="dbLockIcon" role="img" aria-label="열 구조 잠김" title="열 구조 잠김">'+I('lock',16)+'</span>' : ''}${isCal ? '<div class="navMonth">' + bIcon('prevMonth', 'prev', '이전 달') + bIcon('nextMonth', 'next', '다음 달') + '</div>' : ''}
 <div class="wActions" role="group" aria-label="템플릿 도구">${bIcon('edit', 'edit', head + ' 설정')}</div></div>
 <div class="wBody">${isCal ? calHTML(c) : t ? (c.connection ? linkedHTML(D.cards,c,editing) : dataBoxHTML(c, editing,viewDate(c))+(c.summaries?'<div class="coreSummary">'+summaryHTML(c)+'</div>':'')) : isStandard(c.kind) ? standardHTML(c,D.cards,editing) : aiHTML(c, editing)}</div>
 <button data-resize="${c.id}" class="grabSize" aria-label="${E(head)} 크기 조절" title="끌거나 방향키로 크기 조절">${I('size', 17)}</button>
 </article>`;
  }
  function placePop() {
    if (pop.hidden || !anchor) return;
    if(pop.classList.contains('dateMemoPop')&&innerWidth<=720){
      pop.style.left='10px';pop.style.top=Math.max(8,innerHeight-pop.offsetHeight-10)+'px';return;
    }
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
    if (exportDialog.open) placeExport();
  }
  function placeExport() {
    if (!exportDialog.open || !exportAnchor?.isConnected || pop.hidden) return;
    const button = exportAnchor.getBoundingClientRect(), menu = pop.getBoundingClientRect();
    const width = exportDialog.offsetWidth, height = exportDialog.offsetHeight, edge = 10, gap = 8;
    const maxLeft = Math.max(edge, innerWidth - width - edge);
    const maxTop = Math.max(edge, innerHeight - height - edge);
    const leftSide = menu.left - gap - width, rightSide = menu.right + gap;
    let left, top = clamp(button.top, edge, maxTop);
    if (leftSide >= edge) left = leftSide;
    else if (rightSide + width <= innerWidth - edge) left = rightSide;
    else {
      left = clamp(button.left, edge, maxLeft);
      const below = button.bottom + gap, above = button.top - gap - height;
      top = below + height <= innerHeight - edge ? below : above >= edge ? above : clamp(below, edge, maxTop);
    }
    exportDialog.style.left = left + 'px';
    exportDialog.style.top = top + 'px';
  }
  function closeExport(restoreFocus = false) {
    const trigger = exportAnchor;
    exportAnchor = null;
    trigger?.setAttribute('aria-expanded', 'false');
    if (exportDialog.open) exportDialog.close();
    if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
  }
  function setRailPopup(button, expanded) {
    if (!button?.matches('#rail .jump,[data-act=chapterMenu]')) return;
    button.setAttribute('aria-expanded', String(expanded));
  }
  function showPop(a, title, html, cls = '') {
    textTools?.hide();
    closeExport();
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
    closeExport();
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
    return '<label>실행 동작<select id="buttonAction"><option value="message" '+(s.action==='message'?'selected':'')+'>안내 메시지</option><option value="navigate" '+(s.action==='navigate'?'selected':'')+'>이 모먼트의 템플릿으로 이동</option></select></label><label id="buttonMessageField" '+(s.action==='navigate'?'hidden':'')+'>메시지<input id="buttonMessage" maxlength="160" value="'+E(s.message??'')+'"></label><label id="buttonTargetField" '+(s.action==='navigate'?'':'hidden')+'>이동 대상<select id="buttonTarget"><option value="">선택</option>'+options+'</select></label>';
  }
  function editCard(a, c) {
    const text = isText(c),
      title = text ? (templateTextFormat(c) === 'markdown' ? 'Markdown' : 'Text') : defs[c.kind][1];
    const name = text ? label(c) : c.title;
    const specific=[];
    if(text) specific.push({key:'textTools',label:'텍스트 설정',html:textSettings(c)});
    if(c.kind==='calendar') specific.push({key:'memos',label:'날짜 메모',html:`<label class="styleCheck"><input type="checkbox" id="showSelectedMemos" ${c.showSelectedMemos===true?'checked':''}> 선택 날짜 메모 하단 표시</label>`});
    if(c.kind==='databox'){
      specific.push({key:'columns',label:'열 구조',html:`<label class="styleCheck"><input type="checkbox" id="columnLock" ${c.columnsLocked===true?'checked':''} ${c.hideCompletion?'disabled':''}> 열 구조 잠금</label><small>잠금 중에도 행과 셀은 편집할 수 있습니다.</small>`});
      specific.push({key:'connection',label:'데이터 연결',html:`<small id="connectionLockedNote" ${c.columnsLocked===true?'':'hidden'}>데이터 연결을 수정하려면 열 구조 잠금을 해제하세요.</small><fieldset id="connectionLockArea" class="connectionSettings dbLockArea" aria-label="데이터 연결" ${c.columnsLocked===true?'disabled':''}><div id="connectionSettings"></div></fieldset>`});
    }
    if(c.kind==='button') specific.push({key:'buttonAction',label:'버튼 동작',html:buttonSettings(c)});
    if(c.kind==='image') specific.push({key:'imageTools',label:'이미지',html:navItem('photo','image','이미지 변경')});
    showPop(a,title+' 설정',propertiesHTML(c,name,specific)+
      `<div class="popRow"><button class="flat" data-act="autoHeight" ${c.sizeLocked===true?'disabled':''}>높이 맞춤</button><button data-act="applyName" class="btn primary">적용</button></div>
      <div class="popDanger"><button data-act="del" class="flat danger">${I('trash',16)}템플릿 삭제</button></div>`,'propertyPop');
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
  // 인증 진입 시 브라우저 내 계정별 저장 키를 사용한다. 기존 미리보기는 변경하지 않는다.
  const KEY = 'tempo:workspace:hybrid:v2' + (accountEmail ? ':account:' + encodeURIComponent(accountEmail) : '');
  let loggingOut = false;
  const paper = $('#paper'),
    pop = $('#pop'),
    exportDialog = $('#exportDialog');
  let exportAnchor = null, textTools;
  const card = (id) => (id === 'story' ? D.story : D.cards.find((c) => c.id === id)),
    getEl = (id) => (id === 'story' ? $('.story', paper) : $('.widget[data-id="' + id + '"]', paper));
  const rect = (e) => e.getBoundingClientRect(),
    small = () => paper.clientWidth < 530;

  let chapters = serverMode ? copy(workspaceData.chapters) : coreMoments(),
    current = 0,
    homeView = 0,
    managingChapters = false,
    selectedChapters = new Set(),
    pendingChapterDelete = [],
    pinned = null,
    atChapters = serverMode,
    links = serverMode ? [] : ['records', 'calendar', 'databox'];
  let folders = [], favorites = [], folder = null, favoritesExpanded = true, visibleTypes = normalizeExplorerTypes(),
    expandedFolders = new Set(), createFolderId = null, explorerClipboard = null, explorerUndo = [], selectedExplorer = null, contextFolder = null, trash = [];
  const openDoc = (ch) => {
    const doc={ ...normalizeTextFormats(migrateCanvas(copy(ch.doc))), chapterName: ch.name };
    for(const cal of doc.cards.filter(c=>c.dateSelector)){
      const now=new Date();cal.ym=[now.getFullYear(),now.getMonth()];
    }
    return doc;
  };
  const emptyDoc = () => openDoc({ name: '', doc: toFlow(formDoc('', 0, false)) });
  let D = chapters.length ? openDoc(chapters[0]) : emptyDoc(),
    quick = true,
    editing = false,
    rawOpen = false,
    showGuides = true,
    drag = null,
    selectedTemplates = new Set(),
    activeTemplateId = null,
    keyboardNavigation = false,
    marquee = null,
    anchor,
    toastTimer,
    liveBase = null,
    liveTimer,
    undo = [],
    redo = [],
    lastSaved = true,
    swallow = false;
  let storageReadable = true;
  if(serverMode){
    folders=copy(workspaceData.folders);
    const pref=workspaceData.preferences;
    favorites=Array.isArray(pref.favorites)?pref.favorites:[];
    current=chapters.length?0:-1;
    const index=chapters.findIndex(function(ch){return ch.explorerId===pref.pinnedId;});
    if(index>=0)pinned=index;
    if(pinned!==null)current=pinned;
    atChapters=!chapters.length || pinned===null;
    if(current>=0)D=openDoc(chapters[current]);
    quick=pref.quick!==false;showGuides=pref.showGuides!==false;
    homeView=[0,1,2].includes(pref.homeView)?pref.homeView:0;
    visibleTypes=normalizeExplorerTypes(pref.visibleTypes);
  } else try {
    const {local,replaced}=loadExampleWorkspace(localStorage,KEY);
    if (local && (!Array.isArray(local.chapters) || !local.chapters.every(ch => typeof ch?.name === 'string' && Array.isArray(ch?.doc?.cards)) || !Array.isArray(local.links)))
      throw new Error('Invalid workspace');
    if (local) {
      // Save the exact pre-migration workspace before a subsequent persist.
      if(local.chapters.some(ch=>ch.doc.canvasVersion!==CANVAS_VERSION)){
        try{
          const backupKey=KEY+':before-template-canvas-1';
          if(localStorage.getItem(backupKey)===null){
            const raw=localStorage.getItem(KEY);
            if(raw!==null)localStorage.setItem(backupKey,raw);
          }
        }catch{storageReadable=false;lastSaved=false;}
      }
      chapters = local.chapters.map((ch) => ({ ...ch, doc: migrateCanvas(toFlow(ch.doc)) }));
      if (Number.isInteger(local.pinned) && chapters[local.pinned]) pinned = local.pinned;
      current = chapters.length ? (pinned ?? 0) : -1;
      atChapters = replaced || !chapters.length;
      D = chapters.length ? openDoc(chapters[current]) : emptyDoc();
      links = local.links;
      ({ folders, favorites } = normalizeExplorer(chapters, local));
      // Keep historical deleted records for data compatibility; no new trash entries or UI.
      trash = Array.isArray(local.trash) ? local.trash : [];
      homeView = [0,1,2].includes(local.homeView) ? local.homeView : 0;
      visibleTypes = normalizeExplorerTypes(local.visibleTypes);
      quick = local.quick ?? true;
      showGuides = local.showGuides ?? true;
    }
  } catch {
    storageReadable = false;
    lastSaved = false;
  }
  ({ folders, favorites } = normalizeExplorer(chapters, {folders, favorites}));
  // Root Moments and Folders are valid. Do not migrate them into a Chapter.
  for (const f of folders) if(f.collection) expandedFolders.add(f.id);
  function expandAncestors(id) {
    const seen = new Set();
    while(id && !seen.has(id)) {
      seen.add(id);expandedFolders.add(id);
      id=folders.find(f=>f.id===id)?.parentId;
    }
  }
  expandAncestors(chapters[current]?.folderId);
  // 서버 저장은 Moment revision을 따라 순서대로 진행한다. 실패한 저장은 성공으로 표시하지 않는다.
  const revisions=serverMode?new Map(workspaceData.revisions):new Map();
  const savedDocuments=new Map(), dirtyDocuments=new Map();
  let queuedPreferences=null, savedPreferences='', saving=null, syncError='', serverBusy=false;
  function signature(doc){return JSON.stringify({...doc,revision:0});}
  function preferenceState(){
    return JSON.stringify({favorites,pinnedId:chapters[pinned]?.explorerId??null,homeView,visibleTypes,quick,showGuides});
  }
  if(serverMode){
    for(const ch of chapters)savedDocuments.set(ch.explorerId,signature(encodeMoment(ch.doc,0)));
    savedPreferences=preferenceState();
  }
  function queueServerSave(){
    if(chapters[current]){
      const ch=chapters[current],payload=encodeMoment(ch.doc,0);
      if(savedDocuments.get(ch.explorerId)!==signature(payload)||dirtyDocuments.has(ch.explorerId))dirtyDocuments.set(ch.explorerId,payload);
    }
    const pref=preferenceState();
    if(pref!==savedPreferences||queuedPreferences!==null)queuedPreferences=pref;
    if(dirtyDocuments.size||queuedPreferences!==null){lastSaved=false;void flushServer();}
  }
  async function flushServer(){
    if(!serverMode)return true;
    if(saving)return saving;
    if(!dirtyDocuments.size&&queuedPreferences===null)return !syncError;
    syncError='';
    saving=(async function saveQueue(){
      try{
        while(dirtyDocuments.size||queuedPreferences!==null){
          for(const [id,payload] of dirtyDocuments){
            const revision=revisions.get(id)??0;
            const newRevision=await requestWorkspace('/api/workspace/moments/'+encodeURIComponent(id),'PUT',{...payload,revision});
            if(newRevision!==revision+1)throw new Error('저장 버전을 확인하지 못했습니다.');
            revisions.set(id,newRevision);savedDocuments.set(id,signature(payload));
            if(dirtyDocuments.get(id)===payload)dirtyDocuments.delete(id);
          }
          if(queuedPreferences!==null){
            const value=queuedPreferences;
            await requestWorkspace('/api/workspace/preferences','PUT',{preferences:value});
            savedPreferences=value;
            if(queuedPreferences===value)queuedPreferences=null;
          }
        }
        lastSaved=true;return true;
      }catch(error){lastSaved=false;syncError=error.message||'서버 저장 실패';toast(syncError);return false;}
      finally{saving=null;setStatus();}
    })();
    setStatus();return saving;
  }
  async function replaceServerTree(items){
    const selectedId=chapters[current]?.explorerId,pinnedId=chapters[pinned]?.explorerId;
    const next=mapExplorer(items,chapters,workspaceData.settings);
    for(const ch of next.chapters){
      if(!revisions.has(ch.explorerId)){
        const data=await requestWorkspace('/api/workspace/moments/'+encodeURIComponent(ch.explorerId));
        ch.doc=decodeMoment(data,ch.name,workspaceData.settings);
        revisions.set(ch.explorerId,data.revision);savedDocuments.set(ch.explorerId,signature(encodeMoment(ch.doc,0)));
      }
    }
    chapters=next.chapters;folders=next.folders;
    ({folders,favorites}=normalizeExplorer(chapters,{folders,favorites}));
    current=chapters.findIndex(function(ch){return ch.explorerId===selectedId;});
    const pi=chapters.findIndex(function(ch){return ch.explorerId===pinnedId;});
    pinned=pi>=0?pi:null;
    if(current<0){D=emptyDoc();atChapters=true;}else{D=openDoc(chapters[current]);}
    undo=[];redo=[];overrides.clear();
    if(!folders.some(function(f){return f.id===folder;}))folder=null;
    selectedExplorer=null;closeExplorerMenu();render();
  }
  async function serverTree(action,after){
    if(serverBusy)return;
    serverBusy=true;$('#rail').inert=true;$('#frame').inert=true;
    try{
      commitLive();persist();
      if(!await flushServer())return;
      const value=await action();
      const items=Array.isArray(value)?value:await requestWorkspace('/api/explorer');
      await replaceServerTree(items);
      if(after)after(value);
      persist();
    }catch(error){toast(error.message||'탐색기 요청 실패');}
    finally{serverBusy=false;$('#rail').inert=false;$('#frame').inert=false;}
  }
  function serverCreate(kind,parent,name){
    void serverTree(function(){return requestWorkspace('/api/explorer','POST',{type:kind.toUpperCase(),parentId:parent,name});},function(item){
      revealType(kind);
      if(kind==='moment')goChapter(chapters.findIndex(function(ch){return ch.explorerId===item.id;}));
      else exBrowse(item.id);
    });
  }
  function setStatus() {
    if(serverMode){
      let status='서버에 저장됨';
      if(syncError)status='저장 실패 · Ctrl+S로 재시도';
      else if(saving||liveBase)status='변경사항 저장 중';
      else if(!lastSaved)status='미저장 변경사항';
      $('#saved').textContent=status;return;
    }
    $('#saved').innerHTML =
      I(liveBase ? 'edit' : 'save', 17) +
      (liveBase ? '변경사항 저장 중' : lastSaved ? '이 브라우저에 저장됨' : '이 창에서만 유지됨');
  }
  function persist() {
    if (chapters[current]) {
      if(serverMode){for(const c of D.cards)if(c.kind==='calendar'||c.kind==='databox')ensureIdentity(c);}
      chapters[current].name = D.chapterName;
      chapters[current].doc = copy(D);
      delete chapters[current].doc.chapterName;
    }
    if(serverMode){
      try{queueServerSave();}catch(error){lastSaved=false;syncError=error.message;toast(syncError);}
      setStatus();return;
    }
    if (!storageReadable) {
      setStatus();
      return;
    }
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ exampleRevision: EXAMPLE_REVISION, coreRevision: CORE_REVISION, chapters, current, links, quick, showGuides, pinned, homeView, visibleTypes, folders, favorites, trash }),
      );
      lastSaved = true;
    } catch {
      lastSaved = false;
    }
    setStatus();
  }
  function record(prev) {
    if (!prev || JSON.stringify(prev) === JSON.stringify(D)) {setStatus();return;}
    explorerUndo = []; // A document edit invalidates older full-workspace snapshots.
    undo.push(prev);
    if (undo.length > 60) undo.shift();
    redo = [];
    persist();
  }
  function commitLive() {
    clearTimeout(liveTimer);
    if (liveBase) {
      let b = liveBase;
      liveBase = null;
      record(b);
    }
  }
  function live() {
    if (!liveBase) liveBase = copy(D);
    clearTimeout(liveTimer);
    liveTimer = setTimeout(commitLive, 640);
    setStatus();
  }
  function change(fn, redraw = true) {
    commitLive();
    const p = copy(D);
    fn();
    record(p);
    if (redraw) render();
  }
  function step(back) {
    if (drag || !editing) return;
    commitLive();
    let from = back ? undo : redo,
      to = back ? redo : undo;
    if (!from.length) return;
    to.push(copy(D));
    D = from.pop();
    closePop();
    render();
    persist();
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
    $('#chapterName').textContent = atChapters ? '내 공간' : D.chapterName;
    $('#chapterName').title = $('#chapterName').textContent;
    const favoriteSection=$('#short');
    favoriteSection.remove();
    $('#mainnav').innerHTML =
      navItem('home', 'home', 'Home', !atChapters && current === (pinned ?? 0) ? 'aria-current="page"' : '') +
      navItem('exCreateMenu', 'plus', '새로 만들기', 'aria-haspopup="dialog" aria-expanded="false"', I('down',14)) +
      navItem('none', 'search', '검색', 'disabled') +
      '<div class="explorerSpaceHeader" data-ex-root-drop><button class="jump" data-act="chapters" title="내 공간">'+I('collection',17)+'<span>내 공간</span></button><button class="jump explorerFilterButton" data-act="exFilterMenu" title="보기 옵션" aria-label="보기 옵션" aria-haspopup="dialog" aria-expanded="false">'+I('sliders',15)+'<span>보기 옵션</span></button></div>'+
      collectionTreeHTML(chapters,folders,expandedFolders,atChapters?folder:undefined,atChapters?-1:current,visibleTypes) +
      '<div class="explorerRootEnd" data-ex-root-drop aria-hidden="true"></div>' +
      navItem('none','share','공유된 항목','disabled');
    $('#mainnav').insertBefore(favoriteSection,$('#mainnav').children[3]);
    const visibleFavorites=favorites.filter(id=>folders.some(f=>f.id===id)||chapters.some(c=>c.explorerId===id));
    $('#favoriteHead').innerHTML = favoriteHeaderHTML(visibleFavorites.length>0,favoritesExpanded);
    $('#links').innerHTML = favoritesExpanded ? visibleFavorites.map(id=>{
      const f=folders.find(x=>x.id===id), i=chapters.findIndex(x=>x.explorerId===id);
      if(!f&&i<0)return '';
      return '<div class="explorerTreeRow" style="--depth:1" data-ex-id="'+E(id)+'" data-ex-type="'+(f?'folder':'moment')+'" '+(f?.collection?'data-ex-chapter="true" ':'')+'> '+
        '<span class="explorerToggle"></span>'+navItem(f?'exFolder':'choose',f?(f.collection?'book':'folder'):'note',f?f.name:chapters[i].name,(f?'data-id="'+E(id)+'"':'data-index="'+i+'"')+' title="'+E(f?f.name:chapters[i].name)+'"')+treeMenuButtonHTML(f?f.name:chapters[i].name)+'</div>';
    }).join('') : '';
    if(atChapters && folder) $('#chapterName').textContent = folders.find(f=>f.id===folder)?.name || '내 공간';
  }
  const exMenu = $('#explorerMenu');
  let explorerMenuTrigger=null;
  const closeExplorerMenu = (restoreFocus=false) => {
    exMenu.hidden=true;
    if(explorerMenuTrigger){
      explorerMenuTrigger.setAttribute('aria-expanded','false');
      if(restoreFocus && explorerMenuTrigger.isConnected)explorerMenuTrigger.focus({preventScroll:true});
      explorerMenuTrigger=null;
    }
  };
  function exSnapshot() {
    commitLive();
    persist();
    explorerUndo.push(copy({chapters,folders,favorites,current,pinned,links,folder,trash}));
    if(explorerUndo.length>20)explorerUndo.shift();
  }
  function exRefresh() { selectedExplorer=null; closeExplorerMenu(); persist(); render(); }
  function exBrowse(id=null) {
    commitLive();
    closeExplorerMenu(); closePop(); folder=id; atChapters=true; managingChapters=false; selectedChapters.clear();
    if(id) expandAncestors(id);
    document.body.classList.remove('railOpen'); render(); window.scrollTo(0,0);
  }
  function exTarget(id) {
    const f=folders.find(x=>x.id===id), i=chapters.findIndex(x=>x.explorerId===id);
    return f?{type:'folder',item:f}:i>=0?{type:'moment',item:chapters[i],index:i}:null;
  }
  function contextExplorer(target,x,y,base=folder,trigger=null,keyboard=false) {
    commitLive();
    closeExplorerMenu();
    explorerMenuTrigger=trigger;
    if(trigger)trigger.setAttribute('aria-expanded','true');
    closePop();
    selectedExplorer=target; contextFolder=base;
    const t=exTarget(target), isFolder=t?.type==='folder';
    const action=(key,icon,label,disabled=false)=>'<button class="jump '+(key==='delete'?'danger':'')+'" data-ex-action="'+key+'" '+(disabled?'disabled':'')+'>'+I(icon,17)+'<span>'+E(label)+'</span></button>';
    const sep='<hr>';
    exMenu.innerHTML = t
      ? action('open',isFolder?(t.item.collection?'book':'folder'):'note','열기')+action('rename','edit','이름 바꾸기')+action('favorite','star',favorites.includes(target)?'즐겨찾기 해제':'즐겨찾기')+
        (isFolder?sep+action('create','note','새 Moment')+action('newFolder','folder','새 폴더'):action('homePin','home',pinned===t.index?'Home 지정 해제':'Home으로 지정'))+sep+
        action('cut','scissors','잘라내기',serverMode||t.item.collection===true)+action('copy','copy','복사',serverMode||t.item.collection===true)+(isFolder?action('paste','clipboard','붙여넣기',serverMode||!explorerClipboard):'')+sep+
        action('share','share','공유',true)+(isFolder?'':action('export','download','내보내기',true))+action('properties','info','속성')+sep+action('delete','trash','삭제')
      : (base ? action('create','note','새 Moment')+action('newFolder','folder','새 폴더') : action('newChapter','book','새 챕터')+action('create','note','새 모먼트')+action('newFolder','folder','새 폴더'))+sep+action('paste','clipboard','붙여넣기',serverMode||!explorerClipboard)+sep+action('more','ellipsis','더보기',serverMode);
    exMenu.hidden=false;
    exMenu.style.left=Math.max(8,Math.min(x,innerWidth-exMenu.offsetWidth-8))+'px';
    exMenu.style.top=Math.max(8,Math.min(y,innerHeight-exMenu.offsetHeight-8))+'px';
    if(keyboard)exMenu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  function revealType(kind) {
    if(!visibleTypes.includes(kind))visibleTypes=[...visibleTypes,kind];
  }
  function exQuickCreate(kind) {
    if(!['chapter','folder','moment'].includes(kind))return;
    if(serverMode){closePop();serverCreate(kind,null,null);return;}
    exSnapshot();closePop();
    const id=newId(),name={chapter:'새 챕터',folder:'새 폴더',moment:'새 모먼트'}[kind];
    revealType(kind);
    if(kind==='moment'){
      chapters.push({name,explorerId:id,folderId:null,doc:migrateCanvas(toFlow(formDoc(name,0,false)))});
      placeExplorerItem(chapters,folders,id,null,true);
      goChapter(chapters.length-1);
    }else{
      folders.push({id,name,parentId:null,...(kind==='chapter'?{collection:true}:{})});
      placeExplorerItem(chapters,folders,id,null,true);
      exBrowse(id);persist();
    }
  }
  function exNewFolder(parent=folder) {
    if(parent!==null&&!folders.some(f=>f.id===parent))return;
    const name=window.prompt('새 폴더 이름','새 폴더')?.trim().slice(0,100);
    if(!name)return;
    if(serverMode){serverCreate('folder',parent,name);return;}
    exSnapshot(); const id=newId();folders.push({id,name,parentId:parent});
    placeExplorerItem(chapters,folders,id,parent);if(parent)expandedFolders.add(parent);else revealType('folder');exRefresh();
  }
  function exMove(id,destination) {
    const plan=planExplorerDrop(chapters,folders,id,null,'background',destination);
    if(!plan){toast('이 위치로 이동할 수 없습니다.');return false;}
    exSnapshot();applyExplorerDrop(chapters,folders,plan);
    if(destination)expandAncestors(destination);
    else revealType(exTarget(id)?.type==='moment'?'moment':'folder');
    exRefresh();return true;
  }
  function exAction(action) {
    const id=selectedExplorer,t=exTarget(id),dest=t?.type==='folder'?id:contextFolder;
    closeExplorerMenu(exMenu.contains(document.activeElement));
    commitLive();
    if(action==='newChapter'){exQuickCreate('chapter');return;}
    if(action==='create'){if(dest===null||folders.some(f=>f.id===dest)){if(serverMode)serverCreate('moment',dest,null);else{createFolderId=dest; makeForm();}}return;}
    if(action==='newFolder'){exNewFolder(dest);return;}
    if(serverMode&&['paste','cut','copy','undo','more'].includes(action)){toast('서버 탐색기에서는 아직 이 기능을 지원하지 않습니다.');return;}
    if(action==='more'){exMenu.innerHTML='<button class="jump" data-ex-action="undo" '+(!explorerUndo.length?'disabled':'')+'>'+I('undo')+' 실행 취소</button>';exMenu.hidden=false;return;}
    if(action==='undo'){
      const snap=explorerUndo.pop();if(!snap)return;
      ({chapters,folders,favorites,current,pinned,links,folder,trash}=snap);
      D=current<0?emptyDoc():openDoc(chapters[current]); undo=[];redo=[];overrides.clear(); atChapters=true;exRefresh();return;
    }
    if(action==='paste'){
      if(dest!==null&&!folders.some(f=>f.id===dest))return;
      const clip=explorerClipboard,source=clip&&exTarget(clip.id);if(!source)return;
      if(clip.cut){if(exMove(clip.id,dest))explorerClipboard=null;}
      else if(source.type==='moment'){exSnapshot();const id=newId();chapters.push({...copy(source.item),name:source.item.name+' (복사)',explorerId:id,folderId:dest});placeExplorerItem(chapters,folders,id,dest);if(dest===null)revealType('moment');exRefresh();}
      else {
        exSnapshot();
        const subtree=descendants(folders,clip.id), original=folders.filter(f=>subtree.has(f.id)), remap=new Map(original.map(f=>[f.id,newId()]));
        folders.push(...original.map(f=>({...f,id:remap.get(f.id),name:f.id===clip.id?f.name+' (복사)':f.name,parentId:f.id===clip.id?dest:remap.get(f.parentId)})));
        chapters.push(...chapters.filter(c=>subtree.has(c.folderId)).map(c=>({...copy(c),explorerId:newId(),folderId:remap.get(c.folderId)})));
        placeExplorerItem(chapters,folders,remap.get(clip.id),dest);if(dest===null)revealType('folder');exRefresh();
      }
      return;
    }
    if(!t)return;
    if(action==='open'){t.type==='folder'?exBrowse(id):goChapter(t.index);return;}
    if(action==='rename'){
      const name=window.prompt('이름 바꾸기',t.item.name)?.trim().slice(0,100);if(!name)return;
      if(serverMode){void serverTree(function(){return requestWorkspace('/api/explorer/'+encodeURIComponent(id),'PATCH',{name});});return;}
      exSnapshot();t.item.name=name;if(t.type==='moment'&&t.index===current)D.chapterName=name;exRefresh();return;
    }
    if(action==='homePin'&&t.type==='moment'){exSnapshot();pinned=pinned===t.index?null:t.index;exRefresh();return;}
    if(action==='favorite'){exSnapshot();favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];exRefresh();return;}
    if(action==='cut'||action==='copy'){if(t.item.collection===true)return;explorerClipboard={id,cut:action==='cut'};toast(action==='cut'?'잘라냈습니다.':'복사했습니다.');return;}
    if(action==='properties'){window.alert((t.type==='folder'?(t.item.collection?'Chapter':'폴더'):'Moment')+' · '+t.item.name);return;}
    if(action==='delete'){
      if(serverMode){
        if(t.type==='folder'&&(folders.some(function(f){return f.parentId===id;})||chapters.some(function(ch){return ch.folderId===id;}))){toast('하위 항목을 먼저 삭제하거나 이동해 주세요.');return;}
        if(window.confirm(t.item.name+'을(를) 삭제하시겠습니까? 서버에서 삭제되며 복구할 수 없습니다.'))void serverTree(function(){return requestWorkspace('/api/explorer/'+encodeURIComponent(id),'DELETE');});
        return;
      }
      const subtree=t.type==='folder'?descendants(folders,id):new Set();
      const indices=t.type==='moment'?[t.index]:chapters.flatMap((c,i)=>subtree.has(c.folderId)?[i]:[]);
      if(!window.confirm(t.item.name+'을(를) 삭제하시겠습니까? 휴지통으로 이동하지 않으며 실행 취소 기록이 남아 있을 때만 Ctrl+Z로 복원할 수 있습니다.'))return;
      exSnapshot();
      const removedIds=new Set([...subtree,...indices.map(i=>chapters[i].explorerId)]);
      ({chapters,current,pinned,links}=removeChapters(chapters,current,pinned,links,indices));
      folders=folders.filter(f=>!subtree.has(f.id));favorites=favorites.filter(f=>!removedIds.has(f));
      if(subtree.has(folder))folder=null;
      D=current<0?emptyDoc():openDoc(chapters[current]);undo=[];redo=[];overrides.clear();atChapters=true;exRefresh();
    }
  }
  listen(document,'contextmenu',e=>{
    if(!e.target.closest('#chapterHome,#mainnav,#links'))return;
    const row=e.target.closest('[data-ex-id]');
    if(!row&&!e.target.closest('#chapterHome')&&!e.target.closest('[data-ex-root-drop]'))return;
    e.preventDefault();contextExplorer(row?.dataset.exId??null,e.clientX,e.clientY,e.target.closest('[data-ex-root-drop]')?null:folder,row?.querySelector('.explorerTreeMenu')||null);
  });
  listen(exMenu,'click',e=>{const b=e.target.closest('[data-ex-action]');if(b&&!b.disabled)exAction(b.dataset.exAction);});
  listen(document,'pointerdown',e=>{if(!exMenu.contains(e.target)&&!explorerMenuTrigger?.contains(e.target))closeExplorerMenu();},true);
  const explorerDragType='application/x-tempo-explorer';
  let explorerDragId=null;
  const clearExplorerDrop=()=>$$('.explorerDropBefore,.explorerDropAfter,.explorerDropInside').forEach(row=>row.classList.remove('explorerDropBefore','explorerDropAfter','explorerDropInside'));
  function dropTarget(e,id) {
    if(e.target.closest('#short'))return null; // Favorites are shortcuts, not containers.
    const row=e.target.closest('[data-ex-id][draggable=true]');
    if(row){
      const r=row.getBoundingClientRect(),zone=explorerDropZone((e.clientY-r.top)/Math.max(1,r.height));
      const plan=planExplorerDrop(chapters,folders,id,row.dataset.exId,zone);
      return plan?{plan,element:row,zone}:null;
    }
    const root=e.target.closest('[data-ex-root-drop]'),list=e.target.closest('#chapterHome .explorerList');
    if(!root&&!list)return null;
    const plan=planExplorerDrop(chapters,folders,id,null,'background',root?null:folder);
    return plan?{plan,element:root||list,zone:'inside'}:null;
  }
  listen(document,'dragstart',e=>{
    const row=e.target.closest('[data-ex-id][draggable=true]');
    if(!row||!e.dataTransfer)return;
    if(e.target.closest('.explorerTreeMenu,.explorerToggle,.explorerHomeMark')){e.preventDefault();return;}
    explorerDragId=row.dataset.exId;
    e.dataTransfer.setData(explorerDragType,explorerDragId);
    e.dataTransfer.effectAllowed='move';
  });
  listen(document,'dragover',e=>{
    if(!explorerDragId||!e.dataTransfer?.types.includes(explorerDragType))return;
    clearExplorerDrop();
    const target=dropTarget(e,explorerDragId);
    if(!target)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';
    target.element.classList.add({before:'explorerDropBefore',after:'explorerDropAfter',inside:'explorerDropInside'}[target.zone]);
  });
  listen(document,'dragleave',e=>{if(explorerDragId&&!e.relatedTarget)clearExplorerDrop();});
  listen(document,'dragend',()=>{explorerDragId=null;clearExplorerDrop();});
  listen(document,'drop',e=>{
    const id=e.dataTransfer?.getData(explorerDragType);
    if(!id||id!==explorerDragId)return;
    const target=dropTarget(e,id);
    explorerDragId=null;clearExplorerDrop();
    if(!target)return;
    e.preventDefault();
    if(serverMode){
      const targetId=target.plan.targetId??null;
      const zone=targetId===null?'BACKGROUND':target.zone.toUpperCase();
      void serverTree(function(){return requestWorkspace('/api/explorer/drop','POST',{sourceId:id,targetId,zone,backgroundParentId:zone==='BACKGROUND'?target.plan.parent:null});});
      return;
    }
    exSnapshot();
    const parent=applyExplorerDrop(chapters,folders,target.plan);
    if(parent)expandAncestors(parent);
    else revealType(exTarget(id)?.type==='moment'?'moment':exTarget(id)?.item.collection?'chapter':'folder');
    if(target.plan.merge){if(target.plan.parent===null)revealType('folder');toast('새 폴더에 모먼트를 정리했습니다.');}
    exRefresh();
  });
  function goChapter(i) {
    if (!chapters[i]) {
      if (!chapters.length) { atChapters = true; render(); }
      return;
    }
    commitLive();
    closePop();
    document.body.classList.remove('railOpen');
    const leavingChapters = atChapters;
    setActiveTemplate(null);
    if(current!==i||leavingChapters)selectedTemplates.clear();
    managingChapters = false;
    selectedChapters.clear();
    atChapters = false;
    expandAncestors(chapters[i].folderId);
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
    } else if (leavingChapters) {rawOpen=false;overrides.clear();render();}
    window.scrollTo(0, 0);
  }
  let overrides = new Set(),
    activeLine = null;
  // 동일한 캔버스에서 텍스트만 원문 편집기로 표시한다. 일반 Text의 형식은 유지한다.
  const isSource = c => editing && templateSourceVisible(c, rawOpen, overrides);
  const isText = (c) => c?.kind === 'markdown' || c?.kind === 'textbox';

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
      daily=c.kind==='textbox'&&c.dateView?.mode==='day',
      title = E(daily?label(c)+' · '+(viewDate(c)||'캘린더 없음'):label(c)),
      raw = md && isSource(c);
    let body = daily
      ? '<textarea class="dailyNoteInput" aria-label="'+title+'" placeholder="선택 날짜의 기록" '+(editing&&viewDate(c)?'':'readonly')+'>'+E(dailyNoteText(c,viewDate(c)))+'</textarea>'
      : md
      ? raw
        ? `<textarea class="rawInput" aria-label="${title} Markdown 원문" spellcheck="false" placeholder="Markdown 입력" ${editing ? '' : 'readonly'}>\n${E(c.text)}</textarea>`
        : rowsHTML(c)
      : c.url
        ? `<img class="photo" alt="${title}" src="${E(c.url)}">`
        : `<button class="photoSlot" data-act="photo">${I('image', 30)}이미지 선택</button>`;
    const appearance=styleAttributes(c.commonStyle);
    return `<article data-id="${c.id}" aria-label="${title}" style="${appearance.css}" class="widget ${appearance.classes} special ${c.kind}${c.kind==='markdown'&&!c.background?' plainBlock':''} ${c.kind === 'textbox' ? 'markdown boxText' : ''} ${c.background && (!raw || rawOpen) ? 'banner' : ''} ${raw ? 'raw' : ''}">
 <div class="wActions" role="group" aria-label="템플릿 도구">${bIcon('edit', 'edit', title + ' 설정')}${raw&&!rawOpen?bIcon('rawDone','check','원문 편집 닫기'):''}</div>
 ${c.commonStyle?.showTitle===true?'<div class="commonSpecialTitle">'+title+'</div>':''}
 ${c.background ? (raw && !rawOpen ? `<div class="bgInfo" title="배경은 텍스트 박스의 연필 메뉴에서 변경할 수 있습니다"><img alt="" src="${E(background(c))}">텍스트 박스 · 배경 사진</div>` : `<img class="coverImg" alt="" src="${E(background(c))}">`) : ''}<div class="blockBody">${body}</div><button class="grabSize" data-resize="${c.id}" aria-label="${title} 크기 조절">${I('size')}</button></article>`;
  }
  // Each text/template owns its content and stable ID; rows only own placement.
  const story=()=>D.story;
  function setBody(c,value){c.text=value;}
  // 클릭 활성화는 일시적인 UI 상태이며 삭제 대상 선택 및 저장 데이터와 별개다.
  function paintActiveTemplate(){
    if(!editing||atChapters||!D.cards.some(c=>c.id===activeTemplateId))activeTemplateId=null;
    for(const el of $$('.canvasItem',paper))el.classList.toggle('activeTemplate',el.dataset.object===activeTemplateId);
  }
  function setActiveTemplate(id){
    activeTemplateId=id;
    paintActiveTemplate();
  }
  function paintSelection(){
    paintActiveTemplate();
    selectedTemplates=new Set([...selectedTemplates].filter(id=>editing&&!atChapters&&card(id)));
    for(const el of $$('.canvasItem',paper)){
      el.classList.toggle('selectedTemplate',selectedTemplates.has(el.dataset.object));
    }
    const button=$('[data-act=deleteSelection]');
    if(button){
      button.hidden=!selectedTemplates.size;
      button.setAttribute('aria-label',selectedTemplates.size+'개 선택 템플릿 삭제');
      button.title=selectedTemplates.size+'개 선택 템플릿 삭제';
      button.lastElementChild.textContent=selectedTemplates.size+'개';
    }
  }
  function selectTemplates(ids,mode='replace'){
    selectedTemplates=combineSelection(selectedTemplates,ids,mode);
    paintSelection();
  }
  function selectionMode(e){return e.ctrlKey||e.metaKey?'toggle':e.shiftKey?'add':'replace';}
  function focusCanvas(){$('.canvasSurface',paper)?.focus({preventScroll:true});}
  function startMarquee(e,surface){
    const b=rect(surface);
    marquee={surface,pid:e.pointerId,sx:e.clientX-b.left,sy:e.clientY-b.top,x:e.clientX,y:e.clientY,mode:selectionMode(e),previous:new Set(selectedTemplates),live:false};
    closePop();
    if(marquee.mode==='replace')selectTemplates([]);
    focusCanvas();e.preventDefault();surface.setPointerCapture(e.pointerId);
  }
  function paintMarquee(){
    const m=marquee;if(!m||!m.live)return;const b=rect(m.surface);
    const x=Math.max(b.left,Math.min(b.right,m.x)),y=Math.max(b.top,Math.min(b.bottom,m.y));
    const startX=b.left+m.sx,startY=b.top+m.sy;
    const area={left:Math.min(startX,x),top:Math.min(startY,y),width:Math.abs(x-startX),height:Math.abs(y-startY)};
    if(!m.overlay){
      m.overlay=document.createElement('div');m.overlay.className='selectionMarquee';m.overlay.setAttribute('aria-hidden','true');
      $('#floating').append(m.overlay);
    }
    Object.assign(m.overlay.style,{left:area.left+'px',top:area.top+'px',width:area.width+'px',height:area.height+'px'});
    const hits=rectangleSelection($$('.canvasItem',paper).map(el=>({id:el.dataset.object,rect:rect(el)})),area);
    selectedTemplates=combineSelection(m.previous,hits,m.mode);paintSelection();
  }
  function finishMarquee(cancel=false){
    const m=marquee;if(!m)return;
    marquee=null;m.overlay?.remove();
    if(cancel){selectedTemplates=m.previous;paintSelection();}
    if(m.live){
      if(!cancel&&selectedTemplates.size)setActiveTemplate([...selectedTemplates].at(-1));
      swallow=true;setTimeout(()=>swallow=false,60);
    }
  }
  function deleteSelectedTemplates(){
    if(!editing||atChapters||!selectedTemplates.size)return;
    const ids=new Set(selectedTemplates);
    closePop();selectedTemplates.clear();
    change(()=>{D.cards=D.cards.filter(c=>!ids.has(c.id));});
    focusCanvas();
    toast(ids.size+'개 템플릿 삭제 · Ctrl+Z로 복원');
  }
  function selectionDelete(a){
    if(!editing||atChapters||!selectedTemplates.size)return;
    showPop(a,'선택한 템플릿을 삭제할까요?',
      '<p>선택한 '+selectedTemplates.size+'개 템플릿과 내용을 삭제합니다. 실행 취소로 복원할 수 있습니다.</p><div class="popRow"><button class="flat" data-act="close">취소</button><button class="btn danger" data-act="deleteSelectionYes">삭제</button></div>');
  }
  function itemHTML(c){
    const handles=editing?templateHandles(c,label(c)):'';
    const r=c.placement;
    return '<section class="object canvasItem'+(plain(c)?' canvasText'+(r.h*STEP-GAP<32?' compactText':''):'')+'" data-object="'+E(c.id)+'" style="left:'+r.x/COLS*100+'%;top:'+r.y*STEP+'px;width:calc('+r.w/COLS*100+'% - '+GAP+'px);height:'+(r.h*STEP-GAP)+'px">' +cardHTML(c)+(c.sizeLocked===true?'<span class="sizeLockIcon" role="img" title="크기 잠김" aria-label="크기 잠김">'+I('lock',16)+'</span>':'')+handles+'</section>';
  }
  function flowHTML(){
    return '<div class="canvasSurface" tabindex="0" aria-label="템플릿 배치 영역" style="height:'+Math.max(120,bottom(D.cards)*STEP+(editing?160:8))+'px">'+D.cards.map(itemHTML).join('')+'</div>';
  }
  // Measure only overflowing templates, using a temporary intrinsic-height copy at the same width.
  // The live DOM and input focus are kept intact while the layout model is updated.
  const contentScrollNodes='.wBody,.blockBody,.rawInput,.dataScroll,.connectionScroll,.standardTemplate,.calendarMemoList,.protected,.stdHabit,textarea';
  function growTextareas(widget){
    for(const t of widget.querySelectorAll('textarea:not(.rawInput)')){
      if(t.scrollHeight>t.clientHeight+1){
        t.style.height=(t.scrollHeight+Math.max(0,t.offsetHeight-t.clientHeight))+'px';
      }
    }
  }
  function contentHeight(widget,c){
    if(c.sizeLocked===true||c.kind==='image'||!widget.clientWidth)return null;
    growTextareas(widget);
    const overflows=el=>el.clientHeight>0&&el.scrollHeight>el.clientHeight+1;
    if(!overflows(widget)&&![...widget.querySelectorAll(contentScrollNodes)].some(overflows))return null;
    const item=widget.parentElement, clone=item.cloneNode(true);
    clone.classList.add('measureTemplate');
    clone.setAttribute('aria-hidden','true');
    item.parentElement.appendChild(clone);
    try{
      const measured=clone.querySelector('.widget');
      for(const t of measured.querySelectorAll('textarea')){
        t.style.setProperty('box-sizing','border-box','important');
        t.style.setProperty('height','auto','important');
        const needed=t.scrollHeight+Math.max(0,t.offsetHeight-t.clientHeight);
        t.style.setProperty('height',needed+'px','important');
      }
      let height=measured.offsetHeight;
      // The regular text padding replaces compact padding once the card reaches 32px.
      if(clone.classList.contains('compactText')&&height>=32){
        clone.classList.remove('compactText'); height=measured.offsetHeight;
      }
      return height;
    }finally{clone.remove();}
  }
  function layout(allowGrowth = true){
    if(atChapters)return;
    const surface=$('.canvasSurface',paper);if(!surface)return;
    // Never reposition the canvas while a user is dragging or resizing.
    if(allowGrowth&&!drag&&!marquee&&!columnDrag){
      const heights=new Map();
      for(const c of D.cards){
        // 원문 편집에 필요한 스크롤은 템플릿 내부에서 처리한다.
        if(rawOpen && isText(c))continue;
        const el=getEl(c.id);
        if(el){const h=contentHeight(el,c);if(h!==null)heights.set(c.id,h);}
      }
      const positions=planContentGrowth(D.cards,heights);
      if(positions.size){
        for(const c of D.cards){
          const r=positions.get(c.id);if(!r)continue;
          c.placement={...r};
          const item=getEl(c.id)?.parentElement;if(!item)continue;
          item.style.left=r.x/COLS*100+'%';
          item.style.top=r.y*STEP+'px';
          item.style.width='calc('+r.w/COLS*100+'% - '+GAP+'px)';
          item.style.height=(r.h*STEP-GAP)+'px';
          item.classList.toggle('compactText',plain(c)&&r.h*STEP-GAP<32);
        }
        persist();
      }
    }
    surface.style.height=Math.max(120,bottom(D.cards)*STEP+(editing?160:8))+'px';
  }
  function fitTemplate(c){
    if(c.sizeLocked===true)return;
    const el=getEl(c.id),body=el?.querySelector('.blockBody,.wBody');
    if(!body)return;
    const header=['.wHead','.commonSpecialTitle','.bgInfo'].reduce((n,selector)=>n+(el.querySelector(selector)?.offsetHeight??0),0);
    const style=getComputedStyle(body),padding=parseFloat(style.paddingBottom)||0;
    const top=body.getBoundingClientRect().top,scale=zoomPercent(D.zoom)/100;
    const measuredHeight=body.children.length?Math.max(...[...body.children].map(child=>(rect(child).bottom-top)/scale+(parseFloat(getComputedStyle(child).marginBottom)||0)))+padding:body.scrollHeight;
    const raw=body.querySelector('.rawInput');
    const contentHeight=raw?Math.max(measuredHeight,raw.scrollHeight+parseFloat(style.paddingTop||0)+padding):measuredHeight;
    const height=Math.max(initialHeight(c,c.placement.w),Math.ceil((Math.max(contentHeight,body.scrollHeight>body.clientHeight?body.scrollHeight:0)+header+GAP+2)/STEP));
    const desired={...c.placement,h:height};
    const plan=planResize(D.cards,c,desired);
    if(plan){for(const other of D.cards){const p=plan.positions.get(other.id);if(p)other.placement={...p};}}
    else toast('높이를 맞출 수 없습니다.');
  }
  function insert(kind,afterId=null){
    if(serverMode&&!['calendar','databox'].includes(kind)){toast('Calendar와 DataBox만 사용할 수 있습니다.');return;}
    if(!editing)startEdit({skip:true});
    if(kind==='markdown'||kind==='title'){
      const c=newTextBlock(D.cards,kind==='title'?'# '+D.chapterName:'');
      c.textFormat=kind==='title'?'markdown':'text';
      if(kind==='title')overrides.add(c.id);
      change(()=>insertTemplate(D.cards,c,afterId));
      setCaret(c.id,0,9999);return;
    }
    const cover=kind==='cover';if(cover)kind='textbox';
    let n=1;while(card(kind+'-'+n))n++;
    const c=make(kind,n,0,0,100,{textbox:cover?154:130,calendar:290,databox:254,ai:240,image:225,button:100}[kind]??240);
    c.at=0;c.side='center';
    if(cover){c.background='seoul';c.text='# '+D.chapterName;}
    change(()=>insertTemplate(D.cards,c,afterId));
    getEl(c.id)?.scrollIntoView({block:'center'});
  }
  // 서식이 있는 텍스트만 개별 원문 편집을 열고 일반 글은 직접 입력한다.
  listen(paper,'dblclick',e=>{
    if(!editing||e.target.closest('button,input,textarea'))return;
    const id=e.target.closest('.widget')?.dataset.id,c=card(id);
    if(!isText(c)||c.dateView?.mode==='day'||templateTextFormat(c)!=='markdown'||isSource(c))return;
    if(!e.target.closest('.blockBody'))return;
    commitLive();
    overrides.add(id);
    render();
    $('.rawInput',getEl(id))?.focus({preventScroll:true});
  },true);
  function render(allowGrowth = true) {
    textTools?.hide();
    if (anchor?.matches('[data-act=chapterMenu]')) closePop();
    $('#chapterHome').hidden = !atChapters;
    $('#workspace').hidden = atChapters;
    $('#actionbar').hidden = atChapters;
    $('#workspace').style.setProperty('--tempo-side-margin',sideMargin(D.sideMargin)*2+'%');
    paper.style.zoom = String(zoomPercent(D.zoom) / 100);
    paper.style.setProperty('--tempo-canvas-zoom',paper.style.zoom);
    editing = !atChapters;
    document.body.classList.toggle('editing', editing);
    document.body.classList.toggle('reading', !editing);
    if (atChapters) {
      activeTemplateId=null;
      selectedTemplates.clear();
      paper.innerHTML = '';
      $('#chapterHome').innerHTML = explorerHTML(chapters, folders, folder, pinned, favorites, homeView);
      sidebar();
      setStatus();
      return;
    }
    const sy = scrollY;
    const has = D.cards.length > 0 || !!story().text;
    $('#addSpace').innerHTML =
      editing
        ? `<button class="btn ${!has ? 'primary' : ''}" data-act="add" aria-label="템플릿 추가">${I('plus')}<span class="addLong">템플릿${!has ? ' 추가' : ''}</span></button>`
        : '';
    $('#viewActions').innerHTML = (editing
      ? '<button class="btn selectedDelete" data-act="deleteSelection" hidden>'+I('trash',16)+'<span></span></button>' : '')
      + momentViewButtons(rawOpen) + bIcon('chapterMenu','ellipsis','모먼트 메뉴','aria-expanded="false"');
    $('#viewActions').hidden = false;
    paper.className = 'newCanvas ' + (showGuides ? 'guides' : '') + (rawOpen ? ' markdownView' : '');
    paper.innerHTML = '<article data-id="story" class="story templateStory">' + flowHTML() + '</article>';
    paintColumnSelection();
    paintSelection();
    if (!editing && !quick) $$('.check', paper).forEach((e) => e.setAttribute('aria-disabled', 'true'));
    sidebar();
    setStatus();
    layout(allowGrowth);
    if (scrollY !== sy) window.scrollTo(0, sy);
  }
  function renderPaper() {
    render();
  }
  // 두 보기는 직접 편집을 지원한다. 전환 전 입력을 저장한다.
  function startEdit() { /* 기존 호출 지점 호환: 별도 편집 모드 전환은 필요 없다. */ }
  function showView(raw) {
    if(drag)cancelDrag();
    finishMarquee(true);
    commitLive();
    closePop();
    rawOpen = raw;
    activeTemplateId=null;
    overrides.clear();
    selectedTemplates.clear();
    selectedColumn=null;
    render(false);
    $('[data-act="'+(raw?'raw':'gui')+'"]')?.focus({preventScroll:true});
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
  function rowsHTML(c){
    const lines=c.text.split('\n'),ranges=groups(lines);
    if(templateTextFormat(c)!=='markdown')return lines.map((l,j)=>rowHTMLAt(l,j,c)).join('');
    let out='';
    for(let i=0;i<lines.length;i++){
      const g=ranges[i],t=g?.t;
      if(t==='표'||t==='코드 블록'){
        const part=lines.slice(i,g.z+1);
        out+='<section class="protected" data-start="'+i+'" data-end="'+g.z+'" title="더블클릭하여 원문 편집">';
        if(t==='표'){
          out+='<table>'+part.map((l,j)=>j===1?'':'<tr>'+l.trim().replace(/^\\||\\|$/g,'').split('|').map(v=>'<'+(j?'td':'th')+'>'+printChars(info(v.trim()).tokens,true)+'</'+(j?'td':'th')+'>').join('')+'</tr>').join('')+'</table>';
        }else out+='<pre>'+E(part.filter((l,k)=>!((k===0||k===part.length-1)&&/^\\s*(`{3,}|~{3,})/.test(l))).join('\n'))+'</pre>';
        out+='</section>';i=g.z;
      }else out+=rowHTMLAt(lines[i],i,c);
    }
    return out;
  }
  function rowHTMLAt(l, j, c) {
    const m = templateLine(c,l);
    return `<div class="mdline ${m.cls} ${l ? '' : 'blank'}">${m.mark.replace('data-ln="0"', 'data-ln="' + j + '"')}<div class="rowText" data-line="${j}" ${editing ? 'contenteditable="plaintext-only" role="textbox" spellcheck="false" aria-label="' + E(label(c)) + ' ' + (j + 1) + '행"' : m.cls.startsWith('head') ? 'role="heading" aria-level="' + m.cls.slice(-1) + '"' : ''}>${printChars(m.tokens, true) || '<br>'}</div></div>`;
  }
  function lineModel(c, text) {
    return templateLine(c,text);
  }
  function ctxRow(r) {
    const c = card(r.closest('article').dataset.id),
      j = +r.dataset.line,
      lines = c.text.split('\n');
    return { c, j, lines, m: lineModel(c, lines[j]) };
  }
  function setCaret(id, j, n) {
    const el=getEl(id);if(!el)return;
    const row = $('[data-line="' + j + '"]', el);
    if (!row){const raw=$('.rawInput',el);if(raw){raw.focus({preventScroll:true});const lines=raw.value.split('\n');const line=clamp(j,0,lines.length-1);const pos=lines.slice(0,line).reduce((sum,l)=>sum+l.length+1,0)+clamp(n,0,lines[line].length);raw.setSelectionRange(pos,pos);}return;}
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
    if (templateTextFormat(c)==='text' && (e.ctrlKey||e.metaKey) && ['b','i'].includes(e.key.toLowerCase())) { e.preventDefault(); return; }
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
  listen(paper,'focusout',()=>commitLive());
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
    if (t.matches('.dailyNoteInput')) setDailyNote(c,viewDate(c),t.value);
    else if (t.matches('.aiPrompt')) c.text = t.value;
    else if (t.dataset.column !== undefined) {
      if(c.columnsLocked===true)return;
      c.columns ??= [...fields(c)];
      c.columns[Number(t.dataset.column)] = t.value;
    } else if (t.matches('.rawInput')) setBody(c, t.value);
    else if (t.dataset.linkCell !== undefined && c.connection) {
      const col = c.connection.extra.find(x=>x.id===t.dataset.linkCell);
      if (col) { col.values ??= {}; col.values[t.dataset.linkRow] = t.value; }
    } else if (t.dataset.field && !c.connection && !t.dataset.computed) c.rows[+t.closest('[data-row]').dataset.row][+t.dataset.field] = t.value;
    for (const linked of D.cards.filter(x=>x.connection && x!==c)) {
      const body = getEl(linked.id)?.querySelector('.wBody');
      if (body) body.innerHTML = linkedHTML(D.cards,linked,editing);
    }
    for(const widget of D.cards.filter(x=>x.kind==='databox')){
      const el=getEl(widget.id);if(!el)continue;
      const summary=el.querySelector('.coreSummary');if(summary)summary.innerHTML=summaryHTML(widget);
      for(const input of el.querySelectorAll('[data-computed]')){
        const row=widget.rows[Number(input.closest('[data-row]').dataset.row)];
        if(row)input.value=calculatedValue(widget,row,Number(input.dataset.field),viewDate(widget))??'';
      }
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
    if(e.target.id==='columnLock'){const area=$('#connectionLockArea',pop),note=$('#connectionLockedNote',pop);if(area)area.disabled=e.target.checked;if(note)note.hidden=!e.target.checked;return;}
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
  function canvasBase(){const el=$('.canvasSurface',paper);return el?rect(el):null;}
  function dragCandidate(d){
    const base=canvasBase(),scale=zoomPercent(D.zoom)/100;if(!base||!base.width||!d.base)return null;
    const cellX=base.width/COLS,cellY=STEP*scale;
    const dx=(d.x-d.sx)/cellX,dy=(d.y-d.sy+d.base.top-base.top)/cellY;
    const p=d.dir?resizeRect(d.c,d.start,d.dir,dx,dy):moveRect(d.c,d.start,dx,dy);
    const inside=d.y>=rect($('#bar')).bottom&&d.x>=base.left&&d.x<=base.right&&d.y>=base.top;
    const allowed=d.dir?d.y>=rect($('#bar')).bottom&&d.x>=base.left-20&&d.x<=base.right+20:inside;
    if(d.groupIds){
      const bounds={...d.groupStart,x:d.groupStart.x+Math.round(dx),y:d.groupStart.y+Math.round(dy)};
      const plan=allowed?planGroupMove(D.cards,d.groupIds,dx,dy):null;
      if(!plan)return {p:bounds,r:viewportRect(bounds,base,scale),valid:false};
      const others=D.cards.filter(c=>!d.groupIds.has(c.id));
      return {...plan,r:viewportRect(plan.p,base,scale),valid:true,
        guides:d.altKey?[]:alignmentSegments(others,{id:'__selected__'},plan,base,scale,undefined)};
    }
    if(!allowed)return {p,r:viewportRect(p,base,scale),valid:false};
    const pointer={x:(d.x-base.left)/cellX,y:(d.y-base.top)/cellY};
    const planFor=proposed=>d.dir?planResize(D.cards,d.c,proposed):planInsertion(D.cards,d.c,proposed,pointer);
    let plan=planFor(p);
    // Never invent a new insertion or push another template merely to snap.
    if(plan&&!d.altKey&&(d.dir||plan.mode==='free')){
      const snapped=snapPlacement(D.cards,d.c,p,d.dir,cellX,cellY);
      if(['x','y','w','h'].some(k=>snapped[k]!==p[k])){
        const candidate=planFor(snapped);
        if(sameNeighborPlan(D.cards,d.c,plan,candidate))plan=candidate;
      }
    }
    return plan?{...plan,r:viewportRect(plan.p,base,scale),valid:true,guides:d.altKey?[]:alignmentSegments(D.cards,d.c,plan,base,scale,d.dir)}:{p,r:viewportRect(p,base,scale),valid:false};
  }
  function paintAlignment(d,q){
    if(!q?.valid||!q.guides?.length){if(d.guideLayer)d.guideLayer.setAttribute('hidden','');return;}
    const ns='http://www.w3.org/2000/svg';
    if(!d.guideLayer){
      d.guideLayer=document.createElementNS(ns,'svg');
      d.guideLayer.setAttribute('class','canvasAlignment');
      d.guideLayer.setAttribute('aria-hidden','true');
      $('#floating').append(d.guideLayer);
    }
    const layer=d.guideLayer;
    layer.removeAttribute('hidden');
    layer.style.clipPath='inset('+Math.max(0,rect($('#bar')).bottom)+'px 0 0 0)';
    layer.replaceChildren(...q.guides.map(g=>{
      const line=document.createElementNS(ns,'line');
      for(const k of ['x1','y1','x2','y2'])line.setAttribute(k,String(g[k]));
      line.setAttribute('class','guide-'+g.kind);
      return line;
    }));
  }
  function paintCanvasTarget(d,q){
    if(d.groupIds){
      if(!d.groupTargets)d.groupTargets=new Map();
      const base=canvasBase(),scale=zoomPercent(D.zoom)/100;
      for(const id of d.groupIds){
        let el=d.groupTargets.get(id);
        if(!el){el=document.createElement('div');el.className='flowTarget';el.setAttribute('aria-hidden','true');$('#floating').prepend(el);d.groupTargets.set(id,el);}
        const p=q?.valid&&q.positions?.get(id);
        el.hidden=!p;
        if(p&&base){const r=viewportRect(p,base,scale);Object.assign(el.style,{transform:'translate3d('+r.left+'px,'+r.top+'px,0)',width:r.width+'px',height:r.height+'px'});}
      }
      return;
    }
    if(!q?.valid||d.dir){if(d.targetHighlight)d.targetHighlight.hidden=true;return;}
    if(!d.targetHighlight){const el=document.createElement('div');el.className='flowTarget';el.setAttribute('aria-hidden','true');$('#floating').prepend(el);d.targetHighlight=el;}
    const r=q.r,el=d.targetHighlight;el.hidden=false;el.style.transform='translate3d('+r.left+'px,'+r.top+'px,0)';el.style.width=r.width+'px';el.style.height=r.height+'px';
  }
  function paintGhost(d,r,invalid=false){
    if(!d.ghost){
      const el=document.createElement('div');
      el.className='flowGhost'+(d.dir?' resizing':'');
      el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="flowGhostHead">'+I(defs[d.c.kind]?.[2]||'note',16)+'<b>'+E(d.groupIds?d.groupIds.size+'개 템플릿':label(d.c))+'</b></div>';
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
  function previewNeighbors(d,q){
    const surface=$('.canvasSurface',paper);if(!surface)return;
    let max=bottom(D.cards);
    for(const c of D.cards){
      if(c===d.c||d.groupIds?.has(c.id))continue;
      const p=q?.valid&&q.positions?.get(c.id)||c.placement;
      const el=d.previewNodes?.get(c.id);if(!el||!p)continue;
      const key=[p.x,p.y,p.w,p.h].join(':');
      if(d.previewKeys.get(c.id)!==key){
        el.style.left=p.x/COLS*100+'%';el.style.top=p.y*STEP+'px';
        el.style.width='calc('+p.w/COLS*100+'% - '+GAP+'px)';el.style.height=(p.h*STEP-GAP)+'px';
        d.previewKeys.set(c.id,key);
      }
      max=Math.max(max,p.y+p.h);
    }
    if(q?.valid)max=Math.max(max,q.p.y+q.p.h);
    // Keep scroll height stable while previewing, especially during auto-scroll.
    d.previewBottom=Math.max(d.previewBottom||0,max);
    surface.style.height=Math.max(120,d.previewBottom*STEP+160)+'px';
  }
  function previewDrag(){
    const d=drag;if(!d||!d.live)return;
    d.point=dragCandidate(d);
    previewNeighbors(d,d.point);
    paintCanvasTarget(d,d.point);
    paintAlignment(d,d.point);
    paintGhost(d,d.dir&&d.point?d.point.r:pointerGhostRect(d.r,d.x,d.y,d.sx,d.sy),!d.point?.valid);
  }
  let dragPreviewFrame=0;
  function queueDragPreview(){if(dragPreviewFrame)return;dragPreviewFrame=requestAnimationFrame(()=>{dragPreviewFrame=0;previewDrag();});}
  function finishDrag(cancel = false) {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(dragPreviewFrame);dragPreviewFrame=0;
    $('#floating').innerHTML = '';
    for(const el of d.movingNodes||[d.el])el.classList.remove('moving');
    document.body.classList.remove('dragging','inserting');
    delete document.body.dataset.resizeDirection;
    if (!d.live) return;
    swallow = true;
    setTimeout(() => (swallow = false), 60);
    if (cancel) {
      render();
      return;
    }
    if(!d.point?.valid){render();toast('원래 위치를 유지했습니다.');return;}
    change(()=>{for(const c of D.cards){const p=d.point.positions?.get(c.id);if(p)c.placement={...p};}if(!d.point.positions)d.c.placement={...d.point.p};});
  }
  function cancelDrag() {
    finishDrag(true);
  }
  function beginDrag(d) {
    d.live = true;
    if(d.dir)document.body.dataset.resizeDirection=d.dir;
    else delete document.body.dataset.resizeDirection;
    document.body.classList.add('dragging');
    d.movingNodes=d.groupIds?$$('.canvasItem',paper).filter(el=>d.groupIds.has(el.dataset.object)):[d.el];
    for(const el of d.movingNodes)el.classList.add('moving');
    d.previewNodes=new Map($$('.canvasItem',paper).map(el=>[el.dataset.object,el]));
    d.previewKeys=new Map(D.cards.map(c=>[c.id,[c.placement.x,c.placement.y,c.placement.w,c.placement.h].join(':')]));
    document.body.classList.add('inserting');
    function tick() {
      if (drag !== d) return;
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
    if(!editing||atChapters||drag||marquee||e.button!==0)return;
    const surface=e.target.closest('.canvasSurface');
    if(!surface)return;
    const object=e.target.closest('.canvasItem');
    const a=e.target.closest('[data-grab],[data-canvas-resize]');
    const mode=selectionMode(e),id=object?.dataset.object;
    const interactive=e.target.closest('input,select,textarea,button,a,[contenteditable],[data-db-col]');
    const intent=templateSelectionIntent({onTemplate:!!object,handle:!!a,interactive:!!interactive,mode,pointerType:e.pointerType});
    if(intent==='marquee'){startMarquee(e,surface);return;}
    if(intent==='select'){
      e.preventDefault();closePop();selectTemplates([id],mode);focusCanvas();setActiveTemplate(selectedTemplates.has(id)?id:[...selectedTemplates].at(-1)??null);return;
    }
    if(intent==='clear'){if(mode==='replace')selectTemplates([]);return;}
    // 활성 템플릿의 핸들만 조작 가능하다. 단독 이동이 삭제 대상으로 바뀌지 않는다.
    if(id!==activeTemplateId)return;
    const resize=a.hasAttribute('data-canvas-resize');
    if(resize&&card(id)?.sizeLocked===true)return;
    if(resize||!selectedTemplates.has(id))selectTemplates([]);
    const groupIds=!resize&&selectedTemplates.has(id)&&selectedTemplates.size>1?new Set(selectedTemplates):null;
    const groupStart=groupIds?selectionBounds(D.cards,groupIds):null;

    e.preventDefault();
    closePop();
    commitLive();
    const el = a.closest('.object');
    drag = {
      el,
      c: card(el.dataset.object),
      r: groupStart?viewportRect(groupStart,canvasBase(),zoomPercent(D.zoom)/100):rect(el),
      groupIds,groupStart,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      pid: e.pointerId,
      dir: a.hasAttribute('data-canvas-resize')?a.dataset.dir:undefined,
      altKey:e.altKey,
      start:{...card(el.dataset.object).placement},base:canvasBase(),
    };
    if(drag.dir)document.body.dataset.resizeDirection=drag.dir;
    a.setPointerCapture(e.pointerId);
  });
  listen(document, 'pointermove', (e) => {
    if(marquee&&marquee.pid===e.pointerId){
      const m=marquee,b=rect(m.surface);m.x=e.clientX;m.y=e.clientY;
      if(!m.live&&Math.hypot(m.x-b.left-m.sx,m.y-b.top-m.sy)>=4)m.live=true;
      paintMarquee();return;
    }
    const d = drag;
    if (!d || (!d.armed && d.pid !== e.pointerId)) return;
    d.x = e.clientX;
    d.y = e.clientY;
    d.altKey=e.altKey;
    if (!d.live && Math.hypot(d.x - d.sx, d.y - d.sy) < 4) return;
    if (!d.live) beginDrag(d);
    queueDragPreview();
  });
  listen(document, 'pointerup', (e) => {
    if(marquee&&marquee.pid===e.pointerId){marquee.x=e.clientX;marquee.y=e.clientY;paintMarquee();finishMarquee();return;}
    const d = drag;
    if (!d || d.armed || d.pid !== e.pointerId) return;
    if (d.live) {
      d.x = e.clientX;
      d.y = e.clientY;
      d.altKey=e.altKey;
      previewDrag();
      finishDrag();
    } else finishDrag();
  });
  listen(document,'lostpointercapture',e=>{if(drag?.pid===e.pointerId)cancelDrag();if(marquee?.pid===e.pointerId)finishMarquee(true);});
  listen(document,'keydown',e=>{if(drag&&e.key==='Alt'){e.preventDefault();drag.altKey=true;queueDragPreview();}});
  listen(document,'keyup',e=>{if(drag&&e.key==='Alt'){e.preventDefault();drag.altKey=false;queueDragPreview();}});
  listen(window, 'blur', ()=>{cancelDrag();finishMarquee(true);});
  listen(document, 'pointercancel', e=>{if(drag?.pid===e.pointerId)cancelDrag();if(marquee?.pid===e.pointerId)finishMarquee(true);});
  function keyMove(el,key){
    const c=card(el.closest('.object').dataset.object),dx=(key==='ArrowRight'?1:key==='ArrowLeft'?-1:0),dy=(key==='ArrowDown'?1:key==='ArrowUp'?-1:0),dir=el.dataset.dir;
    if(dir&&c.sizeLocked===true)return;
    const p=dir?resizeRect(c,c.placement,dir,dx,dy):moveRect(c,c.placement,dx,dy);
    const plan=dir?planResize(D.cards,c,p):canPlace(D.cards,c,p)?{positions:new Map([[c.id,p]])}:null;
    if(plan){change(()=>{for(const other of D.cards){const r=plan.positions.get(other.id);if(r)other.placement={...r};}});const node=getEl(c.id)?.parentElement; if(node)(dir?$$('[data-canvas-resize]',node).find(h=>h.dataset.dir===dir):$('[data-grab]',node))?.focus({preventScroll:true});}
  }
  function prefs(a) {
    const opt = (k, label, v, exp) =>
      `<button class="option" data-act="${k}" role="switch" aria-checked="${v}"><span><b>${label}</b><small>${exp}</small></span><i></i></button>`;
    showPop(
      a,
      '보기 설정',
      opt('bounds', '템플릿 경계', showGuides, '템플릿을 클릭했을 때 경계를 강조합니다.'),
    );
  }
  function guide(a) {
    showPop(
      a,
      '문서 편집',
      `<p>일반 보기에서 직접 입력하고 수정합니다. Markdown 텍스트는 더블클릭하여 개별 원문을 편집하고 Esc로 일반 표시로 돌아갑니다.</p><p>PC에서는 마우스를 올리면 우측 상단 연필만 나타납니다. 클릭하거나 터치하면 테두리 이동·모서리 크기 조절도 활성화됩니다. 바깥을 클릭하면 선택이 해제됩니다.</p><p>변경은 자동 저장되며 Ctrl+Z로 실행 취소합니다. Markdown 보기에서는 같은 위치·크기로 텍스트 원문을 편집하며 표·캘린더·이미지도 그대로 조작합니다.</p>`,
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
 <div class="boxTools">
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
        if (templateTextFormat(c)==='markdown' && target.test(c.text) && !c.boxName) c.text = c.text.replace(target, (_, prefix) => prefix + name);
        else c.boxName = name;
      }
      if (d.bg !== (c.background || '')) {
        c.kind = 'textbox';
        c.background = d.bg;
        if (d.bg && !c.h) c.h = 154;
      }
      Object.assign(c,readProperties(pop));
      if (fit) fitTemplate(c);
    }, false);
    return true;
  }
  const chapterDialog = $('#chapterDialog');
  listen($('#exportDialogClose'), 'click', () => closeExport(true));
  const makeForm = initChapterDialog(chapterDialog, listen, (name, form, title) => {
    if(createFolderId!==null&&!folders.some(f=>f.id===createFolderId))return;
    if(serverMode){serverCreate('moment',createFolderId,name);return;}
    exSnapshot();
    const id=newId();chapters.push({ name, explorerId:id, folderId:createFolderId, doc: migrateCanvas(toFlow(formDoc(name, form, title))) });
    placeExplorerItem(chapters,folders,id,createFolderId,createFolderId===null);if(createFolderId===null)revealType('moment');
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
    if(act==='deleteSelection'){selectionDelete(a);return;}
    if(act==='deleteSelectionYes'){deleteSelectedTemplates();return;}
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
      if(!editing&&!quick&&['standardToggle','standardHabit'].includes(act)){toast('읽기 전용입니다. 일반 보기로 전환하세요.');return;}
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
      toast('읽기 전용입니다. 일반 보기로 전환하세요.');
      return;
    }
    switch (act) {
      case 'dateMemoMenu': {
        if(c?.kind==='calendar')dateActionMenu(pAnchor,c);
        break;
      }
      case 'dateMemoTransfer':
      case 'dateMemoDelete': {
        if(c?.kind==='calendar')dateActionForm(pAnchor,c,act==='dateMemoDelete'?'delete':'move',pop.dataset.sourceDate);
        break;
      }
      case 'dateMemoApply':
      case 'dateMemoDeleteApply': {
        if(c?.kind!=='calendar')break;
        if(!editing&&!quick){toast('읽기 전용입니다. 일반 보기로 전환하세요.');break;}
        const mode=act==='dateMemoDeleteApply'?'delete':$('#dateMemoCopy',pop)?.checked?'copy':'move',
          source=pop.dataset.sourceDate,target=$('#dateMemoTarget',pop)?.value,
          ids=$$('[data-date-record]:checked',pop).map(input=>input.dataset.dateRecord);
        let cards;
        try{cards=planDateRecords(D.cards,{calendarId:c.id,source,target,ids,mode,merge:$('#dateMemoMerge',pop)?.checked===true});}
        catch(error){const output=$('#dateMemoError',pop);output.hidden=false;output.textContent=error.message;placePop();break;}
        closePop();
        change(()=>{
          D.cards=cards;
          if(mode!=='delete'){
            const cal=card(c.id),[y,m,d]=target.split('-').map(Number);
            cal.ym=[y,m-1];selectedDates.set(selectionKey(cal),[y,m-1,d]);
          }
        });
        const trigger=$('[data-act=dateMemoMenu]',getEl(c.id));trigger?.focus({preventScroll:true});
        toast(mode==='delete'?'메모를 삭제했습니다.':mode==='copy'?'메모를 복사했습니다.':'메모를 이동했습니다.');
        break;
      }
      case 'exCreateMenu':
        showPop(a,'새로 만들기',explorerCreateMenuHTML());break;
      case 'exQuickCreate':
        exQuickCreate(a.dataset.kind);break;
      case 'exFilterMenu':
        showPop(a,'보기 옵션',explorerFilterHTML(visibleTypes));break;
      case 'exFilter': {
        const kind=a.dataset.kind;
        if(!['chapter','folder','moment'].includes(kind))break;
        visibleTypes=visibleTypes.includes(kind)?visibleTypes.filter(t=>t!==kind):[...visibleTypes,kind];
        persist();sidebar();
        const trigger=$('[data-act=exFilterMenu]');
        showPop(trigger,'보기 옵션',explorerFilterHTML(visibleTypes));
        $(`[data-act=exFilter][data-kind="${kind}"]`,pop)?.focus({preventScroll:true});break;
      }
      case 'exFavToggle': favoritesExpanded=!favoritesExpanded;sidebar();break;
      case 'exToggle': expandedFolders.has(a.dataset.id)?expandedFolders.delete(a.dataset.id):expandedFolders.add(a.dataset.id);sidebar();break;
      case 'exFolder': exBrowse(a.dataset.id);break;
      case 'exView': {
        const next=Number(a.dataset.view);
        if(![0,1,2].includes(next))break;
        homeView=next;persist();render();
        $('#chapterHome [data-act="exView"][data-view="'+next+'"]')?.focus({preventScroll:true});break;
      }
      case 'exNewFolder': exNewFolder();break;
      case 'exMenu': {
        const trigger=a.matches('.explorerTreeMenu')?a:null;
        if(trigger && explorerMenuTrigger===trigger && !exMenu.hidden){closeExplorerMenu(true);break;}
        const r=a.getBoundingClientRect();
        contextExplorer(a.closest('[data-ex-id]')?.dataset.exId,r.left,r.bottom,folder,trigger,e.detail===0);
        break;
      }
      case 'johnny':
        showPop(a, 'Johnny', johnnyPopupHTML(), 'johnnyPop');
        break;
      case 'account':
        showPop(
          a,
          'Tempo',
          (accountEmail ? navItem('serverChapters','book','서버 작업공간') : navItem('profile', 'book', '프로필') + navItem('settings', 'sliders', '설정')) +
            navItem('prefs', 'sliders', '보기 설정') +
            navItem('none', 'star', '테마', 'disabled') +
            (accountEmail ? navItem('logout', 'next', '로그아웃') : navItem('login', 'next', '로그인')) + navItem('guide', 'help', '사용 방법'),
        );
        break;
      case 'chapterMenu':
        if (!atChapters) showPop(a, D.chapterName,
          navItem('chapterSettings', 'gear', '모먼트 설정') +
          navItem('chapterExport', 'download', '내보내기', 'aria-haspopup="dialog" aria-controls="exportDialog" aria-expanded="false"') +
          navItem('none', 'share', '공유', 'disabled title="공유 기능은 아직 사용할 수 없습니다"'));
        break;
      case 'chapterExport':
        if (!inside || atChapters) break;
        if (exportDialog.open && exportAnchor === a) {
          closeExport(true);
          break;
        }
        closeExport();
        exportAnchor = a;
        a.setAttribute('aria-expanded', 'true');
        exportDialog.show();
        placeExport();
        $('#exportDialogClose').focus({ preventScroll: true });
        break;
      case 'create':
        showPop(a, '새로 만들기', navItem('make', 'book', 'Moment'));
        break;
      case 'make':
        commitLive();
        closePop();
        document.body.classList.remove('railOpen');
        createFolderId=atChapters?folder:chapters[current]?.folderId;
        if(createFolderId!==null&&!folders.some(f=>f.id===createFolderId))break;
        if(serverMode)serverCreate('moment',createFolderId,null);else makeForm();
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
        change(() => fitTemplate(c));
        break;
      case 'finishRaw':
        commitLive();
        closePop();
        overrides.delete(id);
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
        next.textFormat=templateTextFormat(c);
        change(() => {
          c.text = l.slice(0, k).join('\n');
          c.h = 0;
          next.at = 0;
          next.side = 'center';
          insertTemplate(D.cards,next,c.id);
        });
        break;
      }

      case 'logout':
        if(!onLogout || loggingOut)break;
        loggingOut=true;commitLive();closePop();
        Promise.resolve().then(async function(){if(serverMode&&!await flushServer())throw new Error('미저장 변경사항을 먼저 저장해 주세요.');return onLogout();}).then(()=>location.replace('?workspace=login')).catch(error=>toast(error instanceof Error?error.message:'로그아웃에 실패했습니다.')).finally(()=>{loggingOut=false;});
        break;
      case 'serverChapters':
        commitLive();
        if(serverMode){void flushServer().then(function(ok){if(ok)location.assign('?workspace=chapters');});break;}
        location.assign('?workspace=chapters');break;
      case 'profile':
      case 'login':
      case 'settings':
        commitLive();
        location.assign('?workspace=' + act);
        break;
      case 'home':
        commitLive();
        goChapter(pinned ?? 0);
        break;
      case 'chapters':
        commitLive();
        document.body.classList.remove('railOpen');
        folder = null;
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
        if(serverMode){toast('서버 항목은 개별 메뉴에서 삭제해 주세요.');break;}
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
        showPop(a, '모먼트 삭제 확인', `<p>${indices.length}개 모먼트의 본문과 템플릿도 함께 삭제됩니다.</p><div class="chapterDeleteNames">${indices.map(i => '<p>' + E(chapters[i].name) + '</p>').join('')}</div><div class="popRow"><button class="flat" data-act="close">취소</button><button class="btn danger" data-act="chapterDeleteConfirm">삭제</button></div>`);
        pendingChapterDelete = indices;
        break;
      }
      case 'chapterDeleteConfirm': {
        if(serverMode)break;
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
        toast(lastSaved ? '모먼트를 삭제했습니다.' : '삭제는 현재 창에만 반영되었습니다.');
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
        if (!chapters.length) { toast('먼저 모먼트를 생성하세요.'); break; }
        if (atChapters) goChapter(current);
        const target = D.cards.find((c) => c.kind === k);
        if (target) navigate(getEl(target.id));
        else toast('이 Moment에 해당 템플릿이 없습니다.');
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
      case 'rawDone':
        if(c&&overrides.has(c.id)){commitLive();overrides.delete(c.id);render();}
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
        renderPaper();
        prefs(pAnchor);
        break;
      }
      case 'jump':
      case 'visit': {
        document.body.classList.remove('railOpen');
        if (!chapters.length) break;
        if (atChapters) goChapter(current);
        navigate(act === 'jump' ? $('[data-pid="' + a.dataset.to + '"]', paper) : getEl(a.dataset.ref));
        break;
      }
      case 'chapterSettings':
        showPop(pAnchor, '모먼트 설정', settingsHTML(D.chapterName, zoomPercent(D.zoom), sideMargin(D.sideMargin)), 'propertyPop');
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
          toast('모먼트 이름을 입력하세요.');
          break;
        }
        const zoom = zoomPercent(parseInt($('#chapterZoom').value, 10));
        const margin=sideMargin($('#chapterMargin').value);
        closePop();
        if(serverMode&&name!==D.chapterName){
          const id=chapters[current].explorerId;
          void serverTree(function(){return requestWorkspace('/api/explorer/'+encodeURIComponent(id),'PATCH',{name});},function(){change(function(){D.sideMargin=margin;D.zoom=zoom;});});
          break;
        }
        change(() => {
          D.sideMargin=margin;
          if (D.title === D.chapterName) D.title = name;
          D.chapterName = name;
          D.zoom = zoom;
        });
        break;
      }
      case 'add':
        if(!editing)break;
        showPop(a,'템플릿 추가',palette(false));
        break;
      case 'new': {
        closePop();
        document.body.classList.remove('railOpen');
        insert(a.dataset.kind);break;
      }
      case 'day': {
        selectedDates.set(selectionKey(c), [...c.ym, Number(a.dataset.day)]);
        if (c.dateSelector) {
          commitLive();closePop();render();break;
        }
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
          `<p>${E(c.events[k] || '등록된 일정이 없습니다.')}</p><div class="popRow"><button class="btn" data-act="dayGo" data-id="${c.id}" data-day="${a.dataset.day}">${I('edit', 15)}일정 수정</button>${dateMenuButton()}</div>`,
        );
        pop.dataset.id=c.id;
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
        if(c.calendarId&&!viewDate(c)){toast('연결된 캘린더가 없습니다.');break;}
        change(() => {
          i = c.dateView?.mode==='day'?addDateRow(c,viewDate(c)):addOrFindRow(c);
          if(c.dataUid)ensureIdentity(c);
        });
        const field = $('.tableRow[data-row="' + i + '"] .dbValue:not([data-computed])', getEl(c.id));
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'delRow':
        if(!c.connection)change(() => { c.rows.splice(rid,1); c.rowIds?.splice(rid,1); c.rowDates?.splice(rid,1); });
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
        editCard(a, c);
        break;
      case 'styleTab': {
        for(const tab of $$('[data-act=styleTab]',pop))tab.setAttribute('aria-pressed',String(tab===a));
        for(const panel of $$('[data-style-panel]',pop))panel.hidden=panel.dataset.stylePanel!==a.dataset.tab;
        placePop();break;
      }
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
        const appearance=readProperties(pop);
        closePop();
        change(() => {
          Object.assign(c,appearance);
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
        if($('#sizeLock',pop)?.checked)return;
        closePop();
        change(() => fitTemplate(c));
        break;
      }
      case 'del': {
        showPop(
          anchor,
          '템플릿을 삭제할까요?',
          `<p>이 모먼트에서 ‘${E(label(c))}’과 안에 있는 내용을 삭제합니다. 실행 취소로 복원할 수 있습니다.</p><div class="popRow"><button class="flat" data-act="close">취소</button><button class="btn danger" data-act="delYes">삭제</button></div>`,
        );
        pop.dataset.id = c.id;
        break;
      }
      case 'delYes':
        closePop();
        change(() => {
          removeBlock(D.cards,c.id);
        });
        break;
    }
  }
  listen(pop, 'scroll', () => placeExport(), { passive: true });
  listen($('.railBody'), 'scroll', () => {
    if(!pop.hidden && anchor?.matches('#johnny')){
      const r=anchor.getBoundingClientRect(), body=$('.railBody').getBoundingClientRect();
      if(r.bottom<=body.top || r.top>=body.bottom)closePop();
      else placePop();
    }
  }, { passive: true });
  listen(pop,'click',e=>updateBorderEditor(pop,e));
  listen(pop,'change',e=>{
    const key=e.target.id;
    if(['styleBorder','styleBackground','styleFont'].includes(key)){
      $('#styleFields'+key.slice(5),pop).disabled=!e.target.checked;
    }
    if(key==='sizeLock')$('[data-act=autoHeight]',pop).disabled=e.target.checked;
  });
  // 클릭/탭만 조작 영역을 활성화한다. CSS의 PC 호버는 연필만 표시한다.
  listen(document,'pointerdown',e=>{
    keyboardNavigation=false;
    if(!editing||atChapters||e.button!==0)return;
    const item=e.target.closest('.canvasItem');
    const inTemplate=!!item&&paper.contains(item);
    const inTemplatePopup=e.target.closest('#pop')&&anchor?.closest('.canvasItem');
    if(!inTemplate&&!inTemplatePopup)setActiveTemplate(null);
    if(inTemplate&&selectionMode(e)==='replace'&&!e.target.closest('[data-grab],[data-canvas-resize]'))selectTemplates([]);
    if(!inTemplate&&!e.target.closest('#pop,#viewActions,.canvasSurface'))selectTemplates([]);
  },true);
  listen(document,'click',e=>{
    if(!editing||atChapters||swallow||drag||marquee)return;
    const item=e.target.closest('.canvasItem');
    if(item&&paper.contains(item))setActiveTemplate(item.dataset.object);
  },true);
  // 키보드 사용자는 Tab으로 도구에 접근해도 해당 템플릿이 활성화된다.
  listen(document,'keydown',e=>{if(e.key==='Tab')keyboardNavigation=true;},true);
  listen(document,'focusin',e=>{
    if(!keyboardNavigation||!editing||atChapters)return;
    const item=e.target.closest('.canvasItem');
    if(item&&paper.contains(item))setActiveTemplate(item.dataset.object);
    else if(!e.target.closest('#pop'))setActiveTemplate(null);
  });
  listen(
    document,
    'pointerdown',
    (e) => {
      if (exportDialog.open && !exportDialog.contains(e.target) && !exportAnchor?.contains(e.target)) closeExport();
      if (!pop.hidden && !pop.contains(e.target) && !exportDialog.contains(e.target) && !anchor?.contains(e.target)) closePop();
      if (innerWidth <= 920 && !e.target.closest('#rail,[data-act=rail],#pop,#exportDialog,#explorerMenu'))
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
    if (chapterDialog.open || e.isComposing || e.keyCode === 229) return;
    if (exportDialog.open) {
      if (e.key === 'Escape') { e.preventDefault(); closeExport(true); }
      return;
    }
    const el = e.target,
      ctrl = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') {
      if(!exMenu.hidden){e.preventDefault();closeExplorerMenu(true);return;}
      if(marquee){finishMarquee(true);e.preventDefault();return;}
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
      if (overrides.size) {commitLive();overrides.clear();render();e.preventDefault();return;}
      if(editing&&(selectedTemplates.size||activeTemplateId)){selectTemplates([]);setActiveTemplate(null);e.preventDefault();return;}
      return;
    }
    if (drag) {
      if (drag.armed && e.key === 'Enter') {
        e.preventDefault();
        finishDrag();
      }
      return;
    }
    if ((editing || serverMode) && ctrl && (e.key === 'Enter' || e.key.toLowerCase() === 's') && pop.hidden) {
      e.preventDefault();
      commitLive();persist();
      return;
    }
    const typing=el.closest('input,textarea,select,[contenteditable="true"],[contenteditable="plaintext-only"]');
    if(editing&&!atChapters&&pop.hidden&&!typing){
      if(ctrl&&e.key.toLowerCase()==='a'){e.preventDefault();selectTemplates(D.cards.map(c=>c.id));focusCanvas();setActiveTemplate(D.cards.at(-1)?.id??null);return;}
      if(e.key==='Delete'&&selectedTemplates.size){e.preventDefault();deleteSelectedTemplates();return;}
    }
    if (editing && el.matches('.rawInput') && ctrl && ['z','y'].includes(e.key.toLowerCase())) {
      e.preventDefault();step(e.key.toLowerCase()==='z'&&!e.shiftKey);return;
    }
    if (el.matches('input,textarea')) {
      if (e.key === 'Enter' && el.matches('input')) {
        const b = el.closest('#pop')?.querySelector('.btn.primary');
        if (b && el.id) b.click();
        else el.blur();
      }
      return;
    }
    if (atChapters || el.closest('#mainnav')) {
      const row=el.closest('[data-ex-id]');
      if(!typing&&row&&['F2','Delete'].includes(e.key)){e.preventDefault();selectedExplorer=row.dataset.exId;contextFolder=folder;exAction(e.key==='F2'?'rename':'delete');return;}
      if(!typing&&ctrl&&['c','x','v'].includes(e.key.toLowerCase())){const k=e.key.toLowerCase();if(row||k==='v'){e.preventDefault();selectedExplorer=row?.dataset.exId??null;contextFolder=folder;exAction(k==='c'?'copy':k==='x'?'cut':'paste');return;}}
      if(!typing && ctrl && e.key.toLowerCase()==='z'){e.preventDefault();exAction('undo');}
      return;
    }
    if (editing && ctrl && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      step(e.key.toLowerCase() === 'z' && !e.shiftKey);
      return;
    }
    const row = el.closest('.rowText');
    if (row && editing) {
      textKeys(e, row);
      return;
    }
    if(editing&&selectedTemplates.size>1&&el.matches('[data-grab],.canvasSurface')&&e.key.startsWith('Arrow')){
      const dx=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),dy=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0);
      e.preventDefault();const plan=planGroupMove(D.cards,selectedTemplates,dx,dy);
      if(plan){change(()=>{for(const c of D.cards){const r=plan.positions.get(c.id);if(r)c.placement={...r};}});focusCanvas();}
      return;
    }
    if (el.matches('[data-grab],[data-canvas-resize]') && e.key.startsWith('Arrow')) {
      e.preventDefault();
      keyMove(el, e.key);
      return;
    }


  });

  listen(window, 'resize', () => { if (!pop.hidden) placePop(); });
  listen(paper,'load',()=>{if(!atChapters)layout();},true);
  if(document.fonts?.addEventListener)listen(document.fonts,'loadingdone',()=>{if(!atChapters)layout();});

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
      if (drag?.live) queueDragPreview();
      if(marquee?.live)paintMarquee();
    },
    { passive: true },
  );

  textTools=mountTextTools({
    paper,signal:lifecycle.signal,enabled:()=>editing&&!atChapters&&!drag&&!marquee&&!columnDrag&&pop.hidden&&exMenu.hidden&&!chapterDialog.open&&!exportDialog.open,
    message:toast,
    apply(target,action,value){
      const {el,start,end,text,rich}=target;
      if(!el.isConnected||!editing)return false;
      const c=card(el.closest('article')?.dataset.id);
      if(!c)return false;
      const command=target.query!==undefined;
      // Emoji selected from the toolbar is appended to the selected text;
      // a typed command is replaced by the Unicode character.
      const a=action==='emoji'&&!command?end:start;
      if(!rich){
        if(action!=='emoji')return false;
        commitLive();
        el.focus({preventScroll:true});
        el.setRangeText(value,a,end,'end');
        el.dispatchEvent(new Event('input',{bubbles:true}));
        commitLive();
        return true;
      }
      const row=el.matches('.rowText');
      const line=row?+el.dataset.line:0;
      const lines=c.text.split('\n');
      const offset=row?lines.slice(0,line).reduce((sum,l)=>sum+l.length+1,0):0;
      const absoluteStart=offset+a,absoluteEnd=offset+end;
      if(row&&templateTextFormat(c)==='markdown')return false; // Markdown normally edits its raw source.
      if(action==='emoji'){
        const next=c.text.slice(0,absoluteStart)+value+c.text.slice(absoluteEnd);
        change(()=>setBody(c,next),false);
        if(row){redraw(c,line,a+value.length);}
        else{el.value=next;el.focus({preventScroll:true});el.setSelectionRange(absoluteStart+value.length,absoluteStart+value.length);layout();}
        return true;
      }
      if(templateTextFormat(c)==='text'&&templateTextFormat({...c,textFormat:undefined})==='markdown'){
        toast('기존 Markdown 기호가 포함된 일반 텍스트입니다. 원문을 보호하기 위해 서식 변환을 적용하지 않았습니다.');
        return true;
      }
      const result=formatSelection(c.text,absoluteStart,absoluteEnd,action,value);
      if(!result)return false;
      overrides.add(c.id);
      change(()=>{c.textFormat='markdown';setBody(c,result.text);},false);
      if(row)render();else{el.value=result.text;layout();}
      const raw=$('.rawInput',getEl(c.id));raw?.focus({preventScroll:true});raw?.setSelectionRange(result.end,result.end);
      return true;
    },
  });
  render();

  const standardClock=setInterval(()=>{if(atChapters)return;for(const c of D.cards.filter(x=>x.kind==='timer'&&x.standard)){const el=getEl(c.id)?.querySelector('[data-timer-display]');if(el)el.textContent=timerText(c.standard);}},250);
  listen(window, 'beforeunload', (event) => {
    commitLive();
    if (!lastSaved) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return () => {
    commitLive();
    closeExport();
    lifecycle.abort();
    clearInterval(standardClock);
    $('#floating').innerHTML='';
    drag = null;marquee=null;selectedTemplates.clear();
    observer.disconnect();
    cancelAnimationFrame(resizeFrame);
    cancelAnimationFrame(dragPreviewFrame);
    clearTimeout(liveTimer);
    clearTimeout(toastTimer);
    $('#upload').onchange = null;
    document.body.classList.remove('reading', 'editing', 'railOpen', 'railOff', 'dragging', 'inserting');
    delete document.body.dataset.resizeDirection;
  };
}

