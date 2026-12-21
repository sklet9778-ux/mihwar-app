import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import './ui/styles.css';
import App from './App';
import { initDb } from './db/db';
import { installSwAutoUpdate } from './pwa/swUpdate';

installSwAutoUpdate(registerSW);
const root = createRoot(document.getElementById('root')!);
initDb()
  .then(() => root.render(<StrictMode><App /></StrictMode>))
  .catch(() => { document.getElementById('root')!.textContent = 'Storage error / تعذّر فتح التخزين'; });
