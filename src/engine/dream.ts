/**
 * A brain small enough to watch.
 *
 * Draw a few pictures. A thousand little units learn them all at once, every
 * unit wired to every other. Then take the pictures away, show the network
 * half of one, and ask it to finish the rest.
 *
 * With more than two or three pictures it cannot. The memories pile on top of
 * one another and the network settles into mush: a blur that is a bit like
 * everything it saw and exactly like nothing. This failure is old and famous.
 * Hopfield described the network in 1982; by 1983 Crick and Mitchison had
 * suggested what sleep might be for, and Hopfield, Feinstein and Palmer wrote
 * the rule down: let the network run free, see what it settles into, and
 * weaken that. Unlearning. Reverse learning. Dreaming to forget.
 *
 * So put the network to sleep and watch two things happen.
 *
 *   In deep sleep it replays scraps of the real pictures and strengthens what
 *   it settles into: the hippocampus feeding the cortex, in the one-line
 *   version.
 *
 *   In dreaming sleep nothing real is fed in at all. The network starts from
 *   noise, falls into whatever attractor is nearest, and that one is pushed
 *   down. The mush gets eaten. What is left is the pictures.
 *
 * Afterwards it finishes the half-drawings it could not finish before. The
 * same network, the same weights, the same number of units. All that changed
 * is that it slept.
 *
 * Every piece of this runs in the page. There is no model being called
 * anywhere, and nothing here was trained on anything but your own drawings.
 */
import { Rng } from "./rng.js";

/** How wide the canvas is, in units. The network has side × side units. */
export const SIDE = 40;
export const UNITS = SIDE * SIDE;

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
export function fromMask(mask: ArrayLike<number | boolean>): Pattern {
  const p = new Float32Array(UNITS);
  for (let i = 0; i < UNITS; i++) p[i] = mask[i] ? 1 : -1;
  return p;
}

/** Correlation between two patterns, over the chosen units. */
export function similarity(a: Pattern, b: Pattern, over?: ArrayLike<boolean>): number {
  let n = 0;
  let sa = 0;
  let sb = 0;
  let aa = 0;
  let bb = 0;
  let ab = 0;
  for (let i = 0; i < UNITS; i++) {
    if (over && !over[i]) continue;
    n++;
    sa += a[i]!;
    sb += b[i]!;
    aa += a[i]! * a[i]!;
    bb += b[i]! * b[i]!;
    ab += a[i]! * b[i]!;
  }
  if (!n) return 0;
  const cov = ab - (sa * sb) / n;
  const va = aa - (sa * sa) / n;
  const vb = bb - (sb * sb) / n;
  return va <= 0 || vb <= 0 ? 0 : cov / Math.sqrt(va * vb);
}

/**
 * The network itself.
 *
 * One weight for every pair of units, held in a flat array because a million
 * floats in one block is the difference between this running at sixty frames
 * a second in a phone browser and not running at all.
 */
export class DreamNet {
  readonly weights: Float32Array;
  readonly stored: Pattern[] = [];
  private rng: Rng;

  constructor(seed: number | string = 3) {
    this.weights = new Float32Array(UNITS * UNITS);
    this.rng = new Rng(seed);
  }

  /** Forget everything. */
  clear(): void {
    this.weights.fill(0);
    this.stored.length = 0;
  }

  /** Learn a picture, the way the network does when awake: all at once. */
  learn(pattern: Pattern): void {
    this.stored.push(pattern.slice());
    this.imprint(pattern, 1);
  }

  /** Add (or, with a negative strength, subtract) a pattern from the weights. */
  imprint(pattern: Pattern, strength: number): void {
    const w = this.weights;
    for (let i = 0; i < UNITS; i++) {
      const k = (strength * pattern[i]!) / UNITS;
      if (k === 0) continue;
      const row = i * UNITS;
      for (let j = 0; j < UNITS; j++) w[row + j]! += k * pattern[j]!;
    }
  }

  /** The pull on every unit, given the state the network is in. */
  field(state: Pattern): Float32Array {
    const h = new Float32Array(UNITS);
    const w = this.weights;
    for (let i = 0; i < UNITS; i++) {
      const s = state[i]!;
      if (s === 0) continue;
      const row = i * UNITS;
      for (let j = 0; j < UNITS; j++) h[j]! += s * w[row + j]!;
    }
    return h;
  }

  /**
   * Let the state fall into the nearest attractor.
   *
   * Units are updated one at a time, in a shuffled order, each flipping to
   * agree with the pull of all the others. The field is kept up to date as it
   * goes, which turns a quadratic sweep into a single pass.
   */
  settle(state: Pattern, maxSweeps = 12, held?: ArrayLike<boolean>): number {
    const w = this.weights;
    const h = this.field(state);
    const order = new Int32Array(UNITS);
    for (let i = 0; i < UNITS; i++) order[i] = i;
    let total = 0;
    for (let sweep = 0; sweep < maxSweeps; sweep++) {
      for (let q = UNITS - 1; q > 0; q--) {
        const r = this.rng.int(q + 1);
        const t = order[q]!;
        order[q] = order[r]!;
        order[r] = t;
      }
      let flips = 0;
      for (let k = 0; k < UNITS; k++) {
        const i = order[k]!;
        if (held && held[i]) continue;
        const pull = h[i]! - w[i * UNITS + i]! * state[i]!;
        const next = pull >= 0 ? 1 : -1;
        if (next !== state[i]!) {
          const delta = next - state[i]!;
          state[i] = next;
          flips++;
          const row = i * UNITS;
          for (let j = 0; j < UNITS; j++) h[j]! += delta * w[row + j]!;
        }
      }
      total += flips;
      if (flips === 0) break;
    }
    return total;
  }

