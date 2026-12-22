import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/readex-pro';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { applyLanguage } from './lib/language.ts';
import { watchForErrors } from './lib/report.ts';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';

watchForErrors();
applyLanguage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
