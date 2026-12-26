import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { season, type Season } from "@/lib/season";

const LABELS: Record<Season, string> = {
  christmas: "Seasonal snow for Christmas",
  newyear: "Seasonal confetti for New Year",
  halloween: "Seasonal leaves for Halloween",
  easter: "Seasonal petals for Easter",
};

/** spread evenly but not in a row: the golden ratio's fractions */
const scatter = (i: number, turn: number) => (i * turn) % 1;

/** true where the pointer is over the page's backdrop, with no content in the way */
function isBackdrop(target: Element) {
  if (target.closest("a, button, input, img, svg, canvas, header, [role=img]")) return false;
  if (Array.from(target.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) return false;
  for (let node: Element | null = target; node && !node.matches(".home-bg, [data-backdrop], body, html"); node = node.parentElement) {
    if (getComputedStyle(node).backgroundColor !== "rgba(0, 0, 0, 0)") return false;
  }
  return true;
}

/**
 * Stops the flake under the pointer and says where its label goes. The flakes
 * sit behind the page, so they are found by position and never take a click.
 */
function useHeldFlake() {
  const field = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let held: Element | null = null;
    const hold = (event: PointerEvent) => {
      const { clientX: x, clientY: y, target } = event;
      const flake =
        target instanceof Element && isBackdrop(target)
          ? Array.from(field.current?.children ?? []).find((node) => {
              const box = node.getBoundingClientRect();
              // a flake is only a few pixels, so give the pointer more to catch
              return x > box.left - 6 && x < box.right + 6 && y > box.top - 6 && y < box.bottom + 6;
            })
          : undefined;
      if (flake === (held ?? undefined)) return;
      held?.classList.remove("held");
      held = flake ?? null;
      held?.classList.add("held");
      setAt(held ? { x, y } : null);
    };
    window.addEventListener("pointermove", hold);
    window.addEventListener("pointerdown", hold);
    return () => {
      window.removeEventListener("pointermove", hold);
      window.removeEventListener("pointerdown", hold);
    };
  }, []);

  return { field, at };
}

/**
 * The season drifting down over the flat pages: snow at Christmas, leaves at
 * Halloween, petals at Easter, gold flecks for New Year. It falls behind the
 * page's content; hover one in a gap and it stops to say so. Left out for anyone who asks for less motion.
 */
export function SeasonalOverlay() {
  const { field, at } = useHeldFlake();
  if (!season) return null;
  const count = season === "christmas" ? 40 : season === "newyear" ? 32 : 16;

  return (
    <div ref={field} aria-hidden className={`seasonal seasonal-${season}`}>
      {Array.from({ length: count }, (_, i) => {
        const seconds = 14 + scatter(i, 0.7548) * 14;
        return (
          <span
            key={i}
            style={
              {
                left: `${scatter(i, 0.618) * 100}%`,
                "--size": `${3 + scatter(i, 0.3247) * 4}px`,
                "--drift": `${(scatter(i, 0.5698) - 0.5) * 120}px`,
                "--fade": 0.35 + scatter(i, 0.8191) * 0.4,
                animationDuration: `${seconds}s`,
                // negative, so the air is already full when the page opens
                animationDelay: `${-scatter(i, 0.4302) * seconds}s`,
              } as CSSProperties
            }
          >
            <i />
          </span>
        );
      })}
      {at &&
        createPortal(
          <p
            className="pointer-events-none fixed z-50 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs leading-none text-page"
            // near the right edge it opens leftwards, to stay on screen
            style={{ top: at.y - 12, ...(at.x > window.innerWidth / 2 ? { right: window.innerWidth - at.x + 12 } : { left: at.x + 12 }) }}
          >
            {LABELS[season]}
          </p>,
          document.body,
        )}
    </div>
  );
}
