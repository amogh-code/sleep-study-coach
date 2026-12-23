/**
 * Time, as this project counts it.
 *
 * Everything runs on hours since midnight on day zero, as a plain number.
 * 33.5 means half past nine in the morning on day two. Keeping one unit for
 * clock time, sleep pressure, study blocks and memory ages means nothing in
 * the engine has to convert between minutes, days and milliseconds.
 */
export declare const HOUR = 1;
export declare const DAY = 24;
/** The hour of the day, 0 to 24, for a point in engine time. */
export declare function hourOfDay(t: number): number;
/** Which day a point in engine time falls on, counting from zero. */
export declare function dayOf(t: number): number;
/** "9:05 am" for a point in engine time. */
export declare function clockLabel(t: number, use24?: boolean): string;
/** "2 days, 3 hours" for a length of time. */
export declare function durationLabel(hours: number): string;
/** Turn a wall clock time on a given day into engine time. */
export declare function at(day: number, hour: number, minute?: number): number;
/** Hold a number between two bounds. */
export declare function clamp(x: number, lo: number, hi: number): number;
