import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme.css';

// Account pages retain their independent styles; the document editor is the only workspace entry.
const workspace = new URLSearchParams(location.search).get('workspace');
if (workspace === 'chapters') {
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

