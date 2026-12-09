import { useEffect, useRef, type ReactNode } from 'react';

/** A modal <dialog>: the browser traps focus, closes on Escape and returns focus to the opener. */
export function Dialog({ title, className, onClose, children }: { title: string; className: string; onClose: (by?: 'link') => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const from = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    d.querySelector<HTMLElement>('[data-first]')?.focus();
    document.documentElement.classList.add('dlg-open');
    return () => {
      document.documentElement.classList.remove('dlg-open');
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, []);
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the backdrop; Escape does the same
    <dialog ref={ref} className={`dlg ${className}`} aria-label={title} onClose={() => onClose()} onClick={(e) => { if ((e.target as Element).closest('a[href^="/"]')) onClose('link'); else if (e.target === ref.current) onClose(); }}>
      <div className="dlg-in">
        <button type="button" className="dlg-x" onClick={() => onClose()}>Close</button>
        {children}
      </div>
    </dialog>
  );
}
