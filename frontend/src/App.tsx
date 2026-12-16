import KoreanLunarCalendar from 'korean-lunar-calendar';
import { WorkspaceShell, TemplatePanel, type WorkspacePage } from './Workspace';
import { ChapterWorkspace } from './ChapterWorkspace';
import { AuthScreen } from './AuthScreen';
import './platform.css';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

type Priority = '상' | '중' | '하';
type Tab = '전체' | 'Today' | 'Task' | 'Upcoming';
type Page = WorkspacePage;
type Kind = 'task' | 'today' | 'upcoming';
type CalendarType = '양력' | '음력';
type RecordBase = { calendarType?: CalendarType; lunarDate?: string; leapMonth?: boolean; id: string; priority: Priority; content: string; note: string; taskId?: string; date?: string };
export type Task = RecordBase & { completed: boolean; dueDate: string; parentId?: string };
export type Today = RecordBase & { completed: boolean };
export type Upcoming = RecordBase & { dueDate: string };
type Entry = Task | Today | Upcoming;
type Draft = Omit<Task, 'id'>;
type Memo = { id: string; date: string; content: string };
type Store = { task: Task[]; today: Today[]; upcoming: Upcoming[]; memos: Memo[]; defaultTab: Tab; defaultPage?: '전체보기' | '업무관리'; profile?: { name: string; email: string } };
type Column = 'calendarType' | 'completed' | 'priority' | 'dueDate' | 'content' | 'note';

const TABS: Tab[] = ['전체', 'Today', 'Task', 'Upcoming'];
const TITLES: Record<Kind, string> = { task: 'Task', today: 'Today', upcoming: 'Upcoming' };
const LABELS: Record<Column, string> = { calendarType: '구분', completed: '완료', priority: '중요도', dueDate: '기한', content: '내용', note: '비고' };
const COLUMNS: Record<Kind, Column[]> = {
  task: ['completed', 'priority', 'dueDate', 'content', 'note'],
  today: ['completed', 'priority', 'content', 'note'],
  upcoming: ['priority', 'dueDate', 'calendarType', 'content', 'note'],
};
const STORAGE = 'tempo:records:v2';
const LEGACY_TASKS = 'osis-tempo:tasks:v1';
const LEGACY_NOTES = 'osis-tempo:notes:v1';
const EMPTY_DRAFT: Draft = { completed: false, priority: '중', dueDate: '', content: '', note: '' };
const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function formatParts(year: number, month: number, day: number) {
  return [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}
function lunarFor(solar: string) {
  const [y, m, d] = solar.split('-').map(Number);
  const converter = new KoreanLunarCalendar();
  if (!converter.setSolarDate(y, m, d)) return null;
  const value = converter.getLunarCalendar();
  return { lunarDate: formatParts(value.year, value.month, value.day), leapMonth: !!value.intercalation };
}
function solarFor(lunar: string, leapMonth: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lunar)) return null;
  const [y, m, d] = lunar.split('-').map(Number);
  const converter = new KoreanLunarCalendar();
  if (!converter.setLunarDate(y, m, d, leapMonth)) return null;
  const value = converter.getSolarCalendar();
  const checked = converter.getLunarCalendar();
  if (checked.year !== y || checked.month !== m || checked.day !== d || !!checked.intercalation !== leapMonth) return null;
  return formatParts(value.year, value.month, value.day);
}
function readJson(key: string): unknown {
  try { const value = localStorage.getItem(key); return value === null ? null : JSON.parse(value); }
  catch { return null; }
}
function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function priority(value: unknown): Priority { return value === '상' || value === '하' ? value : '중'; }
function string(value: unknown): string { return typeof value === 'string' ? value : ''; }
function base(value: unknown): RecordBase {
  const row = object(value);
  return { id: string(row.id) || newId(), priority: priority(row.priority), content: string(row.content), note: string(row.note), taskId: string(row.taskId) || undefined, date: string(row.date) || undefined };
}
function array(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
function loadStore(): Store {
  const saved = readJson(STORAGE);
  if (saved !== null && typeof saved === 'object' && !Array.isArray(saved)) {
    const s = object(saved);
    const upcoming: Upcoming[] = array(s.upcoming).map(row => ({ ...base(row), dueDate: string(object(row).dueDate), calendarType: object(row).calendarType === '음력' ? '음력' : '양력', lunarDate: string(object(row).lunarDate) || undefined, leapMonth: object(row).leapMonth === true }));
    // 기존 메모를 일정으로 이전하고 다음 저장부터 중복 생성을 방지한다.
    for (const value of array(s.memos)) {
      const m = object(value), date = string(m.date), content = string(m.content);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !content.trim()) continue;
      const id = string(m.id) || newId();
      if (!upcoming.some(row => row.id === id)) upcoming.push({ id, dueDate: date, content, note: '', priority: '중', calendarType: '양력' });
    }
    return {
      task: array(s.task).map(row => ({ ...base(row), completed: object(row).completed === true, dueDate: string(object(row).dueDate), parentId: string(object(row).parentId) || undefined })),
      today: array(s.today).map(row => ({ ...base(row), date: string(object(row).date) || dateKey(new Date()), completed: object(row).completed === true })),
      upcoming,
      memos: [],
      defaultPage: s.defaultPage === '기록일지' || s.defaultPage === '업무관리' ? '업무관리' : '전체보기',
      profile: { name: string(object(s.profile).name), email: string(object(s.profile).email) },
      defaultTab: TABS.includes(s.defaultTab as Tab) ? s.defaultTab as Tab : '전체',
    };
  }
  // 기존 데모의 작업 및 메모는 새 구조로 옮기되 원래 저장 키는 유지한다.
  const legacy = array(readJson(LEGACY_TASKS)).map(object).filter(row => typeof row.title === 'string');
  const task = legacy.map(row => ({ id: string(row.id) || newId(), priority: priority(row.priority), content: string(row.title), note: '', completed: row.done === true, dueDate: '' }));
  const today = legacy.flatMap((row, index) => row.today === true ? [{ id: newId(), priority: task[index].priority, content: task[index].content, note: '', date: dateKey(new Date()), completed: task[index].completed }] : []);
  const oldNote = readJson(LEGACY_NOTES);
  const memos = typeof oldNote === 'string' && oldNote.trim() && oldNote !== '오늘의 계획, 학습 기록, 아이디어를 자유롭게 작성하세요.'
    ? [{ id: newId(), date: dateKey(new Date()), content: oldNote }] : [];
  return { task, today, upcoming: memos.map(m => ({ id: m.id, dueDate: m.date, content: m.content, note: '', priority: '중', calendarType: '양력' })), memos: [], defaultTab: '전체', defaultPage: '전체보기' };
}
function sortValue(row: Entry, column: Column): string | number {
  switch (column) {
    case 'completed': return 'completed' in row && row.completed ? 1 : 0;
    case 'dueDate': return 'dueDate' in row ? row.dueDate || '9999-99-99' : '';
    case 'priority': return { '상': 0, '중': 1, '하': 2 }[row.priority];
    case 'calendarType': return row.calendarType || '양력';
    default: return row[column];
  }
}
function compare(a: Entry, b: Entry, column: Column) {
  const x = sortValue(a, column), y = sortValue(b, column);
  return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ko');
}

