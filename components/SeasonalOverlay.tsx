import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useDismiss } from "@/hooks/useSeasonalLabel";
import { season, type Season } from "@/lib/season";

const LABELS: Record<Season, string> = {
  christmas: "Seasonal snow for Christmas",
  newyear: "Seasonal confetti for New Year",
  halloween: "Seasonal leaves for Halloween",
  easter: "Seasonal petals for Easter",
};

/** spread evenly but not in a row: the golden ratio's fractions */
const scatter = (i: number, turn: number) => (i * turn) % 1;

/**
 * How each kind moves: the seconds it takes to fall the screen, how far it
 * swings to either side, and how long one swing and one turn take. Each is a
 * [least, range] pair.
 */
const MOTION: Record<Season, Record<"fall" | "sway" | "swing" | "turn", [number, number]>> = {
  // slow and soft, wandering a little
  christmas: { fall: [16, 12], sway: [8, 18], swing: [2.5, 2.5], turn: [8, 4] },
  // wide rocking swoops, rolling over now and then
  halloween: { fall: [11, 8], sway: [30, 45], swing: [1.6, 1.2], turn: [3, 3] },
  // light enough to hang in the air and flutter
  easter: { fall: [17, 10], sway: [20, 35], swing: [1.8, 1.4], turn: [2, 2] },
  // quick, flipping end over end
  newyear: { fall: [8, 6], sway: [6, 16], swing: [0.9, 0.9], turn: [0.7, 1] },
};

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
  const held = useRef<Element | null>(null);
  const [at, setAt] = useState<{ x: number; y: number; tapped: boolean } | null>(null);

  const release = useCallback(() => {
    held.current?.classList.remove("held");
    held.current = null;
    setAt(null);
  }, []);
  useDismiss(at !== null, at?.tapped ?? false, release);

  useEffect(() => {
    const hold = (event: PointerEvent) => {
      const { clientX: x, clientY: y, target, pointerType } = event;
      const tapped = pointerType !== "mouse";
      // a finger moving is a scroll or a swipe; only a tap picks a flake
      if (tapped && event.type === "pointermove") return;
      const flake =
        target instanceof Element && isBackdrop(target)
          ? Array.from(field.current?.children ?? []).find((node) => {
              // the flake itself, which swings to either side of the span carrying it
              const box = node.firstElementChild!.getBoundingClientRect();
              // a flake is only a few pixels, so give the pointer more to catch
              return x > box.left - 6 && x < box.right + 6 && y > box.top - 6 && y < box.bottom + 6;
            })
          : undefined;
      if (!flake) return release();
      if (flake === held.current) return;
      release();
      held.current = flake;
      flake.classList.add("held");
      setAt({ x, y, tapped });
    };
    // a touch "leaves" as soon as the finger lifts, so only a mouse leaving counts
    const leave = (event: PointerEvent) => event.pointerType === "mouse" && release();
    window.addEventListener("pointermove", hold);
    window.addEventListener("pointerup", hold);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", hold);
      window.removeEventListener("pointerup", hold);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [release]);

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
  const count = season === "christmas" ? 60 : season === "newyear" ? 32 : 16;

  return (
    <div ref={field} aria-hidden className={`seasonal seasonal-${season}`}>
      {Array.from({ length: count }, (_, i) => {
        const near = scatter(i, 0.3247);
        const motion = MOTION[season!];
        const pick = ([least, range]: [number, number], turn: number) => least + scatter(i, turn) * range;
        // bigger reads as nearer, so it falls faster
        const seconds = motion.fall[0] + (1 - near) * motion.fall[1];
        const swing = pick(motion.swing, 0.2361);
        const turn = pick(motion.turn, 0.8832);
        return (
          <span
            key={i}
            style={
              {
                left: `${scatter(i, 0.618) * 100}%`,
                "--size": `${3 + near * 4}px`,
                "--sway": `${pick(motion.sway, 0.1459)}px`,
                "--swing": `${swing}s`,
                "--turn": `${turn}s`,
                // out of step with each other
                "--start": `${-scatter(i, 0.9271) * swing * 2}s`,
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
            // and under the pointer when there is no room above
            style={{ top: at.y < 48 ? at.y + 16 : at.y - 32, ...(at.x > window.innerWidth / 2 ? { right: window.innerWidth - at.x + 12 } : { left: at.x + 12 }) }}
          >
            {LABELS[season]}
          </p>,
          document.body,
        )}
    </div>
  );
}
