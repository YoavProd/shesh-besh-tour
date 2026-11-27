import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import './styles.css';

// Check for a new version on every launch/return to the app, and reload once it takes over,
// so players never keep seeing a stale offline copy.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}));
  },
});
if (navigator.serviceWorker?.controller) {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
}

// Ask the browser not to evict saved progress (helps on iOS).
navigator.storage?.persist?.().catch(() => {});

render(<App />, document.getElementById('app')!);
