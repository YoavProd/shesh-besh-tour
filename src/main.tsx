import { render } from 'preact';
import { App } from './ui/App';
import { startAnalytics } from './analytics';
// Fonts are bundled with the app (no network needed), so they work offline.
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import './styles.css';
import './motion/signin.css';
import './motion/lobby.css';
import './motion/learn.css';
import './motion/review.css';
import './motion/game.css';
import './motion/board.css';
import './motion/history.css';
import './motion/settings.css';
import './motion/coach.css';
import './motion/table.css';
import './motion/desktop.css';
import './motion/mobile.css';

// Check for a new version on every launch/return to the app, and reload once it takes over,
// so players never keep seeing a stale offline copy.
if (import.meta.env.MODE !== 'native') {
  import('virtual:pwa-register').then(({ registerSW }) =>
    registerSW({
      immediate: true,
      onRegisteredSW(_url, reg) {
        if (!reg) return;
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}));
      },
    }),
  );
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
  }
}

// Ask the browser not to evict saved progress (helps on iOS).
navigator.storage?.persist?.().catch(() => {});

startAnalytics();
render(<App />, document.getElementById('app')!);
