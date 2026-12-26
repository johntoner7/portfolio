import { useEffect } from "react";

/** how long a tapped label stays up: there is no "hover away" on a touch screen */
const TAP_MS = 2500;

/** Puts a tapped label away after a moment, and any label when the page moves or Escape is pressed. */
export function useDismiss(open: boolean, tapped: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const timer = tapped ? window.setTimeout(close, TAP_MS) : undefined;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, tapped, close]);
}
