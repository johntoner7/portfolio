/*
 * Which seasonal easter eggs the explore room is showing, by the date in
 * Belfast (the room is there, so its calendar is too). Add ?season=christmas,
 * newyear, halloween, easter or none to the address to preview one.
 */

export type Season = "christmas" | "newyear" | "halloween" | "easter";

/** Easter Sunday as [month, day], by the anonymous Gregorian computus. */
function easterSunday(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
}

export function seasonFor(date: Date): Season | null {
  // en-CA formats as YYYY-MM-DD
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" })
    .format(date)
    .split("-")
    .map(Number);

  // New Year's Eve and Day are Christmas with fireworks
  if ((month === 12 && day === 31) || (month === 1 && day === 1)) return "newyear";
  // to Twelfth Night, when the decorations come down
  if (month === 12 || (month === 1 && day <= 6)) return "christmas";
  if (month === 10 && day >= 24) return "halloween";

  // Good Friday to Easter Monday
  const [easterMonth, easterDay] = easterSunday(year);
  const fromEaster = Math.round(
    (Date.UTC(year, month - 1, day) - Date.UTC(year, easterMonth - 1, easterDay)) / 86_400_000,
  );
  return fromEaster >= -2 && fromEaster <= 1 ? "easter" : null;
}

function currentSeason(): Season | null {
  const asked =
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("season");
  if (asked === "christmas" || asked === "newyear" || asked === "halloween" || asked === "easter") return asked;
  return asked === "none" ? null : seasonFor(new Date());
}

/** worked out once per visit: decorations don't change while you're in the room */
export const season = currentSeason();
export const isChristmas = season === "christmas" || season === "newyear";
