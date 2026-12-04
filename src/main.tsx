import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { UpdatePrompt } from './components/UpdatePrompt';
import { catalog } from './data/catalog';
import { AppStorage, detectLocalStorage } from './infrastructure/storage';
import { AppProvider } from './state/AppContext';
import '@fontsource-variable/inter';
import './styles/global.css';

const storage = new AppStorage(detectLocalStorage());
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <AppProvider catalog={catalog} storage={storage} browserLanguages={navigator.languages}>
      <App updatePrompt={<UpdatePrompt />} />
    </AppProvider>
  </StrictMode>,
);
