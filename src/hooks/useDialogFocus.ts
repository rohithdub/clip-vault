import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
  );
}

/**
 * Manages accessible dialog focus lifecycle (AUD-08):
 * - Captures the invoking element on open and restores focus on close.
 * - Moves focus into the dialog if focus is outside it.
 * - Traps Tab / Shift+Tab within visible focusable elements.
 * - Suspends trapping when another dialog stacks above this one.
 */
export function useDialogFocus(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
  suspended = false,
): void {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasActiveRef = useRef(false);

  // Track open/close transitions for initial focus & focus restoration
  useEffect(() => {
    if (active && !wasActiveRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      wasActiveRef.current = true;

      const frame = window.requestAnimationFrame(() => {
        const container = containerRef.current;
        if (!container || suspended) return;
        if (container.contains(document.activeElement)) return;
        const focusables = getFocusableElements(container);
        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          container.focus();
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }

    if (!active && wasActiveRef.current) {
      wasActiveRef.current = false;
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        window.requestAnimationFrame(() => {
          target.focus();
        });
      }
    }
  }, [active, containerRef, suspended]);

  // Trap Tab / Shift+Tab while this dialog is active and topmost
  useEffect(() => {
    if (!active || suspended) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const container = containerRef.current;
      if (!container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;

      if (e.shiftKey) {
        if (current === first || !container.contains(current)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (current === last || !container.contains(current)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, suspended, containerRef]);
}
