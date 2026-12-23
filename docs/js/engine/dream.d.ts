/** How wide the canvas is, in units. The network has side × side units. */
export declare const SIDE = 40;
export declare const UNITS: number;
/** A picture, as one value per unit: +1 for ink, -1 for paper. */
export type Pattern = Float32Array;
/** What the network is doing at a given moment. */
export type Phase = "awake" | "deep" | "rem";
/** One step of sleep, kept so the page can draw it. */
export interface DreamFrame {
    phase: Phase;
    /** What the network settled into this time. */
    state: Pattern;
    /** How strongly it settled: higher means a deeper, more confident attractor. */
    depth: number;
    /** Which stored picture it looked most like, or -1 for none of them. */
    nearest: number;
    /** How much it looked like it, -1 to 1. */
    similarity: number;
}
/** Turn a boolean grid into a pattern. */
export declare function fromMask(mask: ArrayLike<number | boolean>): Pattern;
/** Correlation between two patterns, over the chosen units. */
export declare function similarity(a: Pattern, b: Pattern, over?: ArrayLike<boolean>): number;
/**
 * The network itself.
 *
 * One weight for every pair of units, held in a flat array because a million
 * floats in one block is the difference between this running at sixty frames
 * a second in a phone browser and not running at all.
 */
export declare class DreamNet {
    readonly weights: Float32Array;
    readonly stored: Pattern[];
    private rng;
    constructor(seed?: number | string);
    /** Forget everything. */
    clear(): void;
    /** Learn a picture, the way the network does when awake: all at once. */
    learn(pattern: Pattern): void;
    /** Add (or, with a negative strength, subtract) a pattern from the weights. */
    imprint(pattern: Pattern, strength: number): void;
    /** The pull on every unit, given the state the network is in. */
    field(state: Pattern): Float32Array;
    /**
     * Let the state fall into the nearest attractor.
     *
     * Units are updated one at a time, in a shuffled order, each flipping to
     * agree with the pull of all the others. The field is kept up to date as it
     * goes, which turns a quadratic sweep into a single pass.
     */
    settle(state: Pattern, maxSweeps?: number, held?: ArrayLike<boolean>): number;
    /** How deep an attractor the network is sitting in. */
    depth(state: Pattern): number;
    /** Which stored picture a state looks most like. */
    identify(state: Pattern): {
        index: number;
        similarity: number;
    };
    /**
     * One beat of deep sleep.
     *
     * A scrap of a real picture is fed in, the network completes it, and what
     * it completed is pushed towards the real thing. Partial cues, the real
     * answer, over and over, while nobody is looking: consolidation.
     */
    deepBeat(index: number, cueFraction?: number, rate?: number): DreamFrame;
    /**
     * One beat of dreaming sleep.
     *
     * Nothing real goes in. The network starts from noise, falls somewhere, and
     * that place is weakened - but only if it was a deep fall. Shallow landings
     * are left alone, so the rule cannot chew through the real memories however
     * long the night runs. That self-limiting form is what makes this safe to
     * leave running: dream for an hour or for a week, the pictures survive.
     */
    remBeat(rate?: number, floor?: number): DreamFrame;
    /**
     * Ask the network to finish a picture.
     *
     * Half of it is rubbed out and the rest is handed over and held there, the
     * way a cue is held in front of someone. Whatever the network fills into
     * the empty half is compared with the original over that half only - the
     * part it was never shown.
     */
    recall(index: number, hide?: (i: number) => boolean): {
        state: Pattern;
        score: number;
    };
    /** Average recall across every stored picture. */
    recallAll(hide?: (i: number) => boolean): {
        mean: number;
        scores: number[];
    };
    /** An exact copy, so two nights can be compared from the same starting point. */
    clone(seed?: number | string): DreamNet;
}
/** A night, laid out as a list of beats the page can step through. */
export declare function nightSchedule(stored: number, cycles?: number, deepPerCycle?: number, remPerCycle?: number): Array<{
    phase: Phase;
    index: number;
}>;
