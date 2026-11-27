import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import './styles.css';

registerSW({ immediate: true });

// Ask the browser not to evict saved progress (helps on iOS).
navigator.storage?.persist?.().catch(() => {});

render(<App />, document.getElementById('app')!);
