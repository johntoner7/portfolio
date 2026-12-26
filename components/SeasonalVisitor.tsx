import { useCallback, useState, type ReactNode } from "react";
import { useDismiss } from "@/hooks/useSeasonalLabel";
import { season, type Season } from "@/lib/season";

type Spot = "name" | "map" | "footer";

/** a drawing for each spot, and what it says when hovered, tapped or focused */
const VISITORS: Record<Season, Record<Spot, [label: string, drawing: ReactNode]>> = {
  christmas: {
    name: [
      "Seasonal: a Santa hat for Christmas",
      <>
        <path d="M7 30C9 16 17 7 27 7c6 0 9 5 9 11-3-3-6-3-8-1l3 13z" fill="#b8302a" />
        <rect x="4" y="28" width="31" height="8" rx="4" fill="#f4f1ea" stroke="#cfc8ba" />
        <circle cx="35" cy="20" r="4.5" fill="#f4f1ea" stroke="#cfc8ba" />
      </>,
    ],
    map: [
      "Seasonal: a robin, visiting for Christmas",
      <>
        <path d="M6 22c0-8 6-14 14-14 7 0 12 5 12 12 0 8-6 12-13 12-6 0-10-3-13-10z" fill="#7a5a40" />
        <path d="M20 17c6-3 12 0 12 4 0 7-5 10-11 10-3-4-4-10-1-14z" fill="#d8572e" />
        <path d="M31 14l7 2-7 3z" fill="#d9a93a" />
        <circle cx="25" cy="14" r="1.8" fill="#1c1914" />
        <path d="M16 32v5M22 32v5M6 22L1 17" stroke="#7a5a40" strokeWidth="2" strokeLinecap="round" />
      </>,
    ],
    footer: [
      "Seasonal: a snowman for Christmas",
      <>
        <circle cx="20" cy="29" r="10" fill="#f4f1ea" stroke="#a9a294" />
        <circle cx="20" cy="14" r="7" fill="#f4f1ea" stroke="#a9a294" />
        <path d="M13 19h14v3H13z" fill="#b8302a" />
        <path d="M13 8h14M16 8V2h8v6" stroke="#4a463f" strokeWidth="2.5" fill="#4a463f" />
        <circle cx="17.5" cy="13" r="1.2" fill="#1c1914" />
        <circle cx="22.5" cy="13" r="1.2" fill="#1c1914" />
        <path d="M20 15l7 1.5-7 1.5z" fill="#e07b28" />
      </>,
    ],
  },
  newyear: {
    name: [
      "Seasonal: a party hat for New Year",
      <>
        <path d="M8 35L20 6l12 29z" fill="#4a7fc4" />
        <path d="M13 23l14 2M10 30l18 3" stroke="#d9a93a" strokeWidth="3" />
        <circle cx="20" cy="6" r="4" fill="#d9a93a" />
      </>,
    ],
    map: [
      "Seasonal: a firework for New Year",
      <path
        d="M20 3v10M20 27v10M3 20h10M27 20h10M8 8l7 7M25 25l7 7M32 8l-7 7M15 25l-7 7"
        stroke="#d9a93a"
        strokeWidth="2.5"
        strokeLinecap="round"
      />,
    ],
    footer: [
      "Seasonal: a toast to the New Year",
      <>
        <path d="M13 6h14l-2 13c-1 4-9 4-10 0z" fill="#e8c46a" stroke="#a9a294" />
        <path d="M20 22v12M13 35h14" stroke="#a9a294" strokeWidth="2.5" strokeLinecap="round" />
      </>,
    ],
  },
  halloween: {
    name: [
      "Seasonal: a witch's hat for Halloween",
      <>
        <path d="M11 31L19 9l12-5-4 9 3 18z" fill="#3b2a52" />
        <ellipse cx="20" cy="32" rx="18" ry="4.5" fill="#3b2a52" />
        <path d="M13 26h16l1 4H11z" fill="#d0752a" />
      </>,
    ],
    map: [
      "Seasonal: a bat, out for Halloween",
      <path
        d="M20 16l3-4v5c4-5 10-7 16-5-3 2-4 6-4 10-3-3-6-3-8 0-2-3-5-2-7 3-2-5-5-6-7-3-2-3-5-3-8 0 0-4-1-8-4-10 6-2 12 0 16 5v-5z"
        fill="#6f4a9c"
      />,
    ],
    footer: [
      "Seasonal: a pumpkin for Halloween",
      <>
        <path d="M20 12c0-5 2-7 5-8" stroke="#5d6b32" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse cx="20" cy="24" rx="16" ry="13" fill="#d8681c" />
        <path d="M11 22l3-5 3 5zM23 22l3-5 3 5zM10 27c6 8 14 8 20 0-6 3-14 3-20 0z" fill="#3a2410" />
      </>,
    ],
  },
  easter: {
    name: [
      "Seasonal: bunny ears for Easter",
      <>
        <ellipse cx="13" cy="21" rx="6" ry="17" fill="#e8e2d4" stroke="#a9a294" transform="rotate(-14 13 21)" />
        <ellipse cx="13" cy="21" rx="2.5" ry="12" fill="#e9a3bd" transform="rotate(-14 13 21)" />
        <ellipse cx="28" cy="21" rx="6" ry="17" fill="#e8e2d4" stroke="#a9a294" transform="rotate(14 28 21)" />
        <ellipse cx="28" cy="21" rx="2.5" ry="12" fill="#e9a3bd" transform="rotate(14 28 21)" />
      </>,
    ],
    map: [
      "Seasonal: a chick, hatched for Easter",
      <>
        <circle cx="19" cy="25" r="11" fill="#f0c53c" />
        <circle cx="22" cy="13" r="8" fill="#f0c53c" />
        <path d="M29 11l7 3-7 3z" fill="#e07b28" />
        <circle cx="24" cy="11" r="1.6" fill="#1c1914" />
        <path d="M16 36v3M23 36v3" stroke="#e07b28" strokeWidth="2.5" strokeLinecap="round" />
      </>,
    ],
    footer: [
      "Seasonal: an egg for Easter",
      <>
        <path d="M20 4c8 0 13 14 13 21 0 8-6 12-13 12S7 33 7 25C7 18 12 4 20 4z" fill="#7fc3d8" />
        <path d="M8 22l6-4 6 4 6-4 6 4" stroke="#f4efe4" strokeWidth="3" fill="none" />
      </>,
    ],
  },
};

