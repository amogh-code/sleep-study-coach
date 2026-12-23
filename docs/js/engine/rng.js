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
export class Rng {
    state;
    constructor(seed = 1) {
        this.state = typeof seed === "string" ? Rng.hash(seed) : seed >>> 0;
        if (this.state === 0)
            this.state = 0x9e3779b9;
    }
    /** Turn a string such as a learner's name into a seed. */
    static hash(text) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < text.length; i++) {
            h ^= text.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }
    /** A number in [0, 1). */
    next() {
        this.state = (this.state + 0x6d2b79f5) | 0;
        let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    /** A number in [lo, hi). */
    between(lo, hi) {
        return lo + (hi - lo) * this.next();
    }
    /** A whole number in [0, n). */
    int(n) {
        return Math.floor(this.next() * n) | 0;
    }
    /** True with probability p. */
    chance(p) {
        return this.next() < p;
    }
    /** A draw from a normal distribution, by the polar method. */
    normal(mean = 0, sd = 1) {
        let u = 0;
        let v = 0;
        let s = 0;
        do {
            u = this.next() * 2 - 1;
            v = this.next() * 2 - 1;
            s = u * u + v * v;
        } while (s === 0 || s >= 1);
        return mean + sd * u * Math.sqrt((-2 * Math.log(s)) / s);
    }
    /** One of the items, each equally likely. */
    pick(items) {
        return items[this.int(items.length)];
    }
    /** A new array holding the same items in a new order. */
    shuffled(items) {
        const out = items.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = this.int(i + 1);
            const t = out[i];
            out[i] = out[j];
            out[j] = t;
        }
        return out;
    }
    /** A copy that carries on from this generator's current position. */
    fork() {
        const child = new Rng(1);
        child.state = (this.state ^ 0x85ebca6b) >>> 0;
        this.next();
        return child;
    }
}
