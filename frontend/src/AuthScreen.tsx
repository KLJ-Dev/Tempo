import { useEffect, useState, type FormEvent } from 'react';
import { getCurrentUser, loginUser, logoutUser, registerUser, type CurrentUser } from './authApi';
import { tempoLogo } from './Workspace';

export function AuthScreen({ onBack }: { onBack: () => void }) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(true);
  const [user, setUser] = useState<CurrentUser | null>(null);

  // 새로고침 후에도 서버가 반환하는 Session 인증 상태를 기준으로 화면을 표시한다.
  useEffect(() => {
    let active = true;
    getCurrentUser().then(current => {
      if (active) setUser(current);
    }).catch(() => {
      if (active) setNotice('인증 서버 연결을 확인해 주세요. 로컬 미리보기는 계속 사용할 수 있습니다.');
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, []);

  const switchMode = (next: boolean) => {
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
        setUser(await loginUser(email, password));
        setNotice('서버 로그인 및 세션 확인이 완료되었습니다.');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '인증 요청에 실패했습니다.');
    } finally {
      // 성공·실패에 관계없이 화면 메모리에 입력한 비밀번호를 지운다.
      setPassword('');
      setConfirm('');
      setVisible(false);
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    setNotice('');
    try {
      await logoutUser();
      setUser(null);
      setNotice('로그아웃되었습니다.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '로그아웃에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  // 서버 Chapter 작업공간과 기존 로컬 미리보기는 별도 데이터로 유지한다.
  if (user) return (
    <div className="tp-auth">
      <main className="tp-auth-main">
        <div className="tp-auth-form">
          <img className="tp-auth-logo" src={tempoLogo} alt="Tempo" />
          <h1>로그인 완료</h1>
          <p>{user.email}</p>
          <p className="tp-auth-notice" role="status">{notice || '서버 세션이 유지되고 있습니다.'}</p>
          <button className="tp-primary tp-auth-submit" type="button" disabled={busy} onClick={() => void logout()}>로그아웃</button>
          <p className="tp-auth-notice">서버 Chapter 작업공간을 이용할 수 있습니다. 기존 로컬 기록은 별도로 유지됩니다.</p>
          <button className="tp-primary tp-auth-submit" type="button" disabled={busy} onClick={() => location.assign('?workspace=chapters')}>서버 작업공간 열기</button>
          <button className="tp-guest" type="button" disabled={busy} onClick={onBack}>로컬 미리보기로 돌아가기</button>
        </div>
      </main>
    </div>
  );

  return (
    <div className="tp-auth">
      <main className="tp-auth-main">
        <div className="tp-auth-form">
          <img className="tp-auth-logo" src={tempoLogo} alt="Tempo" />
          <h1>{register ? '회원가입' : '로그인'}</h1>
          <form onSubmit={submit}>
            <label>이메일
              <input autoComplete="email" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
            </label>
            {register && <label>이름
              <input autoComplete="name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="표시 이름" />
            </label>}
            <div className="tp-auth-field">
              <label htmlFor="tp-auth-password">비밀번호</label>
              <div className="tp-password">
                <input id="tp-auth-password" autoComplete={register ? 'new-password' : 'current-password'} type={visible ? 'text' : 'password'} required minLength={register ? 8 : 1} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} placeholder={register ? '8자 이상' : '비밀번호를 입력하세요'} />
                <button type="button" className="tp-password-toggle" onClick={() => setVisible(v => !v)} aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'} aria-pressed={visible} title={visible ? '비밀번호 숨기기' : '비밀번호 보기'}>
                  <span className={'tp-password-eye' + (visible ? ' is-visible' : '')} aria-hidden="true" />
                </button>
              </div>
            </div>
            {register ? <label>비밀번호 확인
              <input autoComplete="new-password" type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="비밀번호 다시 입력" />
            </label> : <button type="button" className="tp-auth-forgot" disabled title="비밀번호 재설정 연동 예정">비밀번호를 잊으셨나요?</button>}
            <button className="tp-primary tp-auth-submit" type="submit" disabled={busy}>{busy ? '처리 중…' : register ? '회원가입' : '로그인'}</button>
          </form>
          <div className="tp-social-label">또는</div>
          <div className="tp-social">
            <button type="button" disabled title="Google 로그인 연동 예정"><span className="tp-social-google" aria-hidden="true">G</span>Google로 계속하기</button>
            <button type="button" disabled title="카카오 로그인 연동 예정"><span className="tp-social-kakao" aria-hidden="true" />카카오로 계속하기</button>
          </div>
          <p className="tp-auth-switch">{register ? '이미 계정이 있으신가요?' : '계정이 없으신가요?'} <button type="button" disabled={busy} onClick={() => switchMode(!register)}>{register ? '로그인' : '회원가입'}</button></p>
          <p className="tp-auth-notice" role="status">{notice || '로컬 Spring Boot 서버에서 회원가입 및 Session 로그인을 실습합니다.'}</p>
          <button className="tp-guest" type="button" onClick={onBack}>인증 없이 로컬 미리보기로 돌아가기</button>
        </div>
      </main>
    </div>
  );
}
