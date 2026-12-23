/** The stages the night is scored into, minute by minute. */
export type Stage = "awake" | "light" | "deep" | "rem";
/** A dose of caffeine: when it was drunk and how much, in milligrams. */
export interface Caffeine {
    /** Engine time the drink was finished. */
    at: number;
    /** Milligrams. A mug of filter coffee is around 100, an espresso around 60. */
    mg: number;
}
/** Everything the sleeper brings to the night. */
export interface Sleeper {
    /**
     * Chronotype, as the middle of this person's sleep on a free day, in hours
     * after midnight. 4 is an early riser, 6 is typical, 8 is a night owl.
     */
    midSleep: number;
    /** How much sleep this person needs to feel level, in hours. */
    need: number;
    /** Age in years. Deep sleep falls by roughly two points of the night per decade. */
    age: number;
    /**
     * How strongly caffeine hits this person, where 1 is typical. Metabolism
     * varies several-fold between people.
     */
    caffeineSensitivity: number;
}
export declare const typicalSleeper: Sleeper;
/** A stretch of the day spent in bed with the lights off. */
export interface SleepOpportunity {
    /** Engine time the person gets into bed. */
    toBed: number;
    /** Engine time the alarm goes off, or they mean to get up. */
    alarm: number;
    /**
     * Whether an alarm actually ends the sleep. False means they wake naturally,
     * and the alarm time is only a rough upper bound.
     */
    useAlarm?: boolean;
}
/** How the night is to be played. */
export interface NightPlan {
    sleeper: Sleeper;
    /** Every stretch in bed, in order. A nap is just a short one. */
    opportunities: SleepOpportunity[];
    /** Coffee, tea, cola, energy drinks. */
    caffeine?: Caffeine[];
    /**
     * How bright the hour before bed is, from 0 for candlelight to 1 for a
     * phone held close in a dark room. Bright light late pushes the body clock
     * later and delays sleep.
     */
    eveningLight?: number;
    /** Engine time the simulation starts. */
    start: number;
    /** Engine time the simulation stops. */
    end: number;
    /** Sleep pressure at the start, 0 to 1. Around 0.3 after a normal night. */
    pressureAtStart?: number;
    seed?: number | string;
}
/** One minute of the simulated night. */
export interface Minute {
    /** Engine time at the start of this minute. */
    t: number;
    stage: Stage;
    /** Sleep pressure, 0 to 1. */
    pressure: number;
    /** The body clock's wake-promoting signal, roughly -1 to 1. */
    clock: number;
    /** Caffeine still circulating, in milligrams. */
    caffeine: number;
    /**
     * How well this person would do on a demanding task right now, 0 to 100.
     * 100 is their own well-slept best, not anybody else's.
     */
    alertness: number;
}
/** What the night came to. */
export interface NightResult {
    minutes: Minute[];
    /** One entry per stretch in bed. */
    sleeps: SleepSummary[];
    /** Total hours asleep across the whole simulation. */
    totalSleep: number;
    /** Hours of slow-wave (deep) sleep. */
    deep: number;
    /** Hours of dreaming (REM) sleep. */
    rem: number;
    /** Hours of lighter sleep. */
    light: number;
    /** Hours in bed but awake. */
    awakeInBed: number;
    /** Pressure at the end, to carry into the next day. */
    pressureAtEnd: number;
}
export interface SleepSummary {
    toBed: number;
    asleepAt: number;
    wokeAt: number;
    /** Minutes between lights out and falling asleep. */
    latency: number;
    /** Hours asleep. */
    duration: number;
    deep: number;
    rem: number;
    light: number;
    /** Share of the time in bed that was spent asleep, 0 to 1. */
    efficiency: number;
    /** Hours of sleep missing against this person's need. */
    debt: number;
}
/**
 * The body clock's wake signal, -1 at its lowest and about +1 at its highest.
 *
 * A five-harmonic skewed sine, the standard shape in the two-process model:
 * steeper falling into the night than climbing out of it. It bottoms out
 * about an hour before the middle of this person's usual sleep - roughly 4 am
 * for most people - and peaks in the early evening. That is why the small
 * hours are the hardest place to stay awake, and why an early evening nap
 * will not come however tired you are.
 */
export declare function circadian(t: number, midSleep: number): number;
/** Milligrams of caffeine still circulating at time t. */
export declare function caffeineAt(t: number, doses: readonly Caffeine[] | undefined): number;
/**
 * Play a night.
 *
 * The loop is one minute at a time. Awake, pressure climbs. In bed, the
 * sleeper falls asleep once sleepiness clears the bar, with a little noise so
 * that two identical nights are not identical. Asleep, the stage is chosen by
 * where they are in the cycle, how much pressure is left to spend, and what
 * the clock is doing - deep sleep while pressure is high, dreaming sleep in
 * the later cycles and near the circadian trough.
 */
export declare function simulateNight(plan: NightPlan): NightResult;
/** Hours of each stage that fell inside a window of engine time. */
export declare function stageHoursBetween(result: NightResult, from: number, to: number): Record<Stage, number>;
/** How alert this person is at a given moment, 0 to 100. */
export declare function alertnessAt(result: NightResult, t: number): number;
