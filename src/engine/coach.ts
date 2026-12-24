/**
 * The coach.
 *
 * You have an exam on Friday morning, a pile of things to learn, and a fixed
 * number of hours you are willing to spend. The coach decides when to spend
 * them, and it is allowed to move your bedtime.
 *
 * It does not use a rule of thumb. It runs the memory model forward over the
 * whole stretch - every study block, every night, the alertness curve from
 * the night simulator - scores the result at the moment the exam starts, and
 * searches for the arrangement with the best score.
 *
 * The search is greedy placement followed by hill climbing. Greedy because
 * the first few blocks are obvious, hill climbing because the interesting
 * part is the last one or two, where the question is whether a block belongs
 * before a night of sleep or after it.
 *
 * That question is the whole point of the project. Turn the sleep bonus down
 * to zero in the memory model and the coach stops caring about nights, which
 * is exactly how you tell a real finding from a story.
 */
import { DAY, clamp, hourOfDay } from "./clock.js";
import { type NightPlan, type Sleeper, simulateNight, stageHoursBetween, alertnessAt } from "./night.js";
import {
  type Item,
  type MemoryModel,
  type Trace,
  defaultModel,
  expectedScore,
  newTrace,
  sleepOn,
  study,
} from "./memory.js";

/** The job the coach is given. */
export interface Brief {
  items: Item[];
  /** Engine time the plan starts. */
  start: number;
  /** Engine time the exam begins. */
  exam: number;
  /** Total hours of study the person will do. */
  budget: number;
  /** Length of one study block, in hours. */
  blockLength: number;
  /** Earliest hour of the day they will study. */
  earliestHour: number;
  /** Latest hour of the day they will start a block. */
  latestHour: number;
  sleeper: Sleeper;
  /** The bedtime they would keep if nobody interfered, as an hour of the day. */
  usualBedtime: number;
  /** The hour they have to be up, whatever happens. */
  usualWake: number;
  model?: MemoryModel;
  seed?: number | string;
}

/** One block of study in a plan. */
export interface Block {
  /** Engine time the block starts. */
  at: number;
  /** Hours long. */
  length: number;
}

/** A whole plan, and what it is worth. */
export interface Plan {
  blocks: Block[];
  /** Hour of the day the coach wants lights out, per night. */
  bedtimes: number[];
  /** Expected share of items recalled at the exam, 0 to 1. */
  score: number;
  /** What the person's memory looks like at the exam, item by item. */
  traces: Trace[];
  /** Alertness at the exam, 0 to 100. */
  alertnessAtExam: number;
  /** Hours slept per night under this plan. */
  sleepPerNight: number[];
}

/** Build the night plan a set of bedtimes implies. */
function nightsFor(brief: Brief, bedtimes: readonly number[]): NightPlan {
  const firstNight = Math.floor(brief.start / DAY);
  const opportunities = bedtimes.map((bed, i) => {
    const day = firstNight + i;
    const toBed = day * DAY + bed;
    const wake = (day + 1) * DAY + brief.usualWake;
    return { toBed, alarm: wake, useAlarm: true };
  });
  return {
    sleeper: brief.sleeper,
    opportunities,
    start: brief.start,
    end: brief.exam + 1,
    pressureAtStart: 0.3,
    seed: brief.seed ?? 5,
  };
}

/** How many nights fall between the start and the exam. */
export function nightCount(brief: Brief): number {
  return Math.max(0, Math.ceil((brief.exam - brief.start) / DAY));
}

/**
 * Run a plan forward and see what it is worth.
 *
 * This is the only place the score comes from. The coach, the baselines and
 * whatever you drag onto the board by hand all go through it, so comparisons
 * are fair by construction.
 */
export function evaluate(brief: Brief, blocks: readonly Block[], bedtimes: readonly number[]): Plan {
  const model = brief.model ?? defaultModel;
  const night = simulateNight(nightsFor(brief, bedtimes));
  let traces = brief.items.map((it) => newTrace(it.id));

  // Study blocks and nights, replayed in the order they happen.
  type Event = { t: number; kind: "study" | "sleep"; block?: Block; sleepIndex?: number };
  const events: Event[] = [];
  for (const b of blocks) events.push({ t: b.at, kind: "study", block: b });
  night.sleeps.forEach((s, i) => events.push({ t: s.wokeAt, kind: "sleep", sleepIndex: i }));
  events.sort((a, b) => a.t - b.t);

  // Items are rotated through the blocks, weakest first, the way anyone
  // revising actually works.
  for (const ev of events) {
    if (ev.kind === "study" && ev.block) {
      const b = ev.block;
      const alert = alertnessAt(night, b.at);
      // How many items one block can touch: about four minutes each.
      const slots = Math.max(1, Math.round((b.length * 60) / 4));
      for (let k = 0; k < slots; k++) {
        const t = b.at + (b.length * k) / slots;
        let worst = 0;
        let worstScore = Infinity;
        for (let i = 0; i < traces.length; i++) {
          const s = traces[i]!.stability <= 0 ? -1 : traces[i]!.stability / Math.max(1, traces[i]!.reviews);
          if (s < worstScore) {
            worstScore = s;
            worst = i;
          }
        }
        const r = study(traces[worst]!, brief.items[worst]!, t, alert, model);
        traces[worst] = r.trace;
      }
    } else if (ev.kind === "sleep" && ev.sleepIndex !== undefined) {
      const s = night.sleeps[ev.sleepIndex]!;
      const stages = stageHoursBetween(night, s.asleepAt, s.wokeAt);
      traces = traces.map((tr) => {
        if (tr.stability <= 0) return tr;
        const gap = Math.max(0, s.toBed - tr.lastSeen);
        return sleepOn(tr, stages.deep, gap, model);
      });
    }
  }

  return {
    blocks: blocks.slice(),
    bedtimes: bedtimes.slice(),
    score: expectedScore(traces, brief.exam, model),
    traces,
    alertnessAtExam: alertnessAt(night, brief.exam),
    sleepPerNight: night.sleeps.map((s) => s.duration),
  };
}

