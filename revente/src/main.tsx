import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { StoreProvider } from './lib/store';
import './styles.css';

registerSW({ immediate: true });

// Masque les bandeaux flottants ajoutés par l'hébergeur (ex. « Powered by Netlify »),
// qui recouvrent la barre d'onglets. Seuls les éléments fixes hors de l'app sont touchés.
const hideInjected = () => {
  for (const el of Array.from(document.body.children) as HTMLElement[]) {
    if (el.id === 'root' || ['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT'].includes(el.tagName)) continue;
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'absolute' || el.tagName.includes('-')) el.style.setProperty('display', 'none', 'important');
  }
};
new MutationObserver(hideInjected).observe(document.body, { childList: true });
hideInjected();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);
