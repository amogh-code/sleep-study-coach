/**
 * How a fact fades, and what a night does to it.
 *
 * One memory is one number: its stability, in hours. Stability is how long
 * the memory can be left before recall drops to a coin flip. Everything else
 * follows from it.
 *
 *   Forgetting is a power law, not an exponential. Memories do not die at a
 *   constant rate; the longer one has already survived, the slower it fades.
 *   This is the shape fitted to millions of real reviews by the open
 *   spaced-repetition projects, and it is what this engine uses.
 *
 *   Retrieval is what strengthens. Looking at the answer again does far less
 *   than dragging it out of your own head, and a hard, nearly-failed recall
 *   does more than an easy one.
 *
 *   Sleep is a second, separate thing that happens to a memory, and this is
 *   the part the whole project exists to test. A memory formed today is still
 *   soft. Deep sleep in the hours that follow settles it. In this engine that
 *   shows up as a one-off multiplier on stability, paid once per night, and
 *   largest for memories that are new and were slept on soon after learning.
 *
 * The size of that sleep bonus is a dial, not a fact. Its default comes from
 * the meta-analysis of 823 effect sizes by Berres and Erdfelder, and the dial
 * goes all the way down to zero so you can watch what the engine advises when
 * sleep does nothing at all.
 */
import { clamp } from "./clock.js";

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
export const defaultModel: MemoryModel = {
  decay: 0.5,
  firstStability: 10,
  retrievalGain: 2.2,
  labileShare: 0.55,
  sleepBonus: 1.35,
  deepForFullBonus: 1.4,
  halfLifeOfSoftness: 9,
  alertnessWeight: 0.45,
};

/** A fresh, unlearned trace. */
export function newTrace(itemId: string): Trace {
  return { itemId, stability: 0, lastSeen: -1e9, reviews: 0, labile: 0, nightsSlept: 0 };
}

/**
 * The chance of recalling this item at time t.
 *
 * Power-law forgetting: R = (1 + c · age / stability) ^ (-1/d), with c chosen
 * so that one whole stability of waiting always leaves recall at exactly one
 * half, whatever the decay is. That keeps stability meaning the same thing -
 * a half-life in hours - when the decay is changed.
 */
export function recall(trace: Trace, t: number, model: MemoryModel = defaultModel): number {
  if (trace.stability <= 0) return 0;
  const age = Math.max(0, t - trace.lastSeen);
  const d = model.decay;
  const c = Math.pow(2, d) - 1;
  return Math.pow(1 + (c * age) / trace.stability, -1 / d);
}

/**
 * Study or test the item, and return the trace that leaves behind.
 *
 * `alertness` is 0 to 100 from the night simulator. Studying at 4 am after
 * nineteen hours awake buys less than the same minutes at 10 am, which is
 * the other half of why timing matters.
 */
export function study(
  trace: Trace,
  item: Item,
  t: number,
  alertness: number,
  model: MemoryModel = defaultModel,
): { trace: Trace; recalled: boolean; chance: number } {
  const chance = recall(trace, t, model);
  const focus = 1 - model.alertnessWeight * (1 - clamp(alertness, 0, 100) / 100);
  const easy = 1 / Math.max(0.4, item.difficulty);

  if (trace.stability <= 0) {
    const gained = model.firstStability * focus * easy;
    return {
      trace: { ...trace, stability: gained, lastSeen: t, reviews: 1, labile: model.labileShare, nightsSlept: 0 },
      recalled: false,
      chance,
    };
  }

  // Retrieving something you had nearly lost is worth far more than drilling
  // something you just read. This is the spacing effect, and it is why the
  // coach spreads blocks out rather than massing them.
  const struggle = 1 + 1.1 * (1 - chance);
  const grown = trace.stability * (1 + (model.retrievalGain - 1) * focus * easy * struggle * 0.55);
  const added = grown - trace.stability;
  const labile = clamp((trace.labile * trace.stability + added * model.labileShare) / Math.max(grown, 1e-6), 0, 1);
  return {
    trace: { ...trace, stability: grown, lastSeen: t, reviews: trace.reviews + 1, labile },
    recalled: chance > 0.5,
    chance,
  };
}

/**
 * Put a memory through one night's sleep.
 *
 * `deepHours` is how much slow-wave sleep the night held, and `wakeGap` is
 * how many hours the person stayed awake between studying and getting into
 * bed. Both matter: a night with no deep sleep pays nothing, and a memory
 * laid down eighteen hours before bed has already hardened into whatever it
 * is going to be.
 */
export function sleepOn(trace: Trace, deepHours: number, wakeGap: number, model: MemoryModel = defaultModel): Trace {
  if (trace.stability <= 0 || trace.labile <= 0) return { ...trace, nightsSlept: trace.nightsSlept + 1 };
  const depth = clamp(deepHours / model.deepForFullBonus, 0, 1);
  const freshness = Math.pow(0.5, Math.max(0, wakeGap) / model.halfLifeOfSoftness);
  const take = trace.labile * depth * freshness;
  const multiplier = 1 + (model.sleepBonus - 1) * take;
  return {
    ...trace,
    stability: trace.stability * multiplier,
    labile: trace.labile * (1 - depth * 0.85),
    nightsSlept: trace.nightsSlept + 1,
  };
}

/** The average chance of recalling a whole set of items at one moment. */
export function expectedScore(traces: readonly Trace[], t: number, model: MemoryModel = defaultModel): number {
  if (!traces.length) return 0;
  let total = 0;
  for (const tr of traces) total += recall(tr, t, model);
  return total / traces.length;
}
