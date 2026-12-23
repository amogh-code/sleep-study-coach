/**
 * What a night actually does.
 *
 * This is the body clock half of the engine. Give it a plan - when you get
 * into bed, when the alarm goes off, the coffee you drank, how bright the
 * room is - and it plays the night out minute by minute: how long you lie
 * awake, when you drop into deep sleep, when you dream, and how much of each
 * you end up with.
 *
 * It is a two-process model, the standard account of sleep regulation since
 * Borbely (1982). Two things decide whether you can sleep:
 *
 *   Process S, sleep pressure. It climbs while you are awake and drains while
 *   you sleep, both of them exponentially. Pressure is also what buys deep
 *   sleep: the higher it is when you close your eyes, the more slow-wave
 *   sleep you get, and the faster you spend it.
 *
 *   Process C, the body clock. A roughly 24-hour wave that runs whatever you
 *   do, with a shape that is not quite a sine: it falls faster into the night
 *   than it climbs out of it. It decides when sleep is easy, when it is
 *   impossible, and when dreaming sleep is most likely.
 *
 * The two of them together explain why 3 am and 3 pm are not the same, why a
 * nap at the wrong hour will not come, and why the first half of the night
 * and the second half of the night do different jobs.
 *
 * What this is not: a diagnostic tool, or a prediction of your own sleep
 * study. It reproduces the published group-level shape of a night. It does
 * not know your individual sleep.
 */
import { Rng } from "./rng.js";
import { DAY, clamp, hourOfDay } from "./clock.js";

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

export const typicalSleeper: Sleeper = { midSleep: 5, need: 8, age: 22, caffeineSensitivity: 1 };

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

const STEP = 1 / 60; // one minute
const TAU_WAKE = 18.2; // hours; pressure builds with this time constant
const TAU_SLEEP = 4.2; // hours; and drains with this one
const CAFFEINE_HALF_LIFE = 5; // hours
const CAFFEINE_ABSORB = 0.75; // hours to reach the bloodstream
const CYCLE = 1.5; // hours in one pass through the stages

/**
 * The body clock's wake signal.
 *
 * A five-harmonic skewed sine: the standard shape in the two-process model,
 * steeper on the way down than on the way up. It peaks in the early evening
 * and bottoms out a couple of hours before habitual waking, which is why the
 * small hours are the hardest place to stay awake and the easiest to sleep.
 */
const HARMONICS = [0.97, 0.22, 0.07, 0.03, 0.001];

/**
 * The wave itself, over one cycle of u in [0, 1).
 *
 * Five harmonics, and the sign is what makes it skewed the right way round:
 * a long slow climb out of the trough through the day, then a steep fall
 * through the evening into the next night.
 */
function wave(u: number): number {
  let c = 0;
  for (let k = 0; k < HARMONICS.length; k++) c += HARMONICS[k]! * Math.sin(2 * Math.PI * (k + 1) * u);
  return -c;
}

/**
 * Where in its own cycle the skewed sine bottoms out, and how tall it is.
 * Found once, by looking, so the shape can be rewritten without the rest of
 * the file having to know where its trough moved to.
 */
const SHAPE = (() => {
  let minU = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < 2400; i++) {
    const u = i / 2400;
    const v = wave(u);
    if (v < min) {
      min = v;
      minU = u;
    }
    if (v > max) max = v;
  }
  return { minU, scale: Math.max(max, -min) };
})();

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
export function circadian(t: number, midSleep: number): number {
  const trough = midSleep - 1;
  const u = ((hourOfDay(t) - trough) / DAY + SHAPE.minU) % 1;
  return wave(u < 0 ? u + 1 : u) / SHAPE.scale;
}

/** Milligrams of caffeine still circulating at time t. */
export function caffeineAt(t: number, doses: readonly Caffeine[] | undefined): number {
  if (!doses) return 0;
  let total = 0;
  for (const d of doses) {
    const dt = t - d.at;
    if (dt <= 0) continue;
    const eliminated = Math.pow(0.5, dt / CAFFEINE_HALF_LIFE);
    const absorbed = 1 - Math.exp(-dt / CAFFEINE_ABSORB);
    total += d.mg * eliminated * absorbed;
  }
  return total;
}

