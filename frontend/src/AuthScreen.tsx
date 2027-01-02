import { useEffect, useState, type FormEvent } from 'react';
import { getCurrentUser, loginUser, registerUser, getSocialProviders, LoginRejectedError, type SocialProviders } from './authApi';
import { tempoLogo } from './Workspace';

export function AuthScreen(_props: { onBack: () => void }) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [loginFailure, setLoginFailure] = useState('');
  const [credentialsRejected, setCredentialsRejected] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(true);
  const [providers, setProviders] = useState<SocialProviders>({ google: false, naver: false, kakao: false });

  // 새로고침 후에도 서버가 반환하는 Session 인증 상태를 기준으로 화면을 표시한다.
  useEffect(() => {
    let active = true;
    getCurrentUser().then(current => {
      if (active && current) location.replace('?workspace=main');
    }).catch(() => {
      if (active) setNotice('인증 서버 연결을 확인해 주세요.');
    }).finally(() => {
      if (active) setBusy(false);
    });
    async function loadProviders() {
      try {
        const result = await getSocialProviders();
        if (active) setProviders(result);
      } catch {
        // 미설정이나 연결 실패 시에는 소셜 로그인 버튼을 활성화하지 않는다.
      }
    }
    void loadProviders();
    if (new URLSearchParams(location.search).get('socialError') === '1') {
      setNotice('소셜 로그인을 완료하지 못했습니다. 다시 시도해 주세요.');
    }
    return function cleanup() { active = false; };
  }, []);

  // 사용자 재입력/재시도/화면 전환 때만 이전 로그인 오류를 해제한다.
  function clearLoginFailure() {
    setLoginFailure('');
    setCredentialsRejected(false);
  }

  const switchMode = (next: boolean) => {
    clearLoginFailure();
    setRegister(next);
    setPassword('');
    setConfirm('');
    setNotice('');
    setVisible(false);
  };
  // 브라우저의 폼 제출 → authApi.ts → Spring AuthController 순서로 호출된다.
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearLoginFailure();
    if (register && password !== confirm) {
      setNotice('비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setNotice('비밀번호는 UTF-8 기준 72바이트 이하로 입력해 주세요.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      if (register) {
        await registerUser(email, password, name);
        switchMode(false);
        setNotice('회원가입되었습니다. 등록한 이메일로 로그인해 주세요.');
      } else {
        await loginUser(email, password);
        location.replace('?workspace=main');
      }
    } catch (error) {
      if (register) {
        setNotice(error instanceof Error ? error.message : '인증 요청에 실패했습니다.');
      } else if (error instanceof LoginRejectedError) {
        setCredentialsRejected(true);
        setLoginFailure('로그인에 실패했습니다. 이메일 또는 비밀번호를 확인해 주세요.');
      } else {
        // 통신/보안/세션 오류는 입력 오류와 구별하고 원시 네트워크 오류는 노출하지 않는다.
        let message: string = '인증 서버 연결을 확인해 주세요.';
        if (error instanceof Error && !(error instanceof TypeError)) {
          message = error.message;
        }
        setLoginFailure('로그인에 실패했습니다. ' + message);
      }
    } finally {
      // 성공·실패에 관계없이 화면 메모리에 입력한 비밀번호를 지운다.
      setPassword('');
      setConfirm('');
      setVisible(false);
      setBusy(false);
    }
  };


  let failureDescription: string | undefined;
  if (loginFailure) {
    failureDescription = 'tp-login-failure';
  }

  return (
    <div className="tp-auth">
      <main className="tp-auth-main">
        <div className="tp-auth-form">
          <img className="tp-auth-logo" src={tempoLogo} alt="Tempo" />
          <h1>{register ? '회원가입' : '로그인'}</h1>
          <form onSubmit={submit}>
            <label>이메일
              <input autoComplete="email" type="email" required maxLength={254} value={email} onChange={function changeEmail(e) { setEmail(e.target.value); clearLoginFailure(); }} aria-invalid={credentialsRejected} aria-describedby={failureDescription} placeholder="name@example.com" />
            </label>
            {register && <label>이름
              <input autoComplete="name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="표시 이름" />
            </label>}
            <div className="tp-auth-field">
              <label htmlFor="tp-auth-password">비밀번호</label>
              <div className="tp-password">
                <input id="tp-auth-password" autoComplete={register ? 'new-password' : 'current-password'} type={visible ? 'text' : 'password'} required minLength={register ? 8 : 1} maxLength={128} value={password} onChange={function changePassword(e) { setPassword(e.target.value); clearLoginFailure(); }} aria-invalid={credentialsRejected} aria-describedby={failureDescription} placeholder={register ? '8자 이상' : '비밀번호를 입력하세요'} />
                <button type="button" className="tp-password-toggle" onClick={() => setVisible(v => !v)} aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'} aria-pressed={visible} title={visible ? '비밀번호 숨기기' : '비밀번호 보기'}>
                  <span className={'tp-password-eye' + (visible ? ' is-visible' : '')} aria-hidden="true" />
                </button>
              </div>
            </div>
            {register ? <label>비밀번호 확인
              <input autoComplete="new-password" type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="비밀번호 다시 입력" />
            </label> : <button type="button" className="tp-auth-forgot" disabled title="비밀번호 재설정 연동 예정">비밀번호를 잊으셨나요?</button>}
            <button className="tp-primary tp-auth-submit" type="submit" disabled={busy}>{busy ? '처리 중…' : register ? '회원가입' : '로그인'}</button>
            {loginFailure && <p id="tp-login-failure" className="tp-login-failure" role="alert">{loginFailure}</p>}
          </form>
          <div className="tp-social-label">간편 로그인</div>
          <div className="tp-social">
            <button type="button" className="tp-google-button" disabled={busy || !providers.google} title="Google 로그인" aria-label="Google 로그인" onClick={function googleLogin() { location.assign('/oauth2/authorization/google'); }}><span className="tp-social-google" aria-hidden="true">G</span></button>
            <button type="button" className="tp-naver-button" disabled={busy || !providers.naver} title="네이버 로그인" aria-label="네이버 로그인" onClick={function naverLogin() { location.assign('/oauth2/authorization/naver'); }}><span aria-hidden="true">N</span></button>
            <button type="button" className="tp-kakao-button" disabled={busy || !providers.kakao} title="카카오 로그인" aria-label="카카오 로그인" onClick={function kakaoLogin() { location.assign('/oauth2/authorization/kakao'); }}><span className="tp-social-kakao" aria-hidden="true" /></button>
          </div>
          <p className="tp-auth-switch">{register ? '이미 계정이 있으신가요?' : '계정이 없으신가요?'} <button type="button" disabled={busy} onClick={() => switchMode(!register)}>{register ? '로그인' : '회원가입'}</button></p>
          {notice && <p className="tp-auth-notice" role="status">{notice}</p>}
          {!providers.google && !providers.naver && !providers.kakao && <p className="tp-auth-notice">소셜 로그인은 운영 설정이 완료되면 사용할 수 있습니다.</p>}
        </div>
      </main>
    </div>
  );
}
