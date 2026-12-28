import { csrf } from './authApi';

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
      404: 'Chapter를 찾을 수 없습니다.', 409: '변경 충돌이 발생했습니다.',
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
