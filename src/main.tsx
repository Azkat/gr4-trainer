import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { OfflineProvider } from './offline/offline';
import { ProgressProvider } from './store/progress';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OfflineProvider>
      <ProgressProvider>
        <App />
      </ProgressProvider>
    </OfflineProvider>
  </StrictMode>,
);