function taskPath(tasks: Task[], id: string): string {
  const names: string[] = [], visited = new Set<string>();
  let current = tasks.find(t => t.id === id);
  while (current && !visited.has(current.id)) {
    visited.add(current.id); names.unshift(current.content || '제목 없음');
    current = tasks.find(t => t.id === current?.parentId);
  }
  return names.join(' / ');
}
function isInTask(tasks: Task[], id: string | undefined, root: string): boolean {
  const visited = new Set<string>();
  let current = id;
  while (current && !visited.has(current)) {
    if (current === root) return true;
    visited.add(current); current = tasks.find(t => t.id === current)?.parentId;
  }
  return false;
}
function taskStats(tasks: Task[], today: Today[], id: string) {
  const descendants = tasks.filter(t => t.id !== id && isInTask(tasks,t.id,id));
  const leaves = descendants.filter(t => !tasks.some(child => child.parentId === t.id));
  const own = tasks.find(t => t.id === id);
  const tracked = leaves.length ? leaves : own ? [own] : [];
  const linked = today.filter(t => isInTask(tasks,t.taskId,id));
  const done = tracked.filter(t => t.completed).length;
  return { total: tracked.length, done, percent: tracked.length ? Math.round(done/tracked.length*100) : 0, todayTotal: linked.length, todayDone: linked.filter(t => t.completed).length };
}
function RecordGrid({ kind, rows, tasks, activeTask, onAdd, onPatch, onDelete, onOpenTask, taskMode = 'popup', instance = '' }: {
  kind: Kind; rows: Entry[]; tasks: Task[]; activeTask: string | null; onAdd: (draft: Draft) => void;
  onPatch: (id: string, patch: Partial<Draft>) => void; onDelete: (id: string) => void; onOpenTask: (id: string) => void; taskMode?: 'popup' | 'tree' | 'children'; instance?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  function toggle(id:string) { setExpanded(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]); }
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sort, setSort] = useState<{ column: Column; ascending: boolean } | null>(kind === 'upcoming' ? { column: 'dueDate', ascending: true } : null);
  const columns = COLUMNS[kind];
  const sorted = sort ? [...rows].sort((a, b) => compare(a, b, sort.column) * (sort.ascending ? 1 : -1)) : rows;
  const visible: {row:Entry;depth:number}[] = [];
  if (kind === 'task') {
    const list = sorted as Task[];
    const ids = new Set(list.map(t=>t.id));
    const seen = new Set<string>();
    function walk(parent: string | undefined, depth: number) {
      const siblings = list.filter(t => parent ? t.parentId === parent : !t.parentId || !ids.has(t.parentId));
      for (const row of siblings) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);visible.push({row,depth});
        if(expanded.includes(row.id))walk(row.id,depth+1);
      }
    }
    walk(undefined,0);
  } else sorted.forEach(row=>visible.push({row,depth:0}));
  const columnCount = columns.length + (editing ? 1 : 0);
  const count = rows.filter(row => 'completed' in row && row.completed).length;
  const formId = 'add-' + kind + '-' + instance;
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (draft && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [draft !== null]);
  function startAdd() { setDraft({ ...EMPTY_DRAFT, taskId: kind === 'task' ? undefined : activeTask || undefined, parentId: kind === 'task' ? activeTask || undefined : undefined }); setSelected(null); }
  function saveDraft(event: FormEvent) {
    event.preventDefault();
    if (!draft || !draft.content.trim() || (kind !== 'today' && !draft.dueDate)) return;
    onAdd({ ...draft, content: draft.content.trim() });
    setDraft(null);
  }
  function cell(row: Entry | Draft, column: Column, change: (patch: Partial<Draft>) => void, isDraft = false, depth = 0) {
    const label = TITLES[kind] + ' ' + (kind === 'upcoming' && column === 'dueDate' ? '날짜' : LABELS[column]);
    if (column === 'calendarType') return <select aria-label={label} value={row.calendarType || '양력'} onChange={e => { const type = e.target.value as CalendarType; const solar = 'dueDate' in row ? row.dueDate : ''; const lunar = type === '음력' && solar ? lunarFor(solar) : null; if (type === '음력' && solar && !lunar) { window.alert('음력 변환 지원 범위를 확인하세요.'); return; } change({ calendarType: type, lunarDate: lunar?.lunarDate, leapMonth: lunar?.leapMonth }); }}><option>양력</option><option>음력</option></select>;
    if (column === 'completed') return <input aria-label={label} type="checkbox" checked={'completed' in row && row.completed} onChange={e => change({ completed: e.target.checked })}/>;
    if (column === 'priority') return <select aria-label={label} className={'priority priority-' + row.priority} value={row.priority} onChange={e => change({ priority: priority(e.target.value) })}><option>상</option><option>중</option><option>하</option></select>;
    if (column === 'dueDate') {
      const solar = 'dueDate' in row ? row.dueDate : '';
      if (kind === 'upcoming' && row.calendarType === '음력') return <div className="lunar-grid-date">
        <input key={row.lunarDate || solar} aria-label="음력 날짜 YYYY-MM-DD" type="text" defaultValue={row.lunarDate || ''} placeholder="YYYY-MM-DD" onBlur={e => { const value = e.target.value.trim(); const converted = solarFor(value, !!row.leapMonth); if (!converted) { e.target.value = row.lunarDate || ''; window.alert('유효한 음력 날짜를 입력하세요.'); return; } change({ dueDate: converted, lunarDate: value }); }}/>
        <label><input type="checkbox" checked={!!row.leapMonth} onChange={e => { const converted = solarFor(row.lunarDate || '', e.target.checked); if (!converted) { window.alert('해당 음력 날짜에 윤달이 없습니다.'); return; } change({ dueDate: converted, leapMonth: e.target.checked }); }}/>윤달</label><small>{solar}</small>
      </div>;
      return <input aria-label={label} type="date" required={kind === 'task' || kind === 'upcoming'} form={isDraft ? formId : undefined} value={solar} onChange={e => { if (!isDraft && kind === 'task' && !e.target.value) return; change({ dueDate: e.target.value }); }}/>;
    }
    const field = <input aria-label={label} className={column === 'content' && 'completed' in row && row.completed ? 'completed-text' : ''} value={row[column]} placeholder={isDraft ? (column === 'content' ? '내용 입력' : '비고 입력') : ''} required={isDraft && column === 'content'} form={isDraft ? formId : undefined} autoFocus={isDraft && column === 'content'} onChange={e => change({ [column]: e.target.value })}/>;
    if (column === 'content' && kind === 'task') {
      if(isDraft || !('id' in row))return field;
      const hasChildren=tasks.some(t=>t.parentId===row.id);
      const isTree=taskMode==='tree';
      return <div className="task-cell" style={{paddingLeft:Math.min(depth,8)*12}}>
        {hasChildren ? <button type="button" className="task-chevron task-disclosure" aria-label={expanded.includes(row.id)?'하위 Task 접기':'하위 Task 펼치기'} aria-expanded={expanded.includes(row.id)} onClick={e=>{e.stopPropagation();toggle(row.id);}}><span className={'disclosure-chevron '+(expanded.includes(row.id)?'expanded':'')} aria-hidden="true"/></button> : <span className="task-chevron-space" aria-hidden="true"/>}
        {editing?field:<button type="button" className={'task-title '+('completed' in row&&row.completed?'completed-text':'')} onClick={e=>{e.stopPropagation();if(isTree&&hasChildren)toggle(row.id);else onOpenTask(row.id);}}>{row.content||'제목 없음'}</button>}
        {isTree&&<button type="button" className="task-chevron" title="Task 상세" aria-label="Task 상세" onClick={e=>{e.stopPropagation();onOpenTask(row.id);}}>⋯</button>}
      </div>;
    }
    return column === 'content' && kind !== 'task' ? <div className="linked-content">{field}<select aria-label="연결 Task" value={row.taskId || ''} onChange={e => change({ taskId: e.target.value || undefined })}><option value="">독립 업무</option>{tasks.map(task => <option key={task.id} value={task.id}>{taskPath(tasks,task.id)}</option>)}</select></div> : field;
  }
  return <section className={'record-panel panel-' + kind}>
    <header className="panel-heading">
      <div><h2>{TITLES[kind]}</h2><span className="record-count">{kind === 'upcoming' ? rows.length + '건' : count + ' / ' + rows.length + ' 완료'}</span></div>
      <div className="panel-actions">
        <button type="button" className={'button ' + (editing ? 'primary' : 'secondary')} aria-pressed={editing} onClick={() => { setEditing(value => !value); setSelected(null); }}>{editing ? '완료' : '편집'}</button>
      </div>
    </header>
    <form id={formId} onSubmit={saveDraft}/>
    <div className="table-scroll" ref={scrollRef}>
      <table className={'record-table' + (editing ? ' editing' : '')}>
        <colgroup>{columns.map(column => <col key={column} className={'col-' + column}/>)}{editing && <col className="col-delete"/>}</colgroup>
        <thead><tr>{columns.map(column => <th key={column} scope="col" aria-sort={sort?.column === column ? (sort.ascending ? 'ascending' : 'descending') : 'none'}><button onClick={() => setSort(current => ({ column, ascending: current?.column === column ? !current.ascending : true }))}>{kind === 'upcoming' && column === 'dueDate' ? '날짜' : LABELS[column]}{sort?.column === column && <span aria-hidden="true">{sort.ascending ? ' ↑' : ' ↓'}</span>}</button></th>)}{editing && <th scope="col" className="delete-cell" aria-label="삭제"/>}</tr></thead>
        <tbody>
          {visible.map(({row,depth}) => <tr key={row.id} className={selected === row.id ? 'selected-row' : ''} onClick={() => setSelected(row.id)} onFocusCapture={() => setSelected(row.id)}>
            {columns.map(column => <td key={column}>{cell(row, column, patch => onPatch(row.id, patch), false, depth)}</td>)}
            {editing && <td className="delete-cell"><button type="button" className="row-delete" aria-label={(row.content || TITLES[kind]) + ' 삭제'} title="삭제" onClick={event => { event.stopPropagation(); onDelete(row.id); setSelected(null); }}>−</button></td>}
          </tr>)}
          {!rows.length && !draft && <tr><td colSpan={columnCount} className="empty-cell">등록된 기록이 없습니다.</td></tr>}
          {draft && <tr className="draft-row">{columns.map(column => <td key={column}>{cell(draft, column, patch => setDraft(current => current ? { ...current, ...patch } : null), true)}</td>)}{editing && <td className="delete-cell"/>}</tr>}
          {!draft && <tr className="add-row"><td colSpan={columnCount}><button type="button" className="add-record" onClick={startAdd}>＋ 추가</button></td></tr>}
        </tbody>
      </table>
    </div>
    {draft && <div className="draft-actions"><span>새 레코드</span><button className="button secondary" onClick={() => setDraft(null)}>취소</button><button className="button primary" form={formId} type="submit" disabled={!draft.content.trim() || (kind !== 'today' && !draft.dueDate)}>저장</button></div>}
  </section>;
}