/** Every start time a block is allowed to take. */
export function slotsFor(brief: Brief, step = 0.5): number[] {
  const out: number[] = [];
  for (let t = brief.start; t + brief.blockLength <= brief.exam; t += step) {
    const h = hourOfDay(t);
    const end = hourOfDay(t + brief.blockLength);
    const inDay = h >= brief.earliestHour && h <= brief.latestHour;
    const endsInDay = end >= brief.earliestHour || end <= 0.01 || h + brief.blockLength <= 24;
    if (inDay && endsInDay) out.push(Math.round(t * 2) / 2);
  }
  return out;
}

function overlaps(blocks: readonly Block[], at: number, length: number): boolean {
  return blocks.some((b) => at < b.at + b.length && b.at < at + length);
}

/**
 * Find a plan.
 *
 * Greedy first: place each block wherever it adds the most. Then hill climb,
 * moving one block at a time, and try pulling bedtime earlier or later on
 * each night. Stops when nothing improves.
 */
export function makePlan(brief: Brief): Plan {
  const n = nightCount(brief);
  const baseBedtimes = Array.from({ length: n }, () => brief.usualBedtime);
  const slots = slotsFor(brief);
  const count = Math.max(1, Math.round(brief.budget / brief.blockLength));
  let blocks: Block[] = [];
  let bedtimes = baseBedtimes.slice();
  let best = evaluate(brief, blocks, bedtimes);

  for (let i = 0; i < count; i++) {
    let bestSlot: number | null = null;
    let bestPlan = best;
    for (const at of slots) {
      if (overlaps(blocks, at, brief.blockLength)) continue;
      const trial = evaluate(brief, [...blocks, { at, length: brief.blockLength }], bedtimes);
      if (bestSlot === null || trial.score > bestPlan.score) {
        bestSlot = at;
        bestPlan = trial;
      }
    }
    if (bestSlot === null) break;
    blocks = [...blocks, { at: bestSlot, length: brief.blockLength }].sort((a, b) => a.at - b.at);
    best = bestPlan;
  }

  // Hill climb: move one block, or shift one bedtime, keep what helps.
  for (let round = 0; round < 6; round++) {
    let improved = false;
    for (let i = 0; i < blocks.length; i++) {
      for (const at of slots) {
        const rest = blocks.filter((_, j) => j !== i);
        if (overlaps(rest, at, brief.blockLength)) continue;
        const trial = evaluate(brief, [...rest, { at, length: brief.blockLength }], bedtimes);
        if (trial.score > best.score + 1e-9) {
          blocks = [...rest, { at, length: brief.blockLength }].sort((a, b) => a.at - b.at);
          best = trial;
          improved = true;
        }
      }
    }
    for (let i = 0; i < bedtimes.length; i++) {
      for (const shift of [-1.5, -1, -0.5, 0.5, 1, 1.5]) {
        const trial = bedtimes.slice();
        trial[i] = clamp(trial[i]! + shift, brief.usualBedtime - 3, brief.usualBedtime + 4);
        const p = evaluate(brief, blocks, trial);
        if (p.score > best.score + 1e-9) {
          bedtimes = trial;
          best = p;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  return best;
}

/** Plans to measure the coach against. */
export function baselines(brief: Brief): Record<string, Plan> {
  const n = nightCount(brief);
  const beds = Array.from({ length: n }, () => brief.usualBedtime);
  const count = Math.max(1, Math.round(brief.budget / brief.blockLength));
  const out: Record<string, Plan> = {};

  // Everything the night before, running late into the small hours, and then
  // only the hours that are left before the alarm. The night that matters is
  // the last one that ENDS before the exam, which is not always the last one
  // in the list: a bedtime after the exam would cost nothing at all.
  const firstNight = Math.floor(brief.start / DAY);
  let lastPre = -1;
  for (let i = 0; i < n; i++) {
    if ((firstNight + i + 1) * DAY + brief.usualWake <= brief.exam) lastPre = i;
  }
  const lateBeds = beds.slice();
  let end = brief.exam - 0.5;
  if (lastPre >= 0) {
    const late = Math.min(brief.usualBedtime + 4, brief.usualWake + 23);
    lateBeds[lastPre] = late;
    end = (firstNight + lastPre) * DAY + late;
  }
  const crammed: Block[] = [];
  let t = end;
  for (let i = 0; i < count; i++) {
    t -= brief.blockLength;
    crammed.push({ at: t, length: brief.blockLength });
  }
  out["All-nighter"] = evaluate(brief, crammed.sort((a, b) => a.at - b.at), lateBeds);

  // The same hours, spread evenly across the days, keeping a normal bedtime.
  const spread: Block[] = [];
  const span = brief.exam - brief.start - brief.blockLength;
  for (let i = 0; i < count; i++) {
    const want = brief.start + (span * (i + 0.5)) / count;
    const day = Math.floor(want / DAY);
    const h = clamp(hourOfDay(want), brief.earliestHour, brief.latestHour);
    const at = Math.round((day * DAY + h) * 2) / 2;
    if (!overlaps(spread, at, brief.blockLength)) spread.push({ at, length: brief.blockLength });
  }
  out["Evenly spread"] = evaluate(brief, spread.sort((a, b) => a.at - b.at), beds);
  return out;
}
