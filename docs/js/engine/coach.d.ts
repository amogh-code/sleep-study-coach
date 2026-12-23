import { type Sleeper } from "./night.js";
import { type Item, type MemoryModel, type Trace } from "./memory.js";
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
/** How many nights fall between the start and the exam. */
export declare function nightCount(brief: Brief): number;
/**
 * Run a plan forward and see what it is worth.
 *
 * This is the only place the score comes from. The coach, the baselines and
 * whatever you drag onto the board by hand all go through it, so comparisons
 * are fair by construction.
 */
export declare function evaluate(brief: Brief, blocks: readonly Block[], bedtimes: readonly number[]): Plan;
/** Every start time a block is allowed to take. */
export declare function slotsFor(brief: Brief, step?: number): number[];
/**
 * Find a plan.
 *
 * Greedy first: place each block wherever it adds the most. Then hill climb,
 * moving one block at a time, and try pulling bedtime earlier or later on
 * each night. Stops when nothing improves.
 */
export declare function makePlan(brief: Brief): Plan;
/** Plans to measure the coach against. */
export declare function baselines(brief: Brief): Record<string, Plan>;
