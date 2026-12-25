import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;

if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;

  // Muat ulang otomatis begitu service worker versi baru aktif mengambil alih
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;

    const checkUpdate = () => {
      if (document.visibilityState !== 'visible') return;
      void registration.update().catch(() => {
        // Abaikan error saat koneksi offline
      });
    };

    window.setInterval(checkUpdate, UPDATE_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', checkUpdate);
    window.addEventListener('online', () => {
      void registration.update().catch(() => {
        // Abaikan error sementara
      });
    });
  },
});

createRoot(document.getElementById('root')!).render(<App />);
