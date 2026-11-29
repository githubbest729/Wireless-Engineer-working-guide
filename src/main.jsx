import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { UIProvider } from './components/ui.jsx';
import './styles.css';

// HashRouter keeps every route working under the GitHub Pages sub-path without a 404.html fallback.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <UIProvider>
        <App />
      </UIProvider>
    </HashRouter>
  </React.StrictMode>
);