function Calendar({ records, compact = false, onAdd, onEdit, onDelete }: {
  records: Store; compact?: boolean; onAdd: (draft: Draft) => void;
  onEdit: (id: string, patch: Partial<Draft>) => void; onDelete: (id: string) => void;
}) {
  const now = new Date();
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [advanced,setAdvanced] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const today = dateKey(now), firstDay = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstDay + days) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - firstDay + 1));
  const selectedEvents = records.upcoming.filter(row => row.dueDate === selected);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (selected !== null && dialog && !dialog.open) dialog.showModal();
    if (selected === null && dialog?.open) dialog.close();
  }, [selected]);
  function close() { setSelected(null); setEditor(null); setAdvanced(false); setError(''); }
  function move(delta: number) { setMonth(current => new Date(current.getFullYear(), current.getMonth() + delta, 1)); close(); }
  function choose(date: Date) {
    setSelected(dateKey(date)); setEditor(null); setAdvanced(false); setError('');
    if (date.getMonth() !== month.getMonth() || date.getFullYear() !== month.getFullYear()) setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  function updateDraft(change: Partial<Draft>) { setEditor(current => current ? { ...current, draft: { ...current.draft, ...change } } : null); setError(''); }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || !editor.draft.content.trim()) return;
    const draft = { ...editor.draft, content: editor.draft.content.trim() };
    if (draft.calendarType === '음력') {
      const solar = solarFor(draft.lunarDate || '', !!draft.leapMonth);
      if (!solar) { setAdvanced(true); setError('유효한 음력 날짜 및 윤달 여부를 확인하세요.'); return; }
      draft.dueDate = solar;
    } else { draft.lunarDate = undefined; draft.leapMonth = undefined; }
    if (!draft.dueDate) { setAdvanced(true); setError('날짜를 입력하세요.'); return; }
    if (editor.id === null) onAdd(draft); else onEdit(editor.id, draft);
    setSelected(draft.dueDate);
    const [y,m] = draft.dueDate.split('-').map(Number); setMonth(new Date(y,m-1,1));
    setEditor(null); setAdvanced(false); setError('');
  }
  return <div className={compact ? "mini-calendar calendar-layout" : "calendar-layout"}>
    <section className="record-panel calendar-panel">
      <header className="panel-heading calendar-heading"><div><button className="button secondary" aria-label="이전 달" onClick={() => move(-1)}>‹</button><h2>{month.getFullYear()}년 {month.getMonth() + 1}월</h2><button className="button secondary" aria-label="다음 달" onClick={() => move(1)}>›</button></div><button className="button secondary" onClick={() => { const date = new Date(); setMonth(new Date(date.getFullYear(), date.getMonth(), 1)); close(); }}>오늘</button></header>
      <div className="calendar-grid">
        {['일', '월', '화', '수', '목', '금', '토'].map((day, index) => <div className={'weekday weekday-' + index} key={day}>{day}</div>)}
        {cells.map(date => {
          const key = dateKey(date), list = records.upcoming.filter(row => row.dueDate === key);
          return <button type="button" key={key} aria-label={key + ' 일정 ' + list.length + '개'} aria-pressed={selected === key} className={['calendar-day', date.getMonth() !== month.getMonth() ? 'outside' : '', key === today ? 'current-day' : '', key === selected ? 'active-day' : ''].join(' ')} onClick={() => choose(date)}>
            <span className="day-number">{date.getDate()}</span>
            {compact ? <span className="memo-dots" aria-hidden="true">{list.map(row => <span key={row.id} className="memo-dot"/>)}</span> : <span className="calendar-events">{list.slice(0,2).map(row => <span className="calendar-event" key={row.id} title={row.content}>{row.content || '제목 없음'}</span>)}{list.length > 2 && <small>+{list.length-2} 더보기</small>}</span>}
          </button>;
        })}
      </div>
    </section>
    <dialog ref={dialogRef} className="memo-dialog" aria-label="날짜별 일정" onCancel={e => { e.preventDefault(); close(); }} onClose={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      {selected !== null && <section className="memo-dialog-inner">
        <header className="panel-heading"><div><h2>{selected}</h2><span className="record-count">일정 {selectedEvents.length}건</span></div><button type="button" className="button secondary" aria-label="닫기" onClick={close}>×</button></header>
        <div className="memo-body">
          {selectedEvents.map(row => <div className="memo-card" key={row.id}><p>{row.content}</p><small>{row.calendarType || '양력'} {row.lunarDate || row.dueDate}{row.leapMonth ? ' (윤달)' : ''} · {row.priority} {row.note}</small><div className="memo-actions"><button type="button" className="button secondary" onClick={() => { setEditor({ id: row.id, draft: { ...row, completed: false } }); setAdvanced(false); setError(''); }}>수정</button><button type="button" className="button secondary danger" onClick={() => { if (window.confirm('일정을 삭제하시겠습니까?')) { onDelete(row.id); if (editor?.id === row.id) setEditor(null); } }}>삭제</button></div></div>)}
          {!selectedEvents.length && <p className="empty-hint">등록된 일정이 없습니다.</p>}
          <div className="day-linked"><strong>연결된 업무</strong>{[...records.today.filter(row => row.date === selected), ...records.task.filter(row => row.dueDate === selected)].map(row => <p key={row.id}>{row.completed ? "✓ " : "· "}{row.content}</p>)}</div>
          {editor === null ? <button type="button" className="button primary memo-add" onClick={() => {setAdvanced(false);setEditor({ id: null, draft: { ...EMPTY_DRAFT, dueDate: selected, calendarType: '양력' } });}}>＋ 일정 추가</button> :
            <form className="memo-form" onSubmit={save}>
              <label>내용<textarea autoFocus value={editor.draft.content} onChange={e => updateDraft({ content: e.target.value })} placeholder="일정 내용을 입력하세요." required/></label>
              <button type="button" className="advanced-toggle" aria-expanded={advanced} aria-controls="schedule-advanced" onClick={()=>setAdvanced(v=>!v)}><span className={'disclosure-chevron '+(advanced?'expanded':'')} aria-hidden="true"/>상세 설정</button>
              {advanced && <div id="schedule-advanced" className="schedule-advanced">
              <label>달력 구분<select value={editor.draft.calendarType || '양력'} onChange={e => { const type = e.target.value as CalendarType; const lunar = type === '음력' ? lunarFor(editor.draft.dueDate) : null; updateDraft({ calendarType: type, lunarDate: lunar?.lunarDate, leapMonth: lunar?.leapMonth }); }}><option>양력</option><option>음력</option></select></label>
              {editor.draft.calendarType === '음력' ? <><label>음력 날짜 (YYYY-MM-DD)<input type="text" required value={editor.draft.lunarDate || ''} onChange={e => updateDraft({ lunarDate: e.target.value })}/></label><label><input type="checkbox" checked={!!editor.draft.leapMonth} onChange={e => updateDraft({ leapMonth: e.target.checked })}/> 윤달</label><small>양력 환산: {solarFor(editor.draft.lunarDate || '', !!editor.draft.leapMonth) || '날짜 확인 필요'}</small></> : <label>날짜<input type="date" required value={editor.draft.dueDate} onChange={e => updateDraft({ dueDate: e.target.value })}/></label>}
              <label>중요도<select value={editor.draft.priority} onChange={e => updateDraft({ priority: priority(e.target.value) })}><option>상</option><option>중</option><option>하</option></select></label>
              <label>연결 Task<select value={editor.draft.taskId || ''} onChange={e=>updateDraft({taskId:e.target.value||undefined})}><option value="">연결하지 않음</option>{records.task.map(task=><option key={task.id} value={task.id}>{taskPath(records.task,task.id)}</option>)}</select></label>
              <label>비고<input value={editor.draft.note} onChange={e => updateDraft({ note: e.target.value })}/></label>
              </div>}
              {error && <p role="alert" className="storage-warning">{error}</p>}
              <div className="memo-actions"><button type="button" className="button secondary" onClick={() => { setEditor(null); setAdvanced(false); setError(''); }}>취소</button><button className="button primary" disabled={!editor.draft.content.trim()} type="submit">저장</button></div>
            </form>}
        </div>
      </section>}
    </dialog>
  </div>;
}

