import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getCurrentUser, logoutUser, type CurrentUser } from './authApi';
import { ChapterApiError, listChapters, getChapter, createChapter, updateChapter, deleteChapter, listFolders, listMoments, type Chapter, type Folder, type Moment } from './chapterApi';
import ServerChapterContents from './ServerChapterContents';
import logo from './hybrid/logo.webp';
import './serverChapters.css';

// 서버 Chapter 화면은 로컬 편집기와 분리한다. 기존 localStorage를 읽거나 변경하지 않는다.
export default function ServerChapters() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selected, setSelected] = useState<Chapter | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [name, setName] = useState('');
  const [editName, setEditName] = useState('');
  const [order, setOrder] = useState('');
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const login = () => location.assign('?workspace=login');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const current = await getCurrentUser();
        if (!active) return;
        if (!current) { login(); return; }
        const rows = await listChapters();
        if (active) { setUser(current); setChapters(rows); }
      } catch (error) {
        if (active) {
          if (error instanceof ChapterApiError && error.status === 401) login();
          else setNotice(error instanceof Error ? error.message : '서버 연결 실패');
        }
      } finally { if (active) setBusy(false); }
    })();
    return () => { active = false; };
  }, []);

  // 모든 변경은 서버 성공 응답 후 목록을 다시 조회한다. 실패 시 로컬 성공으로 표시하지 않는다.
  async function run(action: () => Promise<void>) {
    if (lock.current || busy || !user) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    try {
      const current = await getCurrentUser();
      if (!current || (current.accountKey || current.email) !== (user.accountKey || user.email)) { setChapters([]); setSelected(null); setFolders([]); setMoments([]); login(); return; }
      await action();
    } catch (error) {
      if (error instanceof ChapterApiError && error.status === 401) { setChapters([]); setSelected(null); setFolders([]); setMoments([]); login(); }
      else setNotice(error instanceof Error ? error.message : '요청 실패');
    } finally { lock.current = false; setBusy(false); }
  }

  async function loadContents(chapterId: string) {
    const [folderRows, momentRows] = await Promise.all([listFolders(chapterId), listMoments(chapterId)]);
    setFolders(folderRows); setMoments(momentRows);
  }

  async function select(chapter: Chapter) {
    await loadContents(chapter.id);
    setSelected(chapter); setEditName(chapter.name); setOrder(String(chapter.sortOrder));
  }

  async function refresh(id?: string) {
    const rows = await listChapters();
    setChapters(rows);
    const row = rows.find(item => item.id === id);
    if (row) await select(row); else { setSelected(null); setFolders([]); setMoments([]); }
  }

  function create(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const created = await createChapter(name.trim());
      setName('');
      await refresh(created.id);
      setNotice('Chapter가 생성되었습니다.');
    });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const sortOrder = Number(order);
    if (!order.trim() || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 2147483647) {
      setNotice('정렬 순서는 0 이상의 정수여야 합니다.'); return;
    }
    void run(async () => {
      const updated = await updateChapter(selected.id, { name: editName.trim(), sortOrder });
      await refresh(updated.id);
      setNotice('Chapter가 수정되었습니다.');
    });
  }

  function remove() {
    if (!selected || !window.confirm('선택한 Chapter를 삭제하시겠습니까?')) return;
    void run(async () => {
      await deleteChapter(selected.id);
      setSelected(null);
      await refresh();
      setNotice('Chapter가 삭제되었습니다.');
    });
  }

  return <div className="sc-shell">
    <aside className="sc-rail">
      <img src={logo} alt="Tempo" />
      <p className="sc-muted">Flow · 서버 작업공간</p>
      <button disabled={busy || !user} onClick={() => void run(() => refresh())}>Home · My Chapters</button>
      <form onSubmit={create}>
        <label htmlFor="sc-create">새 Chapter</label>
        <input id="sc-create" required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Chapter 이름" disabled={busy || !user}/>
        <button disabled={busy || !user || !name.trim()} type="submit">+ 생성</button>
      </form>
      <nav aria-label="내 Chapter">
        {chapters.map(item => <button key={item.id} aria-current={selected?.id === item.id ? 'page' : undefined}
          disabled={busy} onClick={() => void run(async () => select(await getChapter(item.id)))}>{item.name}</button>)}
      </nav>
      <div className="sc-account">
        <span>{user?.email || '서버 연결 확인 중'}</span>
        <button disabled={busy || !user} onClick={() => void run(async () => { await logoutUser(); setChapters([]); setSelected(null); setFolders([]); setMoments([]); login(); })}>로그아웃</button>
        <a href="?workspace=login">계정 화면</a>
        <a href={location.pathname}>로컬 미리보기 (별도 데이터)</a>
      </div>
    </aside>
    <main className="sc-main">
      <header><h1>{selected?.name || 'My Chapters'}</h1><button disabled={busy || !user} onClick={() => void run(() => refresh(selected?.id))}>새로고침</button></header>
      <p className="sc-muted">PostgreSQL 서버 Chapter · Folder · Moment 관리</p>
      <p role="status" aria-live="polite">{busy ? '서버 요청 처리 중…' : notice}</p>
      {!user && !busy && <button onClick={login}>로그인 다시 확인</button>}
      {user && selected ? <><form className="sc-detail" onSubmit={save}>
        <label htmlFor="sc-name">Chapter 이름</label>
        <input id="sc-name" required maxLength={100} value={editName} onChange={e => setEditName(e.target.value)} disabled={busy}/>
        <label htmlFor="sc-order">정렬 순서 (작은 숫자가 먼저 표시됩니다)</label>
        <input id="sc-order" type="number" min={0} max={2147483647} step={1} required value={order} onChange={e => setOrder(e.target.value)} disabled={busy}/>
        <p className="sc-muted">최근 수정: {new Date(selected.updatedAt).toLocaleString('ko-KR')}</p>
        <div className="sc-actions"><button type="submit" disabled={busy || !editName.trim()}>저장</button>
          <button type="button" className="sc-danger" disabled={busy} onClick={remove}>삭제</button></div>
      </form>
        <ServerChapterContents key={selected.id} chapterId={selected.id} folders={folders} moments={moments}
          busy={busy} run={run} refresh={() => loadContents(selected.id)} setNotice={setNotice}/>
      </> : user && <section aria-label="Chapter 목록" className="sc-list">
        {!chapters.length && !busy && <p>Chapter가 없습니다. 새 Chapter를 생성해 주세요.</p>}
        {chapters.map(item => <button key={item.id} disabled={busy} onClick={() => void run(async () => select(await getChapter(item.id)))}>
          <strong>{item.name}</strong><span className="sc-muted">순서 {item.sortOrder}</span></button>)}
      </section>}
    </main>
  </div>;
}
