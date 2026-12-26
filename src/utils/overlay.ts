import { useEffect, useRef } from "react";

type OverlayEntry = { id: symbol; onEscape?: () => void };

const overlayStack: OverlayEntry[] = [];
let scrollLockCount = 0;
let savedBodyOverflow = "";
let keyListenerAttached = false;

function handleGlobalKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  // Only the top-most overlay reacts to Escape so stacked sheets close one at a time.
  for (let i = overlayStack.length - 1; i >= 0; i--) {
    const callback = overlayStack[i].onEscape;
    if (callback) {
      event.preventDefault();
      callback();
      return;
    }
  }
}

/**
 * Registers an open overlay (modal, drawer, sheet, mobile menu):
 * - locks page scrolling while any overlay is open (reference counted, so stacked overlays restore correctly)
 * - closes the top-most overlay on Escape
 */
export function useOverlay(active: boolean, onEscape?: () => void) {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!active || typeof document === "undefined") return;

    const entry: OverlayEntry = {
      id: Symbol("overlay"),
      onEscape: onEscapeRef.current ? () => onEscapeRef.current?.() : undefined,
    };
    overlayStack.push(entry);

    if (!keyListenerAttached) {
      window.addEventListener("keydown", handleGlobalKeyDown);
      keyListenerAttached = true;
    }

    if (scrollLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    scrollLockCount += 1;

    return () => {
      const index = overlayStack.indexOf(entry);
      if (index >= 0) overlayStack.splice(index, 1);

      if (overlayStack.length === 0 && keyListenerAttached) {
        window.removeEventListener("keydown", handleGlobalKeyDown);
        keyListenerAttached = false;
      }

      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [active]);
}
