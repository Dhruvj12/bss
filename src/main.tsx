// Must be first: this clears any data an earlier build left in the browser,
// and it has to happen before the stores below read from local storage.
import './services/firstRun';

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/globals.css';

// Apply persisted theme
const stored = localStorage.getItem('bss-app-store');
if (stored) {
  try {
    const parsed = JSON.parse(stored);
    if (parsed?.state?.theme === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch {}
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
