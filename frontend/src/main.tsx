import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme.css';
import { getCurrentUser, logoutUser } from './authApi';

// Account pages retain their independent styles; the document editor is the only workspace entry.
const workspace = new URLSearchParams(location.search).get('workspace');
if (workspace === 'main') {
  // 서버 세션 확인 후에만 계정별 브라우저 작업공간을 마운트한다.
  void getCurrentUser().then(async user => {
    if (!user) { location.replace('?workspace=login'); return; }
    const { default: HybridWorkspace } = await import('./hybrid/HybridWorkspace');
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode><HybridWorkspace accountEmail={user.email} onLogout={logoutUser} /></React.StrictMode>,
    );
  }).catch(() => location.replace('?workspace=login'));
} else if (workspace === 'chapters') {
  void import('./ServerChapters').then(({ default: ServerChapters }) => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode><ServerChapters /></React.StrictMode>,
    );
  });
} else if (workspace && ['profile', 'login', 'settings'].includes(workspace)) {
  void import('./grid');
} else {
  void import('./hybrid/HybridWorkspace').then(({ default: HybridWorkspace }) => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode><HybridWorkspace /></React.StrictMode>,
    );
  });
}

