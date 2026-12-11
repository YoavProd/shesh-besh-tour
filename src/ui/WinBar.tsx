/** A lean vertical bar on the board's left edge: your win chance, moving as the game swings. The last change flashes. */
export function WinBar({ now, prev, n }: { now: number; prev: number | null; n: number }) {
  const pct = Math.round(now * 100);
  const d = prev === null ? 0 : pct - Math.round(prev * 100);
  const label = `Your win chance ${pct}%${d ? `, ${d > 0 ? 'up' : 'down'} ${Math.abs(d)} points since your last turn` : ''}`;
  return (
    <div class="winbar" role="img" aria-label={label} title={label}>
      <div class="wb-fill" style={{ transform: `scaleY(${now})` }} />
      {prev !== null && d !== 0 && <div key={n} class={`wb-delta ${d > 0 ? 'up' : 'down'}`} style={{ bottom: `${Math.min(now, prev) * 100}%`, height: `${Math.abs(now - prev) * 100}%` }} />}
      <div class="wb-mid" />
    </div>
  );
}
