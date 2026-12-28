import { useEffect, useRef, type ReactNode } from 'react';
import { PIXEL_ART, drawPixels } from '../game/pixels';

export const Coins = ({ n }: { n: number }) => (
  <span className={n < 0 ? 'coins debt' : 'coins'}>
    <i className="coin" aria-hidden="true" />
    {Math.round(n).toLocaleString('en-US')}
  </span>
);

export const Face = ({ sprite, size = 3 }: { sprite: number; size?: number }) => (
  <span
    className="face"
    aria-hidden="true"
    style={{
      width: 16 * size,
      height: 16 * size,
      backgroundImage: `url(./assets/characters/Office_Character_${sprite}.png)`,
      backgroundSize: `${48 * size}px ${64 * size}px`,
    }}
  />
);

export function ItemIcon({ id, sprite }: { id: string; sprite: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const art = PIXEL_ART[id];
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !art) return;
    ctx.clearRect(0, 0, 32, 32);
    drawPixels(ctx, id, (32 - art[0].length) / 2, (32 - art.length) / 2);
  }, [id, art]);
  if (sprite) return <span className="item-icon"><img src={`./assets/furniture/${sprite}.png`} alt="" /></span>;
  return <span className="item-icon"><canvas ref={ref} width={32} height={32} /></span>;
}

export const Meter = ({ value, color, label }: { value: number; color: string; label: string }) => (
  <div className="meter" role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <div style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
  </div>
);

export function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'modal wide' : 'modal'}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}
      onClick={(e) => { if (e.target === ref.current) onClose?.(); }}
    >
      <div className="modal-body">
        <header>
          <h2>{title}</h2>
          {onClose && <button className="plain" onClick={onClose}>Close</button>}
        </header>
        {children}
      </div>
    </dialog>
  );
}
