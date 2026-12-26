import type { CSSProperties } from "react";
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
 * The season drifting down over the flat pages: snow at Christmas, leaves at
 * Halloween, petals at Easter, gold flecks for New Year. Hover one and it stops
 * to say so. Left out for anyone who asks for less motion.
 */
export function SeasonalOverlay() {
  if (!season) return null;
  const count = season === "christmas" ? 40 : season === "newyear" ? 32 : 16;

  return (
    <div aria-hidden className={`seasonal seasonal-${season}`}>
      {Array.from({ length: count }, (_, i) => {
        const seconds = 14 + scatter(i, 0.7548) * 14;
        return (
          <span
            key={i}
            data-label={LABELS[season!]}
            // near the right edge the label opens leftwards, to stay on screen
            className={scatter(i, 0.618) > 0.5 ? "leftward" : undefined}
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
    </div>
  );
}
