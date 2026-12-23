/**
 * A small deterministic random number generator.
 *
 * Every simulation in this project must be repeatable: the same seed has to
 * give the same night, the same dream and the same exam. `Math.random` cannot
 * do that, so the whole engine draws its randomness from here.
 *
 * The generator is mulberry32: 32 bits of state, a good enough spread for
 * simulation work, and about as fast as arithmetic gets.
 */
export declare class Rng {
    private state;
    constructor(seed?: number | string);
    /** Turn a string such as a learner's name into a seed. */
    static hash(text: string): number;
    /** A number in [0, 1). */
    next(): number;
    /** A number in [lo, hi). */
    between(lo: number, hi: number): number;
    /** A whole number in [0, n). */
    int(n: number): number;
    /** True with probability p. */
    chance(p: number): boolean;
    /** A draw from a normal distribution, by the polar method. */
    normal(mean?: number, sd?: number): number;
    /** One of the items, each equally likely. */
    pick<T>(items: readonly T[]): T;
    /** A new array holding the same items in a new order. */
    shuffled<T>(items: readonly T[]): T[];
    /** A copy that carries on from this generator's current position. */
    fork(): Rng;
}
