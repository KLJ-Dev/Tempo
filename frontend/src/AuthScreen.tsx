import { useState, type FormEvent } from 'react';
import { tempoLogo } from './Workspace';

export function AuthScreen({ onBack }: { onBack: () => void }) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [visible, setVisible] = useState(false);

  const switchMode = (next: boolean) => {
    setRegister(next);
    setPassword('');
    setConfirm('');
    setNotice('');
    setVisible(false);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (register && password !== confirm) {
      setNotice('비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    setPassword('');
    setConfirm('');
    setVisible(false);
    setNotice('인증 서버가 아직 연결되지 않았습니다. 계정이 생성되거나 로그인되지 않았습니다. 입력한 비밀번호는 저장하지 않았습니다.');
  };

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
                <input id="tp-auth-password" autoComplete={register ? 'new-password' : 'current-password'} type={visible ? 'text' : 'password'} required minLength={register ? 8 : 1} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} placeholder={register ? '8자 이상 (검증용 임시 기준)' : '비밀번호를 입력하세요'} />
                <button type="button" className="tp-password-toggle" onClick={() => setVisible(v => !v)} aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'} aria-pressed={visible} title={visible ? '비밀번호 숨기기' : '비밀번호 보기'}>
                  <span className={'tp-password-eye' + (visible ? ' is-visible' : '')} aria-hidden="true" />
                </button>
              </div>
            </div>
            {register ? <label>비밀번호 확인
              <input autoComplete="new-password" type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="비밀번호 다시 입력" />
            </label> : <button type="button" className="tp-auth-forgot" disabled title="비밀번호 재설정 연동 예정">비밀번호를 잊으셨나요?</button>}
            <button className="tp-primary tp-auth-submit" type="submit">{register ? '회원가입' : '로그인'}</button>
          </form>
          <div className="tp-social-label">또는</div>
          <div className="tp-social">
            <button type="button" disabled title="Google 로그인 연동 예정"><span className="tp-social-google" aria-hidden="true">G</span>Google로 계속하기</button>
            <button type="button" disabled title="카카오 로그인 연동 예정"><span className="tp-social-kakao" aria-hidden="true" />카카오로 계속하기</button>
          </div>
          <p className="tp-auth-switch">{register ? '이미 계정이 있으신가요?' : '계정이 없으신가요?'} <button type="button" onClick={() => switchMode(!register)}>{register ? '로그인' : '회원가입'}</button></p>
          <p className="tp-auth-notice" role="status">{notice || '로컬 UI 미리보기입니다. 실제 로그인 및 회원가입은 서버 연결 후 지원됩니다.'}</p>
          <button className="tp-guest" type="button" onClick={onBack}>인증 없이 로컬 미리보기로 돌아가기</button>
        </div>
      </main>
    </div>
  );
}