/** A small still easter egg tucked into the page, there only in season. */
export function SeasonalVisitor({ spot, className }: { spot: Spot; className: string }) {
  // opened by a mouse or the keyboard it stays; opened by a tap it times out
  const [shown, setShown] = useState<"held" | "tapped" | null>(null);
  const close = useCallback(() => setShown(null), []);
  useDismiss(shown !== null, shown === "tapped", close);

  if (!season) return null;
  const [label, drawing] = VISITORS[season][spot];
  // the footer sits at the page's edge and the map's corner at its tile's, so those open inwards
  // the name sits just under the header, so its label opens downwards
  const side =
    spot === "name"
      ? "left-0 top-full mt-2"
      : `bottom-full mb-2 ${spot === "map" ? "right-0" : "left-0 sm:left-1/2 sm:-translate-x-1/2"}`;

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType === "mouse" && setShown("held")}
      onPointerLeave={(e) => e.pointerType === "mouse" && close()}
      // not sent when the touch turns into a scroll, so scrolling past opens nothing
      onPointerUp={(e) => e.pointerType !== "mouse" && setShown("tapped")}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && setShown("held")}
      onBlur={close}
      className={`z-20 block outline-none ${className}`}
    >
      <svg viewBox="0 0 40 40" aria-hidden className={`h-full w-full overflow-visible transition-transform ${shown ? "-rotate-6" : spot === "name" ? "-rotate-12" : ""}`}>
        {drawing}
      </svg>
      <span
        aria-hidden
        className={`pointer-events-none absolute whitespace-nowrap rounded-full bg-ink px-3 py-1.5 font-body text-xs font-medium leading-none tracking-normal text-page transition-opacity ${shown ? "opacity-100" : "opacity-0"} ${side}`}
      >
        {label}
      </span>
    </span>
  );
}