/** Deep sleep falls with age: about two points of the night per decade. */
function deepCapacity(age: number): number {
  return clamp(1.25 - 0.02 * Math.max(0, age - 20), 0.35, 1.3);
}

/**
 * How likely sleep is right now, as a single number.
 * Above 1 means sleep comes quickly; below 0 means it will not come at all.
 */
function sleepiness(pressure: number, clock: number, caffeine: number, sleeper: Sleeper): number {
  const stimulant = (caffeine / 200) * sleeper.caffeineSensitivity;
  return pressure * 1.65 - clock * 0.55 - stimulant * 0.55 - 0.55;
}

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
export function simulateNight(plan: NightPlan): NightResult {
  const rng = new Rng(plan.seed ?? 11);
  const { sleeper } = plan;
  const minutes: Minute[] = [];
  const sleeps: SleepSummary[] = [];

  let pressure = plan.pressureAtStart ?? 0.3;
  let asleep = false;
  let sinceOnset = 0;
  let current: Running | null = null;

  // Bright light in the evening pushes the clock later.
  const lightShift = (plan.eveningLight ?? 0.35) * 1.1;
  const midSleep = sleeper.midSleep + lightShift * 0.6;
  const capacity = deepCapacity(sleeper.age);

  for (let t = plan.start; t < plan.end - 1e-9; t += STEP) {
    const window = plan.opportunities.find((o) => t >= o.toBed && t < o.alarm + (o.useAlarm === false ? 3 : 0));
    const inBed = !!window;
    const clock = circadian(t, midSleep);
    const caffeine = caffeineAt(t, plan.caffeine);
    let stage: Stage = "awake";

    if (asleep && !window) {
      // The stretch in bed is over; whatever else, they are up.
      asleep = false;
      if (current) {
        const duration = t - current.asleepAt;
        sleeps.push(summarise(current, t, duration, sleeper.need));
        current = null;
      }
    }

    if (asleep && window) {
      const alarmNow = window.useAlarm !== false && t >= window.alarm;
      // Sleep ends at the alarm, or by itself once pressure is spent and the
      // clock has turned. Brief arousals near the surface also break it.
      const spent = pressure < 0.12 + 0.05 * rng.next();
      const natural = spent && clock > -0.1;
      const beyond = window.useAlarm === false && t >= window.alarm + 2.5;
      if (alarmNow || natural || beyond) {
        asleep = false;
        if (current) {
          sleeps.push(summarise(current, t, t - current.asleepAt, sleeper.need));
          current = null;
        }
      }
    }

    if (!asleep && window) {
      if (!current) current = { toBed: window.toBed, asleepAt: t, deep: 0, rem: 0, light: 0, awake: 0 };
      const s = sleepiness(pressure, clock, caffeine, sleeper);
      // Chance of dropping off in this minute, from the sleepiness score.
      // Chance of dropping off in this minute. Flat at both ends: dead tired
      // you still take a few minutes, and wide awake at the wrong hour you
      // can lie there all night.
      const hazard = 0.103 / (1 + Math.exp(-4 * (s - 0.47)));
      if (rng.chance(hazard)) {
        asleep = true;
        sinceOnset = 0;
        current.asleepAt = t;
      } else {
        current.awake += STEP;
      }
    }

    if (asleep) {
      sinceOnset += STEP;
      stage = stageAt(sinceOnset, pressure, clock, capacity, rng);
      if (current) {
        if (stage === "deep") current.deep += STEP;
        else if (stage === "rem") current.rem += STEP;
        else current.light += STEP;
      }
      // Deep sleep is what spends pressure; lighter stages spend less.
      const drain = stage === "deep" ? 1.75 : stage === "rem" ? 0.5 : 0.85;
      pressure *= Math.exp((-STEP * drain) / TAU_SLEEP);
    } else {
      pressure = 1 - (1 - pressure) * Math.exp(-STEP / TAU_WAKE);
    }

    const stimulant = Math.min(28, (caffeine / 200) * 24 * sleeper.caffeineSensitivity);
    const inertia = asleep ? 0 : sinceOnset > 0 && minutes.length && minutes[minutes.length - 1]!.stage !== "awake" ? 18 : 0;
    const alertness = clamp(100 - 62 * pressure + 16 * clock + stimulant - inertia, 0, 100);
    minutes.push({ t, stage, pressure, clock, caffeine, alertness });
    if (!inBed && !asleep) sinceOnset = 0;
  }

  if (current) {
    const t = plan.end;
    if (asleep) sleeps.push(summarise(current, t, t - current.asleepAt, sleeper.need));
  }

  const tally = (s: Stage) => minutes.filter((m) => m.stage === s).length * STEP;
  return {
    minutes,
    sleeps,
    totalSleep: tally("light") + tally("deep") + tally("rem"),
    deep: tally("deep"),
    rem: tally("rem"),
    light: tally("light"),
    awakeInBed: sleeps.reduce((a, s) => a + (s.asleepAt - s.toBed), 0),
    pressureAtEnd: pressure,
  };
}

