import { useLayoutEffect, useRef, type ReactNode } from 'react';
import Glyph from './Glyph';

// WebKit may skip buttons on Tab. For button-only pickers explicitly
// traverse enabled actions in DOM order, including reverse wrap. Other
// dialogs (text inputs, media, etc.) retain the native focus behavior.
export default function Sheet({
  title,
  children,
  onClose,
  actionKeys = false,
  closeLabel = '关闭',
  className = '',
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  actionKeys?: boolean;
  closeLabel?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement;
    dialog.showModal();
    if (actionKeys) dialog.querySelector<HTMLButtonElement>('header button')?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (actionKeys && previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [actionKeys]);
  return (
    <dialog
      ref={ref}
      className={("oz-sheet "+className).trim()}
      aria-label={title}
      onKeyDown={(e) => {
        if (!actionKeys || e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
        const buttons = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>('button:enabled, a[href], details > summary'),
        ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length);
        if (!buttons.length) return;
        e.preventDefault();
        const index = buttons.indexOf(document.activeElement as HTMLElement);
        const next =
          index === -1
            ? e.shiftKey
              ? buttons.length - 1
              : 0
            : (index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        backdrop.current = e.target === ref.current;
      }}
      onClick={(e) => {
        if (backdrop.current && e.target === ref.current) onClose();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button className="oz-icon" aria-label={closeLabel} onClick={onClose}>
            <Glyph name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
