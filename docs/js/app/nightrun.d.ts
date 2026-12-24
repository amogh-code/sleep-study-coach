/**
 * Running a night, off the page's own thread.
 *
 * One beat of a 1600-unit network costs about as long as a whole frame, and
 * reading the six drawings back costs more. Doing that between frames made
 * the page stutter on a slow phone, so the night runs in a worker and the
 * page only ever draws what it is sent. Where workers are not available the
 * same work happens in slices between frames, which is slower to watch but
 * never wrong.
 */
import { type Phase } from "../engine/dream.js";
export interface NightSnapshot {
    beat: number;
    beats: number;
    phase: Phase;
    score: number;
    guesses: Float32Array[];
    /** Milliseconds of computing spent so far. */
    ms: number;
    done: boolean;
}
export interface NightOptions {
    cells: ArrayLike<number>[];
    seed?: number;
    cycles?: number;
    remPerCycle?: number;
    /** Send a picture back every this many beats. */
    every?: number;
    onSnapshot: (s: NightSnapshot) => void;
    onError?: (e: unknown) => void;
}
export interface NightRun {
    stop(): void;
    /** True when the whole night has been computed. */
    readonly finished: boolean;
}
/**
 * The night itself. Shared by the worker and the in-page fallback so there is
 * exactly one copy of the thing being claimed.
 */
export declare function night(opts: {
    cells: ArrayLike<number>[];
    seed: number;
    cycles: number;
    remPerCycle: number;
    every: number;
}): Generator<NightSnapshot, void, void>;
/** Start a night. The page keeps drawing while it runs. */
export declare function runNight(opts: NightOptions): NightRun;