type Running = { toBed: number; asleepAt: number; deep: number; rem: number; light: number; awake: number };

function summarise(c: Running, wokeAt: number, duration: number, need: number): SleepSummary {
  return {
    toBed: c.toBed,
    asleepAt: c.asleepAt,
    wokeAt,
    latency: (c.asleepAt - c.toBed) * 60,
    duration,
    deep: c.deep,
    rem: c.rem,
    light: c.light,
    efficiency: duration / Math.max(1e-6, wokeAt - c.toBed),
    debt: Math.max(0, need - duration),
  };
}

/**
 * Which stage this minute of sleep is in.
 *
 * Sleep runs in cycles of about ninety minutes. Early in the night, with
 * pressure still high, most of each cycle is deep sleep. As pressure drains
 * the deep part shrinks and the dreaming part grows, so the last cycles
 * before waking are mostly REM. The body clock tilts it too: REM is most
 * likely around the clock's low point, which is why dreams crowd into the
 * hours before the alarm.
 */
function stageAt(sinceOnset: number, pressure: number, clock: number, capacity: number, rng: Rng): Stage {
  const phase = (sinceOnset % CYCLE) / CYCLE;
  const cycleIndex = Math.floor(sinceOnset / CYCLE);
  // Deep sleep sits in the first part of a cycle and needs pressure to spend.
  const deepWindow = phase < 0.45 ? 1 - phase / 0.45 : 0;
  const deepDrive = deepWindow * capacity * Math.pow(clamp(pressure, 0, 1), 1.1) * 2.95;
  // REM sits at the end of a cycle, grows as the night goes on, and is
  // strongest near the clock's trough.
  const remWindow = phase > 0.6 ? (phase - 0.6) / 0.4 : 0;
  const remDrive = remWindow * (0.4 + 0.28 * Math.min(cycleIndex, 4)) * (1.15 - 0.45 * clock) * 1.1;
  const r = rng.next();
  if (r < deepDrive) return "deep";
  if (r < deepDrive + remDrive) return "rem";
  return "light";
}

/** Hours of each stage that fell inside a window of engine time. */
export function stageHoursBetween(result: NightResult, from: number, to: number): Record<Stage, number> {
  const out: Record<Stage, number> = { awake: 0, light: 0, deep: 0, rem: 0 };
  for (const m of result.minutes) {
    if (m.t < from || m.t >= to) continue;
    out[m.stage] += STEP;
  }
  return out;
}

/** How alert this person is at a given moment, 0 to 100. */
export function alertnessAt(result: NightResult, t: number): number {
  let best: Minute | null = null;
  for (const m of result.minutes) {
    if (m.t > t) break;
    best = m;
  }
  return best ? best.alertness : 50;
}
