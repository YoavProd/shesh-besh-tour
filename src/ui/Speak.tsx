import { useEffect, useState } from 'preact/hooks';
import { IconSpeaker } from './icons';

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

/** A small speaker button that reads `text` aloud; tap again to stop. Hidden where the device has no speech. */
export function Speak({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  // Stop when the text changes (next step or question) or the screen goes away.
  useEffect(() => {
    setOn(false);
    return () => synth()?.cancel();
  }, [text]);
  const s = synth();
  if (!s) return null;
  const toggle = () => {
    s.cancel();
    if (on) return setOn(false);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.onend = u.onerror = () => setOn(false);
    setOn(true);
    s.speak(u);
  };
  return (
    <button class={`icon ls-speak${on ? ' on' : ''}`} aria-label={on ? 'Stop reading' : 'Read aloud'} aria-pressed={on} onClick={toggle}>
      <IconSpeaker size={18} />
    </button>
  );
}
