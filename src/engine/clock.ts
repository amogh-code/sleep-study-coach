/**
 * Time, as this project counts it.
 *
 * Everything runs on hours since midnight on day zero, as a plain number.
 * 33.5 means half past nine in the morning on day two. Keeping one unit for
 * clock time, sleep pressure, study blocks and memory ages means nothing in
 * the engine has to convert between minutes, days and milliseconds.
 */
export const HOUR = 1;
export const DAY = 24;

/** The hour of the day, 0 to 24, for a point in engine time. */
export function hourOfDay(t: number): number {
  return ((t % DAY) + DAY) % DAY;
}

/** Which day a point in engine time falls on, counting from zero. */
export function dayOf(t: number): number {
  return Math.floor(t / DAY);
}

/** "9:05 am" for a point in engine time. */
export function clockLabel(t: number, use24 = false): string {
  const h = hourOfDay(t);
  let hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  let carry = 0;
  let minutes = mm;
  if (minutes === 60) {
    minutes = 0;
    carry = 1;
  }
  hh = (hh + carry) % 24;
  if (use24) return `${String(hh).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const suffix = hh < 12 ? "am" : "pm";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

/** "2 days, 3 hours" for a length of time. */
export function durationLabel(hours: number): string {
  const h = Math.max(0, hours);
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < DAY) {
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    return mins === 0 ? `${whole} h` : `${whole} h ${mins} min`;
  }
  const days = Math.floor(h / DAY);
  const rest = Math.round(h - days * DAY);
  return rest === 0 ? `${days} d` : `${days} d ${rest} h`;
}

/** Turn a wall clock time on a given day into engine time. */
export function at(day: number, hour: number, minute = 0): number {
  return day * DAY + hour + minute / 60;
}

/** Hold a number between two bounds. */
export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
