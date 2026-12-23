/** One thing to be learned. */
export interface Item {
    id: string;
    /** What it says on the front. */
    front: string;
    /** What it says on the back. */
    back?: string;
    /**
     * How hard this item is for this person, where 1 is average. Above 1 means
     * every repetition buys less.
     */
    difficulty: number;
}
/** What is known about one item right now. */
export interface Trace {
    itemId: string;
    /** Hours this memory can stand before recall falls to one half. 0 means unlearned. */
    stability: number;
    /** When it was last studied or tested, in engine time. */
    lastSeen: number;
    /** How many times it has been retrieved. */
    reviews: number;
    /** How much of the memory is still soft and awaiting a night's sleep, 0 to 1. */
    labile: number;
    /** Nights of sleep this memory has already been through. */
    nightsSlept: number;
}
/** The knobs that decide how memory behaves in this simulation. */
export interface MemoryModel {
    /**
     * How steeply recall falls. Higher forgets faster. 0.5 is the value fitted
     * to large review logs.
     */
    decay: number;
    /** Stability, in hours, that one first study block buys. */
    firstStability: number;
    /**
     * How much a successful retrieval multiplies stability. The real gain is
     * larger when the memory was nearly forgotten, which is the spacing effect.
     */
    retrievalGain: number;
    /** How much of a study block's gain is still soft and needs a night. */
    labileShare: number;
    /**
     * The sleep bonus: how much one night of deep sleep multiplies the soft
     * part of a memory. 1 means sleep does nothing beyond the passage of time.
     */
    sleepBonus: number;
    /** Hours of deep sleep at which the bonus is fully paid. */
    deepForFullBonus: number;
    /**
     * How fast the bonus fades as hours of waking pile up between learning and
     * sleeping. At this many hours the bonus is half gone.
     */
    halfLifeOfSoftness: number;
    /** How much being sleepy at the moment of study costs, 0 to 1. */
    alertnessWeight: number;
}
/**
 * The default settings.
 *
 * `sleepBonus` of 1.35 is the engine's reading of the meta-analytic sleep
 * benefit for declarative memory: a moderate effect, in the range that turns
 * into about a half to one extra item recalled out of sixteen at twelve
 * hours, which is roughly what the laboratory studies report.
 */
export declare const defaultModel: MemoryModel;
/** A fresh, unlearned trace. */
export declare function newTrace(itemId: string): Trace;
/**
 * The chance of recalling this item at time t.
 *
 * Power-law forgetting: R = (1 + c · age / stability) ^ (-1/d), with c chosen
 * so that one whole stability of waiting always leaves recall at exactly one
 * half, whatever the decay is. That keeps stability meaning the same thing -
 * a half-life in hours - when the decay is changed.
 */
export declare function recall(trace: Trace, t: number, model?: MemoryModel): number;
/**
 * Study or test the item, and return the trace that leaves behind.
 *
 * `alertness` is 0 to 100 from the night simulator. Studying at 4 am after
 * nineteen hours awake buys less than the same minutes at 10 am, which is
 * the other half of why timing matters.
 */
export declare function study(trace: Trace, item: Item, t: number, alertness: number, model?: MemoryModel): {
    trace: Trace;
    recalled: boolean;
    chance: number;
};
/**
 * Put a memory through one night's sleep.
 *
 * `deepHours` is how much slow-wave sleep the night held, and `wakeGap` is
 * how many hours the person stayed awake between studying and getting into
 * bed. Both matter: a night with no deep sleep pays nothing, and a memory
 * laid down eighteen hours before bed has already hardened into whatever it
 * is going to be.
 */
export declare function sleepOn(trace: Trace, deepHours: number, wakeGap: number, model?: MemoryModel): Trace;
/** The average chance of recalling a whole set of items at one moment. */
export declare function expectedScore(traces: readonly Trace[], t: number, model?: MemoryModel): number;
