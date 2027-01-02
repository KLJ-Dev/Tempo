import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme.css';
import './platform.css';
import { getCurrentUser, logoutUser } from './authApi';

// 모든 공개 진입점에서 서버 세션을 먼저 확인한다. 미리보기 데이터는 삭제하지 않는다.
async function startTempo() {
  const root = ReactDOM.createRoot(document.getElementById('root')!);
  root.render(<p role="status" style={{textAlign:'center', marginTop: '20vh'}}>로그인 상태 확인 중…</p>);
  const workspace = new URLSearchParams(location.search).get('workspace');
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // 서버 장애는 인증 성공으로 간주하지 않는다.
  }
  if (!user) {
    const { AuthScreen } = await import('./AuthScreen');
    root.render(<AuthScreen onBack={function backToLogin() { location.replace('?workspace=login'); }} />);
    return;
  }
  if (workspace === 'chapters') {
    const { default: ServerChapters } = await import('./ServerChapters');
    root.render(<React.StrictMode><ServerChapters /></React.StrictMode>);
    return;
  }
  if (workspace === 'login' || !workspace) history.replaceState(null, '', '?workspace=main');
  // 서버에 등록된 작업공간만 사용한다. 네트워크 오류는 빈 작업공간으로 처리하지 않는다.
  root.render(<p role="status" style={{textAlign:'center', marginTop:'20vh'}}>작업공간 불러오는 중…</p>);
  try {
    const { loadWorkspace } = await import('./hybrid/workspaceApi.js');
    const workspaceData = await loadWorkspace();
    const { default: HybridWorkspace } = await import('./hybrid/HybridWorkspace');
    root.render(<HybridWorkspace accountEmail={user.accountKey || user.email} onLogout={logoutUser} workspaceData={workspaceData} />);
  } catch {
    root.render(<main style={{textAlign:'center', padding:'20vh 20px'}}><p role="alert">작업공간을 불러오지 못했습니다.</p><button onClick={function retry() { location.reload(); }}>다시 시도</button></main>);
  }
}

void startTempo();