function Progress({ rows }: { rows: Today[] }) {
  const [detail, setDetail] = useState(false);
  const weights: Record<Priority, number> = { 상: 3, 중: 2, 하: 1 };
  const total = rows.reduce((sum,row) => sum + weights[row.priority], 0);
  const completed = rows.filter(row => row.completed);
  const points = completed.reduce((sum,row) => sum + weights[row.priority],0);
  const percent = total ? Math.round(points / total * 100) : 0;
  return <section className="record-panel progress-panel"><header className="panel-heading"><h2>Today's Progress</h2><button className="button secondary" onClick={() => setDetail(v => !v)}>{detail ? '닫기' : '상세 보기'}</button></header>
    <div className="progress-body"><svg viewBox="0 0 120 120" role="img" aria-label={percent + '% 완료'}><circle cx="60" cy="60" r="45" fill="none" stroke="#e8eef6" strokeWidth="10"/><circle cx="60" cy="60" r="45" fill="none" stroke="#2c6bb9" strokeWidth="10" strokeLinecap="round" strokeDasharray={percent * 2.827433 + ' 282.7433'} transform="rotate(-90 60 60)" style={{opacity: percent ? 1 : 0}}/><text x="60" y="64" textAnchor="middle" fontSize="27" fontWeight="700" fill="#263a51">{percent}%</text><text x="60" y="80" textAnchor="middle" fontSize="9" fill="#64748b">업무 달성률</text></svg><dl><div><dt>전체 업무</dt><dd>{rows.length}건</dd></div><div><dt>완료</dt><dd>{completed.length}건</dd></div><div><dt>남은 업무</dt><dd>{rows.length-completed.length}건</dd></div></dl></div>
    {detail && <div className="progress-detail">{(['상','중','하'] as Priority[]).map(p => <div key={p}><span>중요도 {p} ({weights[p]}점)</span><strong>{completed.filter(r => r.priority === p).length}/{rows.filter(r => r.priority === p).length} 완료</strong></div>)}<small>완료 가중치 {points} / 전체 {total}</small></div>}
  </section>;
}


