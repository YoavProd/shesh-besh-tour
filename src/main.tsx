import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { GameScreen } from './ui/GameScreen';
import './styles.css';

registerSW({ immediate: true });

// Ask the browser not to evict saved games (helps on iOS).
navigator.storage?.persist?.().catch(() => {});

render(<GameScreen />, document.getElementById('app')!);
