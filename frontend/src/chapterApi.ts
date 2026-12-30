import { csrf } from './authApi.ts';

export type Chapter = {
  id: string; name: string; sortOrder: number; createdAt: string; updatedAt: string;
};

export class ChapterApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

// 동일 출처 세션 쿠키와 기존 CSRF 토큰 발급 API를 재사용한다.
async function request(path: string, method = 'GET', body?: object): Promise<Response> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    const token = await csrf();
    headers[token.headerName] = token.token;
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch('/api/chapters' + path, {
    method, headers, credentials: 'same-origin', cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const messages: Record<number, string> = {
      400: '입력값을 확인해 주세요.', 401: '로그인 세션이 만료되었습니다.',
      403: '보안 검증에 실패했습니다. 다시 로그인해 주세요.',
      404: '작업공간 항목을 찾을 수 없습니다.', 409: '하위 항목이 존재하거나 변경 충돌이 발생했습니다.',
    };
    throw new ChapterApiError(response.status, messages[response.status] || 'Chapter 서버 요청에 실패했습니다.');
  }
  return response;
}

function chapter(value: unknown): Chapter {
  if (!value || typeof value !== 'object') throw new Error('Chapter 응답 형식 오류');
  const v = value as Partial<Chapter>;
  if (typeof v.id !== 'string' || typeof v.name !== 'string' ||
      typeof v.sortOrder !== 'number' || !Number.isInteger(v.sortOrder) ||
      typeof v.createdAt !== 'string' || typeof v.updatedAt !== 'string') {
    throw new Error('Chapter 응답 형식 오류');
  }
  return v as Chapter;
}

async function json(response: Response): Promise<unknown> {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Chapter 서버 응답을 확인할 수 없습니다.');
  }
  return response.json();
}

export async function listChapters(): Promise<Chapter[]> {
  const value = await json(await request(''));
  if (!Array.isArray(value)) throw new Error('Chapter 목록 응답 형식 오류');
  return value.map(chapter);
}
export async function getChapter(id: string): Promise<Chapter> {
  return chapter(await json(await request('/' + encodeURIComponent(id))));
}
export async function createChapter(name: string): Promise<Chapter> {
  return chapter(await json(await request('', 'POST', { name })));
}
export async function updateChapter(id: string, changes: { name?: string; sortOrder?: number }): Promise<Chapter> {
  return chapter(await json(await request('/' + encodeURIComponent(id), 'PATCH', changes)));
}
export async function deleteChapter(id: string): Promise<void> {
  const response = await request('/' + encodeURIComponent(id), 'DELETE');
  if (response.status !== 204) throw new Error('삭제 응답을 확인할 수 없습니다.');
}

// Folder/Moment 역시 Chapter 소유권 경계 아래의 동일 출처 API를 사용한다.
export type Folder = Chapter & { chapterId: string; parentFolderId: string | null };
export type Moment = Omit<Chapter, 'name'> & { chapterId: string; folderId: string | null; title: string };
type ChildKind = 'folders' | 'moments';
function childPath(chapterId: string, kind: ChildKind, id?: string) {
  return '/' + encodeURIComponent(chapterId) + '/' + kind + (id ? '/' + encodeURIComponent(id) : '');
}
function child(value: unknown, kind: 'folders', chapterId: string): Folder;
function child(value: unknown, kind: 'moments', chapterId: string): Moment;
function child(value: unknown, kind: ChildKind, chapterId: string): Folder | Moment {
  if (!value || typeof value !== 'object') throw new Error('항목 응답 형식 오류');
  const v = value as Record<string, unknown>;
  const parent = kind === 'folders' ? v.parentFolderId : v.folderId;
  if (v.chapterId !== chapterId || (parent !== null && typeof parent !== 'string')) {
    throw new Error('항목 소속 응답 형식 오류');
  }
  if (kind === 'folders') {
    return { ...chapter(v), chapterId, parentFolderId: parent };
  }
  const { name: title, ...properties } = chapter({ ...v, name: v.title });
  return { ...properties, chapterId, folderId: parent, title };
}
export async function listFolders(chapterId: string): Promise<Folder[]> {
  const value = await json(await request(childPath(chapterId, 'folders')));
  if (!Array.isArray(value)) throw new Error('Folder 목록 응답 형식 오류');
  return value.map(v => child(v, 'folders', chapterId));
}
export async function listMoments(chapterId: string): Promise<Moment[]> {
  const value = await json(await request(childPath(chapterId, 'moments')));
  if (!Array.isArray(value)) throw new Error('Moment 목록 응답 형식 오류');
  return value.map(v => child(v, 'moments', chapterId));
}
export async function getFolder(chapterId: string, id: string) {
  return child(await json(await request(childPath(chapterId, 'folders', id))), 'folders', chapterId);
}
export async function getMoment(chapterId: string, id: string) {
  return child(await json(await request(childPath(chapterId, 'moments', id))), 'moments', chapterId);
}
export async function createFolder(chapterId: string, name: string, parentFolderId: string | null) {
  return child(await json(await request(childPath(chapterId, 'folders'), 'POST', { name, parentFolderId })), 'folders', chapterId);
}
export async function createMoment(chapterId: string, title: string, folderId: string | null) {
  return child(await json(await request(childPath(chapterId, 'moments'), 'POST', { title, folderId })), 'moments', chapterId);
}
export async function updateFolder(chapterId: string, id: string, changes: { name?: string; sortOrder?: number; parentFolderId?: string; moveToRoot?: boolean }) {
  return child(await json(await request(childPath(chapterId, 'folders', id), 'PATCH', changes)), 'folders', chapterId);
}
export async function updateMoment(chapterId: string, id: string, changes: { title?: string; sortOrder?: number; folderId?: string; moveToRoot?: boolean }) {
  return child(await json(await request(childPath(chapterId, 'moments', id), 'PATCH', changes)), 'moments', chapterId);
}
export async function deleteFolder(chapterId: string, id: string) {
  if ((await request(childPath(chapterId, 'folders', id), 'DELETE')).status !== 204) throw new Error('Folder 삭제 응답 오류');
}
export async function deleteMoment(chapterId: string, id: string) {
  if ((await request(childPath(chapterId, 'moments', id), 'DELETE')).status !== 204) throw new Error('Moment 삭제 응답 오류');
}
