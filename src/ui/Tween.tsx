import { useEffect, useRef, useState } from 'preact/hooks';

const fmtNum = (n: number) => Math.round(n).toLocaleString('en-US');

/** A number that counts to its new value and gives its box a little bump (gold up, red down). */
export function Tween({ value, format = fmtNum }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<'up' | 'down' | ''>('');
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    setDir(value > start ? 'up' : 'down');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    const ms = 700;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const v = start + (value - start) * (1 - Math.pow(1 - p, 3));
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    const off = setTimeout(() => setDir(''), ms + 200);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(off);
    };
  }, [value]);
  return <span class={`tween${dir ? ` bump-${dir}` : ''}`} key={dir ? `${dir}${value}` : 'idle'}>{format(shown)}</span>;
}