  /** How deep an attractor the network is sitting in. */
  depth(state: Pattern): number {
    const h = this.field(state);
    let m = 0;
    for (let i = 0; i < UNITS; i++) m += state[i]! * h[i]!;
    return m / UNITS;
  }

  /** Which stored picture a state looks most like. */
  identify(state: Pattern): { index: number; similarity: number } {
    let best = -1;
    let bestSim = -2;
    for (let i = 0; i < this.stored.length; i++) {
      const s = similarity(state, this.stored[i]!);
      if (s > bestSim) {
        bestSim = s;
        best = i;
      }
    }
    return { index: bestSim > 0.55 ? best : -1, similarity: bestSim };
  }

  /**
   * One beat of deep sleep.
   *
   * A scrap of a real picture is fed in, the network completes it, and what
   * it completed is pushed towards the real thing. Partial cues, the real
   * answer, over and over, while nobody is looking: consolidation.
   */
  deepBeat(index: number, cueFraction = 0.3, rate = 0.12): DreamFrame {
    const target = this.stored[index]!;
    const state = new Float32Array(UNITS);
    for (let i = 0; i < UNITS; i++) state[i] = this.rng.next() < cueFraction ? target[i]! : -1;
    this.settle(state);
    this.imprint(target, rate);
    this.imprint(state, -rate);
    const id = this.identify(state);
    return { phase: "deep", state, depth: this.depth(state), nearest: id.index, similarity: id.similarity };
  }

  /**
   * One beat of dreaming sleep.
   *
   * Nothing real goes in. The network starts from noise, falls somewhere, and
   * that place is weakened - but only if it was a deep fall. Shallow landings
   * are left alone, so the rule cannot chew through the real memories however
   * long the night runs. That self-limiting form is what makes this safe to
   * leave running: dream for an hour or for a week, the pictures survive.
   */
  remBeat(rate = 0.08, floor = 1): DreamFrame {
    const state = new Float32Array(UNITS);
    for (let i = 0; i < UNITS; i++) state[i] = this.rng.next() < 0.5 ? 1 : -1;
    this.settle(state);
    const d = this.depth(state);
    if (d > floor) this.imprint(state, -rate * (d - floor));
    const id = this.identify(state);
    return { phase: "rem", state, depth: d, nearest: id.index, similarity: id.similarity };
  }

  /**
   * Ask the network to finish a picture.
   *
   * Half of it is rubbed out and the rest is handed over and held there, the
   * way a cue is held in front of someone. Whatever the network fills into
   * the empty half is compared with the original over that half only - the
   * part it was never shown.
   */
  recall(index: number, hide: (i: number) => boolean = (i) => i % SIDE >= SIDE / 2): { state: Pattern; score: number } {
    const target = this.stored[index]!;
    const state = target.slice();
    const hidden: boolean[] = [];
    const held: boolean[] = [];
    for (let i = 0; i < UNITS; i++) {
      const h = hide(i);
      hidden.push(h);
      held.push(!h);
      if (h) state[i] = -1;
    }
    this.settle(state, 12, held);
    return { state, score: similarity(state, target, hidden) };
  }

  /** Average recall across every stored picture. */
  recallAll(hide?: (i: number) => boolean): { mean: number; scores: number[] } {
    const scores = this.stored.map((_, i) => this.recall(i, hide).score);
    return { mean: scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length), scores };
  }

  /** An exact copy, so two nights can be compared from the same starting point. */
  clone(seed?: number | string): DreamNet {
    const copy = new DreamNet(seed ?? 3);
    copy.weights.set(this.weights);
    for (const p of this.stored) copy.stored.push(p.slice());
    return copy;
  }
}

/** A night, laid out as a list of beats the page can step through. */
export function nightSchedule(stored: number, cycles = 6, deepPerCycle?: number, remPerCycle = 30): Array<{ phase: Phase; index: number }> {
  const beats: Array<{ phase: Phase; index: number }> = [];
  const deep = deepPerCycle ?? stored;
  for (let c = 0; c < cycles; c++) {
    // Deep sleep front-loads, dreaming sleep grows later: the same shape the
    // night simulator produces, used here to order the beats.
    const deepNow = Math.max(1, Math.round(deep * (1 - c / (cycles * 1.6))));
    const remNow = Math.round(remPerCycle * (0.5 + c / cycles));
    for (let i = 0; i < deepNow; i++) beats.push({ phase: "deep", index: i % Math.max(1, stored) });
    for (let i = 0; i < remNow; i++) beats.push({ phase: "rem", index: -1 });
  }
  return beats;
}
