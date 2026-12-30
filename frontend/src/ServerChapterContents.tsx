import { useState, type FormEvent } from 'react';
import { createFolder, createMoment, deleteFolder, deleteMoment, getFolder, getMoment,
  updateFolder, updateMoment, type Folder, type Moment } from './chapterApi';

type Kind = 'Folder' | 'Moment';
type Props = {
  chapterId: string; folders: Folder[]; moments: Moment[]; busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>; refresh: () => Promise<void>;
  setNotice: (message: string) => void;
};

// 기존 서버 Chapter 화면에 계층 관리만 추가한다. 로컬 편집기/저장 키는 사용하지 않는다.
export default function ServerChapterContents({ chapterId, folders, moments, busy, run, refresh, setNotice }: Props) {
  const [kind, setKind] = useState<Kind>('Folder');
  const [newName, setNewName] = useState('');
  const [newParent, setNewParent] = useState('');
  const [selected, setSelected] = useState<{ kind: Kind; id: string } | null>(null);
  const [editName, setEditName] = useState('');
  const [editParent, setEditParent] = useState('');
  const [editOrder, setEditOrder] = useState('');
  const byId = new Map(folders.map(f => [f.id, f]));

  // 부모를 따라가며 경로를 표시한다. 혹시 비정상 데이터가 있어도 순환하지 않는다.
  function path(id: string | null): string {
    const names: string[] = [];
    const visited = new Set<string>();
    while (id && !visited.has(id)) {
      visited.add(id);
      const item = byId.get(id);
      if (!item) break;
      names.unshift(item.name);
      id = item.parentFolderId;
    }
    return names.length ? names.join(' / ') : 'Chapter 직속';
  }

  function allowedParent(folder: Folder) {
    if (selected?.kind !== 'Folder') return true;
    let id: string | null = folder.id;
    const visited = new Set<string>();
    while (id && !visited.has(id)) {
      if (id === selected.id) return false;
      visited.add(id);
      id = byId.get(id)?.parentFolderId ?? null;
    }
    return id === null;
  }

  function editFolder(row: Folder) {
    setSelected({ kind: 'Folder', id: row.id }); setEditName(row.name);
    setEditParent(row.parentFolderId ?? ''); setEditOrder(String(row.sortOrder));
  }
  function editMoment(row: Moment) {
    setSelected({ kind: 'Moment', id: row.id }); setEditName(row.title);
    setEditParent(row.folderId ?? ''); setEditOrder(String(row.sortOrder));
  }

  function create(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    void run(async () => {
      if (kind === 'Folder') editFolder(await createFolder(chapterId, newName.trim(), newParent || null));
      else editMoment(await createMoment(chapterId, newName.trim(), newParent || null));
      setNewName('');
      await refresh();
      setNotice(kind + '가 생성되었습니다.');
    });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!selected || !editName.trim()) return;
    const sortOrder = Number(editOrder);
    if (!editOrder.trim() || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 2147483647) {
      setNotice('정렬 순서는 0 이상의 정수여야 합니다.'); return;
    }
    void run(async () => {
      if (selected.kind === 'Folder') {
        const row = folders.find(f => f.id === selected.id);
        if (!row) throw new Error('Folder를 다시 조회해 주세요.');
        const parentChanged = (row.parentFolderId ?? '') !== editParent;
        editFolder(await updateFolder(chapterId, selected.id, {
          name: editName.trim(), sortOrder, ...(parentChanged ? (editParent ? { parentFolderId: editParent } : { moveToRoot: true }) : {}),
        }));
      } else {
        const row = moments.find(m => m.id === selected.id);
        if (!row) throw new Error('Moment를 다시 조회해 주세요.');
        const parentChanged = (row.folderId ?? '') !== editParent;
        editMoment(await updateMoment(chapterId, selected.id, {
          title: editName.trim(), sortOrder, ...(parentChanged ? (editParent ? { folderId: editParent } : { moveToRoot: true }) : {}),
        }));
      }
      await refresh();
      setNotice(selected.kind + '가 수정되었습니다.');
    });
  }
  function remove() {
    if (!selected || !window.confirm('선택한 ' + selected.kind + '를 삭제하시겠습니까?')) return;
    void run(async () => {
      if (selected.kind === 'Folder') await deleteFolder(chapterId, selected.id);
      else await deleteMoment(chapterId, selected.id);
      setSelected(null); await refresh(); setNotice(selected.kind + '가 삭제되었습니다.');
    });
  }

  const selectedExists = selected && (selected.kind === 'Folder' ? byId.has(selected.id) : moments.some(m => m.id === selected.id));

  return <section className="sc-contents" aria-label="Folder 및 Moment 관리">
    <h2>Folder · Moment</h2>
    <form className="sc-detail" onSubmit={create}>
      <label htmlFor="sc-kind">새 항목</label>
      <select id="sc-kind" disabled={busy} value={kind} onChange={e => setKind(e.target.value as Kind)}>
        <option>Folder</option><option>Moment</option>
      </select>
      <label htmlFor="sc-new-child-name">{kind === 'Folder' ? '이름' : '제목'}</label>
      <input id="sc-new-child-name" required maxLength={100} disabled={busy} value={newName} onChange={e => setNewName(e.target.value)}/>
      <label htmlFor="sc-new-child-parent">위치</label>
      <select id="sc-new-child-parent" disabled={busy} value={newParent} onChange={e => setNewParent(e.target.value)}>
        <option value="">Chapter 직속</option>
        {folders.map(f => <option key={f.id} value={f.id}>{path(f.id)}</option>)}
      </select>
      <button type="submit" disabled={busy || !newName.trim()}>+ 생성</button>
    </form>
    <div className="sc-list">
      {!folders.length && !moments.length && <p className="sc-muted">아직 Folder 또는 Moment가 없습니다.</p>}
      {folders.map(f => <button key={'folder:' + f.id} disabled={busy} aria-current={selected?.kind === 'Folder' && selected.id === f.id ? 'page' : undefined}
        onClick={() => void run(async () => editFolder(await getFolder(chapterId, f.id)))}>
        <strong>Folder · {f.name}</strong><span className="sc-muted">{path(f.parentFolderId)} · 순서 {f.sortOrder}</span>
      </button>)}
      {moments.map(m => <button key={'moment:' + m.id} disabled={busy} aria-current={selected?.kind === 'Moment' && selected.id === m.id ? 'page' : undefined}
        onClick={() => void run(async () => editMoment(await getMoment(chapterId, m.id)))}>
        <strong>Moment · {m.title}</strong><span className="sc-muted">{path(m.folderId)} · 순서 {m.sortOrder}</span>
      </button>)}
    </div>
    {selected && selectedExists && <form className="sc-detail" onSubmit={save}>
      <h3>{selected.kind} 수정</h3>
      <label htmlFor="sc-child-name">{selected.kind === 'Folder' ? '이름' : '제목'}</label>
      <input id="sc-child-name" required maxLength={100} disabled={busy} value={editName} onChange={e => setEditName(e.target.value)}/>
      <label htmlFor="sc-child-parent">위치</label>
      <select id="sc-child-parent" disabled={busy} value={editParent} onChange={e => setEditParent(e.target.value)}>
        <option value="">Chapter 직속</option>
        {folders.filter(allowedParent).map(f => <option key={f.id} value={f.id}>{path(f.id)}</option>)}
      </select>
      <label htmlFor="sc-child-order">정렬 순서</label>
      <input id="sc-child-order" type="number" required min={0} max={2147483647} step={1} disabled={busy} value={editOrder} onChange={e => setEditOrder(e.target.value)}/>
      <div className="sc-actions"><button type="submit" disabled={busy || !editName.trim()}>저장</button>
        <button type="button" className="sc-danger" disabled={busy} onClick={remove}>삭제</button></div>
    </form>}
  </section>;
}