type ImportBatch = Pick<Store, 'task' | 'today' | 'upcoming'>;
const IMPORT_COLUMNS = {
  Task: ['완료','중요도','기한','내용','비고','상위 Task'],
  Today: ['완료','중요도','날짜','내용','비고','연결 Task'],
  Upcoming: ['중요도','날짜','구분','내용','비고','연결 Task','윤달'],
} as const;
function importDate(value: unknown, date1904 = false): string {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date) return value.toISOString().slice(0,10);
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 2958465) {
    if (!date1904 && Math.floor(value) === 60) throw Error('존재하지 않는 Excel 날짜입니다.');
    const origin = date1904 ? Date.UTC(1904,0,1) : Date.UTC(1899,11,Math.floor(value)<60?31:30);
    return new Date(origin + Math.floor(value)*86400000).toISOString().slice(0,10);
  }
  const raw = String(value).trim();
  const match = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(raw);
  if (!match) throw Error('날짜 형식은 YYYY-MM-DD입니다.');
  const y=Number(match[1]),m=Number(match[2]),d=Number(match[3]);
  if(m<1||m>12||d<1||d>31) throw Error('날짜가 잘못되었습니다.');
  return formatParts(y,m,d);
}
function importBoolean(value: unknown): boolean {
  const text=String(value??'').trim().toLowerCase();
  if (['','0','false','n','no','미완료','아니오','x'].includes(text)) return false;
  if (['1','true','y','yes','완료','예','o','✓'].includes(text)) return true;
  throw Error('완료/윤달은 Y 또는 N으로 입력하세요.');
}
function importPriority(value: unknown): Priority {
  const p=String(value??'').trim(); if(!p)return '중';
  if(p==='상'||p==='중'||p==='하')return p;
  throw Error('중요도는 상, 중, 하 중 하나입니다.');
}
function validateSolar(value:string) {
  if(!value)return value;
  const d=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw Error('존재하지 않는 양력 날짜입니다.');
  return value;
}
function ExcelImport({data,onImport}:{data:Store;onImport:(batch:ImportBatch)=>void}) {
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState('');
  const [errors,setErrors]=useState<string[]>([]);
  const [preview,setPreview]=useState<ImportBatch|null>(null);
  const [fileName,setFileName]=useState('');
  const fileRef=useRef<HTMLInputElement>(null);
  async function load(file:File) {
    setBusy(true);setResult('');setErrors([]);setPreview(null);setFileName(file.name);
    try {
      if(!/\.xlsx$/i.test(file.name)||file.size>10*1024*1024)throw Error('10MB 이하 .xlsx 파일을 선택하세요.');
      const {Workbook}=await import('exceljs');
      const wb=new Workbook();await wb.xlsx.load(await file.arrayBuffer());
      const batch:ImportBatch={task:[],today:[],upcoming:[]};
      const failures:string[]=[];
      const rows:Record<keyof typeof IMPORT_COLUMNS,{line:number;values:Record<string,unknown>}[]>={Task:[],Today:[],Upcoming:[]};
      let sheetCount=0;
      for(const name of Object.keys(IMPORT_COLUMNS) as (keyof typeof IMPORT_COLUMNS)[]) {
        const sheet=wb.worksheets.find(w=>w.name.trim().toLowerCase()===name.toLowerCase());
        if(!sheet)continue;sheetCount++;
        if(sheet.rowCount>10001||sheet.columnCount>100)throw Error(name+' 시트는 10,000행 및 100열 이하만 지원합니다.');
        const headers=new Map<string,number>();
        sheet.getRow(1).eachCell((cell,col)=>{const key=cell.text.trim();if(headers.has(key))throw Error(name+' 중복 헤더: '+key);headers.set(key,col);});
        if(!headers.has('내용')||(name==='Task'&&!headers.has('기한'))||(name==='Upcoming'&&!headers.has('날짜')))throw Error(name+' 시트의 필수 헤더를 확인하세요.');
        sheet.eachRow((row,line)=>{
          if(line===1)return;
          const values:Record<string,unknown>={};
          for(const col of IMPORT_COLUMNS[name]){
            const index=headers.get(col);if(!index)continue;
            const cell=row.getCell(index), value=cell.value;
            values[col]=value instanceof Date||typeof value==='number'||typeof value==='boolean'?value:cell.text;
          }
          if(Object.values(values).some(v=>String(v??'').trim()))rows[name].push({line,values});
        });
      }
      if(!sheetCount)throw Error('Task, Today, Upcoming 중 하나 이상의 시트가 필요합니다.');
      const text=(v:unknown)=>String(v??'').trim();
      const date1904=!!wb.properties.date1904;
      const paths=new Map<string,string|null>();
      for(const task of data.task){const path=taskPath(data.task,task.id);paths.set(path,paths.has(path)?null:task.id);}
      const pending=rows.Task.map(r=>({...r,id:newId()}));
      const fail=(name:string,line:number,e:unknown)=>failures.push(name+' '+line+'행: '+(e instanceof Error?e.message:String(e)));
      const seenTask=new Set<string>();
      while(pending.length){
        let advanced=false;
        for(let i=pending.length-1;i>=0;i--){
          const r=pending[i],v=r.values,parent=text(v['상위 Task']),content=text(v['내용']);
          if(parent&&!paths.has(parent))continue;
          pending.splice(i,1);advanced=true;
          try{
            if(!content)throw Error('내용은 필수입니다.');
            if(content.includes(' / '))throw Error('Task 이름에 경로 구분자 / 를 사용할 수 없습니다.');
            const path=parent?parent+' / '+content:content;
            const parentId=parent?paths.get(parent):undefined;
            if(parent&&!parentId)throw Error('상위 Task 경로가 중복되어 연결할 수 없습니다.');
            if(seenTask.has(path))throw Error('같은 Task 경로가 중복되었습니다.');
            seenTask.add(path);
            if(paths.has(path)) { if(!paths.get(path))throw Error('기존 Task 경로가 중복되었습니다.'); continue; }
            const dueDate=validateSolar(importDate(v['기한'],date1904));
            if(!dueDate)throw Error('Task 기한은 필수입니다.');
            const item:Task={id:r.id,parentId:parentId||undefined,content,priority:importPriority(v['중요도']),completed:importBoolean(v['완료']),dueDate,note:text(v['비고'])};
            batch.task.push(item);paths.set(path,item.id);
          }catch(e){fail('Task',r.line,e);}
        }
        if(!advanced){for(const r of pending)fail('Task',r.line,Error('상위 Task 경로를 찾을 수 없거나 순환 참조입니다.'));break;}
      }
      function link(v:unknown) {const path=text(v);if(!path)return undefined;const id=paths.get(path);if(!id)throw Error('연결 Task 경로를 찾을 수 없거나 중복됩니다: '+path);return id;}
      for(const r of rows.Today)try{
        const v=r.values,content=text(v['내용']);if(!content)throw Error('내용은 필수입니다.');
        batch.today.push({id:newId(),content,priority:importPriority(v['중요도']),completed:importBoolean(v['완료']),date:validateSolar(importDate(v['날짜'],date1904))||dateKey(new Date()),note:text(v['비고']),taskId:link(v['연결 Task'])});
      }catch(e){fail('Today',r.line,e);}
      for(const r of rows.Upcoming)try{
        const v=r.values,content=text(v['내용']),date=importDate(v['날짜'],date1904),kind=text(v['구분'])||'양력';
        if(!content||!date)throw Error('날짜와 내용은 필수입니다.');
        if(kind!=='양력'&&kind!=='음력')throw Error('구분은 양력 또는 음력입니다.');
        const leap=importBoolean(v['윤달']);if(kind==='양력'&&leap)throw Error('양력에는 윤달을 지정할 수 없습니다.');
        const solar=kind==='음력'?solarFor(date,leap):validateSolar(date);
        if(!solar)throw Error('음력 날짜 및 윤달 여부를 확인하세요.');
        batch.upcoming.push({id:newId(),content,priority:importPriority(v['중요도']),dueDate:solar,calendarType:kind,lunarDate:kind==='음력'?date:undefined,leapMonth:kind==='음력'?leap:undefined,note:text(v['비고']),taskId:link(v['연결 Task'])});
      }catch(e){fail('Upcoming',r.line,e);}
      const unique=<T extends RecordBase>(items:T[],existing:T[],key:(row:T)=>string)=>{const known=new Set(existing.map(key));return items.filter(row=>{const k=key(row);if(known.has(k))return false;known.add(k);return true;});};
      batch.today=unique(batch.today,data.today,r=>JSON.stringify([r.date,r.content,r.taskId||'']));
      batch.upcoming=unique(batch.upcoming,data.upcoming,r=>JSON.stringify([r.dueDate,r.content,r.taskId||'']));
      setErrors(failures);
      if(failures.length){setResult('오류를 수정한 후 다시 선택하세요. 기존 데이터는 변경하지 않았습니다.');return;}
      setPreview(batch);setResult('검사 완료. 기존 데이터는 유지하며 신규 기록만 추가합니다.');
    }catch(e){setErrors([e instanceof Error?e.message:String(e)]);setResult('가져오기 실패. 기존 데이터는 변경하지 않았습니다.');}
    finally{setBusy(false);if(fileRef.current)fileRef.current.value='';}
  }
  async function template(){
    setBusy(true);setErrors([]);
    try{
      const {Workbook}=await import('exceljs');const wb=new Workbook();
      for(const name of Object.keys(IMPORT_COLUMNS) as (keyof typeof IMPORT_COLUMNS)[]){
        const sheet=wb.addWorksheet(name);sheet.addRow([...IMPORT_COLUMNS[name]]);sheet.getRow(1).font={bold:true};sheet.views=[{state:'frozen',ySplit:1}];sheet.columns.forEach(c=>{c.width=20;});}
      const buffer=await wb.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([new Uint8Array(buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='Tempo_Import.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){setErrors([e instanceof Error?e.message:String(e)]);}finally{setBusy(false);}
  }
  return <section className="record-panel excel-panel"><header className="panel-heading"><h2>엑셀 불러오기</h2></header><div className="settings-body"><p>Excel (.xlsx) 파일에서 Task, Today, Upcoming 시트를 읽어 기록을 추가합니다. 첫 행은 아래 컬럼명으로 작성하세요. 없는 시트는 건너뜁니다.</p>
    {Object.entries(IMPORT_COLUMNS).map(([name,cols])=><div className="excel-guide" key={name}><strong>{name}</strong><div>{cols.map(c=><span key={c}>{c}</span>)}</div></div>)}
    <p>내용은 필수, Upcoming은 날짜도 필수입니다. 날짜 YYYY-MM-DD, 완료·윤달 Y/N, 중요도 상/중/하(기본 중), 구분 양력/음력(기본 양력). Today 날짜 생략 시 오늘로 저장합니다.</p>
    <p>상위 Task 및 연결 Task는 전체 경로를 입력합니다. 예: 개발 / 디자인 패턴 공부. 기존 Task와 동일 경로는 재사용하고, 동일 날짜·내용·연결 Task의 Today/Upcoming은 중복 추가하지 않습니다.</p>
    <div className="excel-actions"><button className="button secondary" disabled={busy} onClick={template}>빈 양식 다운로드</button><button className="button primary" disabled={busy} onClick={()=>fileRef.current?.click()}>{busy?'처리 중':'엑셀 선택'}</button><input ref={fileRef} type="file" accept=".xlsx" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void load(file);}}/></div>
    {fileName&&<small>{fileName}</small>}{result&&<p role="status">{result}</p>}{errors.length>0&&<ul className="import-errors" role="alert">{errors.slice(0,100).map((e,i)=><li key={i}>{e}</li>)}{errors.length>100&&<li>외 {errors.length-100}건</li>}</ul>}
    {preview&&<div className="import-summary"><strong>Task {preview.task.length}건 · Today {preview.today.length}건 · Upcoming {preview.upcoming.length}건</strong><div className="excel-actions"><button className="button secondary" onClick={()=>{setPreview(null);setResult('취소했습니다.');}}>취소</button><button className="button primary" disabled={!preview.task.length&&!preview.today.length&&!preview.upcoming.length} onClick={()=>{onImport(preview);setResult('가져오기 완료');setPreview(null);}}>가져오기</button></div></div>}
  </div></section>;
}

function TaskDialog({id,data,onClose,onOpen,onAdd,onPatch,onDelete}:{id:string;data:Store;onClose:()=>void;onOpen:(id:string)=>void;onAdd:(draft:Draft)=>void;onPatch:(id:string,change:Partial<Draft>)=>void;onDelete:(id:string)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const task=data.task.find(t=>t.id===id);
  useEffect(()=>{const node=dialog.current;if(node&&!node.open)node.showModal();return()=>{if(node?.open)node.close();};},[]);
  if(!task)return null;
  const stats=taskStats(data.task,data.today,id);
  const children=data.task.filter(t=>t.id!==id && isInTask(data.task,t.id,id));
  return <dialog ref={dialog} className="task-dialog memo-dialog" aria-label="Task 상세" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="task-dialog-inner">
      <header className="panel-heading"><div><h2>Task 상세</h2></div><button className="button secondary" onClick={onClose} aria-label="닫기">×</button></header>
      <div className="task-dialog-body">
        <div className="task-breadcrumb">{task.parentId&&<button className="button secondary" onClick={()=>onOpen(task.parentId!)}>‹ 상위 Task</button>}<small>{taskPath(data.task,id)}</small></div>
        <div className="task-dialog-fields">
          <label>내용<input value={task.content} onChange={e=>onPatch(id,{content:e.target.value})}/></label>
          <label>완료<input type="checkbox" checked={task.completed} onChange={e=>onPatch(id,{completed:e.target.checked})}/></label>
          <label>중요도<select value={task.priority} onChange={e=>onPatch(id,{priority:priority(e.target.value)})}><option>상</option><option>중</option><option>하</option></select></label>
          <label>기한<input type="date" required value={task.dueDate} onChange={e=>{if(e.target.value)onPatch(id,{dueDate:e.target.value});}}/></label>
          <label className="task-dialog-note">비고<input value={task.note} onChange={e=>onPatch(id,{note:e.target.value})}/></label>
        </div>
        <div className="task-stats"><strong>{stats.percent}%</strong><progress max={100} value={stats.percent}/><span>Task {stats.done}/{stats.total} 완료 · 연결 Today {stats.todayDone}/{stats.todayTotal} 완료</span></div>
        <div className="task-dialog-subtitle">하위 Task</div>
        <RecordGrid kind="task" rows={children} tasks={data.task} activeTask={id} onAdd={onAdd} onPatch={onPatch} onDelete={onDelete} onOpenTask={onOpen} taskMode="children" instance={'modal-'+id}/>
      </div>
    </div>
  </dialog>;
}

export default function App() {
  const [data, setData] = useState<Store>(loadStore);
  const [page, setPage] = useState<Page>(() => {
    switch (new URLSearchParams(location.search).get('workspace')) {
      case 'grid': return '전체보기';
      case 'profile': return '개인정보';
      case 'settings': return '설정';
      case 'login': return '로그인';
      default: return data.defaultPage || '전체보기';
    }
  });
  const [tab, setTab] = useState<Tab>(() => data.defaultTab);
  const [shortcutChapterId,setShortcutChapterId]=useState<string|null>(null);
  const [createChapterRequested,setCreateChapterRequested]=useState(false);
  const [drawer, setDrawer] = useState<string | null>(null);
  const [taskModal,setTaskModal] = useState<string|null>(null);
  const [storageError, setStorageError] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setCurrentDate(previous => {
      const now = new Date();
      return dateKey(previous) === dateKey(now) ? previous : now;
    });
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORAGE, JSON.stringify(data)); setStorageError(false); }
    catch { setStorageError(true); }
  }, [data]);

  function add(kind: Kind, draft: Draft) {
    if (kind === 'task' && !draft.dueDate) return;
    const row: RecordBase = { id: newId(), priority: draft.priority, content: draft.content, note: draft.note, taskId: kind === 'task' ? undefined : draft.taskId, date: kind === 'today' ? dateKey(currentDate) : undefined };
    setData(current => {
      if (kind === 'task') return { ...current, task: [...current.task, { ...row, completed: draft.completed, dueDate: draft.dueDate, parentId: draft.parentId }] };
      if (kind === 'today') return { ...current, today: [...current.today, { ...row, completed: draft.completed }] };
      return { ...current, upcoming: [...current.upcoming, { ...row, dueDate: draft.dueDate, calendarType: draft.calendarType || '양력', lunarDate: draft.lunarDate, leapMonth: draft.leapMonth }] };
    });
  }
  function patch(kind: Kind, id: string, change: Partial<Draft>) {
    if (kind === 'task' && 'dueDate' in change && !change.dueDate) return;
    if (kind === 'upcoming') { const { completed: _completed, ...scheduleChange } = change; void _completed; change = scheduleChange; }
    setData(current => {
      if (kind === 'task') return { ...current, task: current.task.map(row => row.id === id ? { ...row, ...change } : row) };
      if (kind === 'today') return { ...current, today: current.today.map(row => row.id === id ? { ...row, ...change } : row) };
      return { ...current, upcoming: current.upcoming.map(row => row.id === id ? { ...row, ...change } : row) };
    });
  }
  function remove(kind: Kind, id: string) {
    setData(current => kind === 'task' ? { ...current, task: current.task.filter(row => row.id !== id).map(row => row.parentId === id ? { ...row, parentId: current.task.find(t => t.id === id)?.parentId } : row), today: current.today.map(row => row.taskId === id ? { ...row, taskId: undefined } : row), upcoming: current.upcoming.map(row => row.taskId === id ? { ...row, taskId: undefined } : row) } : { ...current, [kind]: current[kind].filter(row => row.id !== id) });
    if (kind === 'task' && taskModal === id) setTaskModal(null);
  }
  function grid(kind: Kind, home = false) {
    const rows = data[kind].filter(row => !home || (kind === 'today' ? (!row.date || row.date === dateKey(currentDate)) : kind === 'upcoming' ? (!('dueDate' in row) || !row.dueDate || row.dueDate >= dateKey(currentDate)) : true));
    return <RecordGrid key={kind} kind={kind} rows={rows} tasks={data.task} activeTask={null} onAdd={draft=>add(kind,draft)} onPatch={(id,change)=>patch(kind,id,change)} onDelete={id=>remove(kind,id)} onOpenTask={setTaskModal} taskMode={!home&&tab==='Task'?'tree':'popup'} instance={home?'home':'journal'}/>;
  }
  function calendar(compact = false) { return <Calendar compact={compact} records={data} onAdd={draft => add('upcoming',draft)} onEdit={(id,change) => patch('upcoming',id,change)} onDelete={id => remove('upcoming',id)}/>; }
  const todayLabel = `${currentDate.getFullYear()}년 ${currentDate.getMonth() + 1}월 ${currentDate.getDate()}일`;
  const weekdayLabel = new Intl.DateTimeFormat('ko-KR', { weekday: 'long' }).format(currentDate);
  const panel = (title: string, children: ReactNode, wide = false) => <TemplatePanel title={title} wide={wide} selected={drawer===title} onEdit={()=>setDrawer(current=>current===title?null:title)}>{children}</TemplatePanel>;
  const navigate = (next: Page) => { setCreateChapterRequested(false); setShortcutChapterId(null); setDrawer(null); setTaskModal(null); setPage(next); };
  if(page==='로그인') return <AuthScreen onBack={()=>navigate('전체보기')}/>;
  if(page==='전체보기'||page==='챕터') return <ChapterWorkspace page={page} onPage={navigate} profileName={data.profile?.name} requestedChapterId={shortcutChapterId} requestedCreate={createChapterRequested}/>;
  return <WorkspaceShell page={page} onPage={navigate} onNew={()=>{setShortcutChapterId(null);setCreateChapterRequested(true);setDrawer(null);setTaskModal(null);setPage('챕터')}} onOpenChapter={chapterId=>{setCreateChapterRequested(false);setShortcutChapterId(chapterId);setDrawer(null);setTaskModal(null);setPage('챕터')}} profileName={data.profile?.name} drawer={drawer} onDrawer={setDrawer}>
      <div className="tw-breadcrumb">MY LIFE / {'RECORDS'}</div>
      <div className="tw-hero"><div><h1>{page==='기존 기록'?'기록 모아보기':page}</h1><p>{'나의 기록 공간'}</p></div><time className="tw-date" dateTime={dateKey(currentDate)}>{todayLabel} · {weekdayLabel}</time></div>
      {storageError && <p className="storage-warning" role="status">브라우저 저장 실패 · 현재 화면에만 유지됩니다.</p>}
      {page === '기존 기록' && <><div className="tw-moment"><div><h2>일상 관리</h2><small>Moment · 기존 기록</small></div></div><div className="tw-grid">{panel('Calendar',calendar())}{panel('Today',grid('today',true))}{panel('Upcoming',grid('upcoming',true),true)}{panel("Today's Progress",<Progress rows={data.today.filter(row => !row.date || row.date === dateKey(currentDate))}/>)}{panel('Task',grid('task',true))}</div></>}
      {page === '업무관리' && <>
        <div className="work-view-toolbar"><svg className="work-view-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tab === '전체' ? <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></> : tab === 'Today' ? <><path d="m3 6 2 2 4-4M3 14l2 2 4-4M12 6h9M12 14h9M12 20h9"/></> : tab === 'Task' ? <><path d="M5 4v12h5M5 9h5"/><rect x="11" y="6" width="10" height="5" rx="1"/><rect x="11" y="14" width="10" height="5" rx="1"/></> : <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/></>}</svg><label htmlFor="work-view">업무 구분</label><select id="work-view" value={tab} onChange={e => setTab(e.target.value as Tab)}>{TABS.map(item => <option key={item} value={item}>{item}</option>)}</select></div>
        <div className={'record-layout ' + (tab === '전체' ? 'overview' : 'single')}>
          {(tab === '전체' || tab === 'Task') && grid('task')}
          {(tab === '전체' || tab === 'Today') && grid('today')}
          {(tab === '전체' || tab === 'Upcoming') && grid('upcoming')}
        </div>
      </>}
      {page === '캘린더' && <div className="calendar-page">{calendar()}{grid('upcoming',true)}</div>}
      {page === '개인정보' && <section className="record-panel settings-panel"><header className="panel-heading"><h2>개인정보</h2></header><div className="settings-body"><p>현재 브라우저에만 저장되는 프로필입니다. 인증된 계정이 아닙니다.</p><label htmlFor="profile-name">이름</label><input id="profile-name" value={data.profile?.name || ''} onChange={e => setData(current => ({ ...current, profile: { name: e.target.value, email: current.profile?.email || '' } }))}/><label htmlFor="profile-email">이메일</label><input id="profile-email" type="email" value={data.profile?.email || ''} onChange={e => setData(current => ({ ...current, profile: { name: current.profile?.name || '', email: e.target.value } }))}/></div></section>}
      {page === '설정' && <><section className="record-panel settings-panel"><header className="panel-heading"><h2>화면 설정</h2></header><div className="settings-body"><label htmlFor="default-page">시작 화면</label><select id="default-page" value={data.defaultPage || '전체보기'} onChange={e => { const value = e.target.value === '업무관리' ? '업무관리' : '전체보기'; setData(current => ({ ...current, defaultPage: value })); }}><option>전체보기</option><option>업무관리</option></select><label htmlFor="default-tab">업무관리 시작 화면</label><select id="default-tab" value={data.defaultTab} onChange={e => { const next = e.target.value as Tab; setData(current => ({ ...current, defaultTab: next })); setTab(next); }}>{TABS.map(item => <option key={item}>{item}</option>)}</select><p>업무관리의 기본 화면을 변경합니다. 모든 기록은 현재 브라우저에 저장되며 아직 다른 기기와 동기화되지 않습니다.</p></div></section><section className="record-panel settings-panel"><header className="panel-heading"><h2>플러그인</h2></header><div className="settings-body"><p>외부 서비스 연결 (준비 중)</p>{['ChatGPT','Claude','Google Calendar','GitHub'].map(name=><div key={name} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,padding:'8px 0'}}><span>{name}</span><button type="button" disabled>연결</button></div>)}</div></section><ExcelImport data={data} onImport={batch=>setData(current=>({...current,task:[...current.task,...batch.task],today:[...current.today,...batch.today],upcoming:[...current.upcoming,...batch.upcoming]}))}/></>}
    {taskModal && <TaskDialog key={taskModal} id={taskModal} data={data} onClose={()=>setTaskModal(null)} onOpen={setTaskModal} onAdd={draft=>add('task',draft)} onPatch={(id,change)=>patch('task',id,change)} onDelete={id=>remove('task',id)}/>}
  </WorkspaceShell>;
}

