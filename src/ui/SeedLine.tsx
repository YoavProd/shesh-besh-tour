import { useState } from 'preact/hooks';

/** The game's dice seed on one line, with a Copy button. */
export function SeedLine({ seed }: { seed: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(seed);
    } catch {
      const t = document.createElement('textarea'); // no async clipboard (insecure context, old webview)
      t.value = seed;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div class="seed-line">
      <span>Dice seed</span>
      <code data-testid="seed">{seed}</code>
      <button type="button" class="seed-copy" onClick={copy} aria-label="Copy dice seed">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
