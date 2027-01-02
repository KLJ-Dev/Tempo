// 로그인/회원가입 통신 규격(DTO)과 HTTP 요청을 화면에서 분리한다.
// 개발 서버의 /api 프록시를 통해 동일 출처 요청으로 Session 쿠키를 주고받는다.
export type CurrentUser = { email: string; accountKey?: string };
export type SocialProviders = { google: boolean; naver: boolean; kakao: boolean };
type CsrfResponse = { token: string; headerName: string };

// 로그인 POST의 인증 거부만 입력창 오류로 구분한다. 서버/CSRF 장애와 혼동하지 않는다.
export class LoginRejectedError extends Error {
  constructor() {
    super('이메일 또는 비밀번호를 확인해 주세요.');
    this.name = 'LoginRejectedError';
  }
}

async function checked(response: Response): Promise<Response> {
  if (!response.ok) {
    if (response.status === 401) throw new Error('이메일 또는 비밀번호를 확인해 주세요.');
    if (response.status === 403) throw new Error('보안 검증에 실패했습니다. 다시 시도해 주세요.');
    if (response.status === 400 || response.status === 409) throw new Error('입력 정보 또는 이메일 중복 여부를 확인해 주세요.');
    throw new Error('인증 서버를 사용할 수 없습니다. 백엔드 실행 상태를 확인해 주세요.');
  }
  return response;
}

async function json(response: Response): Promise<unknown> {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('인증 서버 응답을 확인할 수 없습니다.');
  }
  return response.json();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// 로그인/로그아웃 시 이전 토큰이 폐기되므로 매 POST 직전에 새 토큰을 조회한다.
export async function csrf(): Promise<CsrfResponse> {
  const value = await json(await checked(await fetch('/api/auth/csrf', {
    credentials: 'same-origin', cache: 'no-store',
  })));
  if (!isRecord(value) || typeof value.token !== 'string' || typeof value.headerName !== 'string') {
    throw new Error('보안 토큰을 받지 못했습니다.');
  }
  return { token: value.token, headerName: value.headerName };
}

// 비밀번호는 요청 본문에만 넣고 localStorage, sessionStorage 또는 로그에 저장하지 않는다.
async function post(path: string, body?: object): Promise<Response> {
  const token = await csrf();
  const response: Response = await fetch('/api/auth/' + path, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', [token.headerName]: token.token },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (path === 'login' && response.status === 401) {
    throw new LoginRejectedError();
  }
  return checked(response);
}

export async function registerUser(email: string, password: string, displayName: string): Promise<void> {
  const response = await post('register', { email, password, displayName });
  const value = await json(response);
  if (response.status !== 201 || !isRecord(value) || typeof value.id !== 'string') {
    throw new Error('회원가입 완료 응답을 확인하지 못했습니다.');
  }
}

export async function loginUser(email: string, password: string): Promise<CurrentUser> {
  const response = await post('login', { email, password });
  if (response.status !== 204) throw new Error('로그인 완료 응답을 확인하지 못했습니다.');
  // 성공 응답만 믿지 않고 실제 Session 쿠키로 /me를 다시 조회한다.
  const user = await getCurrentUser();
  if (!user) throw new Error('로그인 세션을 확인하지 못했습니다.');
  return user;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
  if (response.status === 401) return null;
  const value = await json(await checked(response));
  if (!isRecord(value)) throw new Error('회원 정보를 확인할 수 없습니다.');
  if (typeof value.email === 'string' && value.email.length > 0) return { email: value.email };
  // 소셜 계정은 이메일을 수집하지 않으므로 안정적인 사용자 UUID로 브라우저 작업공간을 분리한다.
  if (typeof value.id === 'string' && value.email === null) {
    return { email: typeof value.displayName === 'string' ? value.displayName : '소셜 계정', accountKey: 'social:' + value.id };
  }
  throw new Error('회원 정보를 확인할 수 없습니다.');
}

export async function logoutUser(): Promise<void> {
  const response = await post('logout');
  if (response.status !== 204 || await getCurrentUser()) {
    throw new Error('로그아웃 완료를 확인하지 못했습니다.');
  }
}

export async function getSocialProviders(): Promise<SocialProviders> {
  const value = await json(await checked(await fetch('/api/auth/providers', {
    credentials: 'same-origin', cache: 'no-store',
  })));
  if (!isRecord(value)) throw new Error('소셜 인증 설정을 확인하지 못했습니다.');
  return { google: value.google === true, naver: value.naver === true, kakao: value.kakao === true };
}
