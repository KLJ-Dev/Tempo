import React from 'react';
import ReactDOM from 'react-dom/client';

// Separate page loads keep the grid and document editor styles and history isolated.
const workspace = new URLSearchParams(location.search).get('workspace');
if (workspace && ['grid', 'profile', 'login', 'settings'].includes(workspace)) {
  void import('./grid');
} else {
  void import('./hybrid/HybridWorkspace').then(({ default: HybridWorkspace }) => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode><HybridWorkspace /></React.StrictMode>,
    );
  });
}
