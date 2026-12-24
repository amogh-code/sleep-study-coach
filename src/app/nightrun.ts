/**
 * Running a night, off the page's own thread.
 *
 * One beat of a 1600-unit network costs about as long as a whole frame, and
 * reading the six drawings back costs more. Doing that between frames made
 * the page stutter on a slow phone, so the night runs in a worker and the
 * page only ever draws what it is sent. Where workers are not available the
 * same work happens in slices between frames, which is slower to watch but
 * never wrong.
 */
import { DreamNet, fromMask, nightSchedule, type Phase } from "../engine/dream.js";

export interface NightSnapshot {
  beat: number;
  beats: number;
  phase: Phase;
  score: number;
  guesses: Float32Array[];
  /** Milliseconds of computing spent so far. */
  ms: number;
  done: boolean;
}

export interface NightOptions {
  cells: ArrayLike<number>[];
  seed?: number;
  cycles?: number;
  remPerCycle?: number;
  /** Send a picture back every this many beats. */
  every?: number;
  onSnapshot: (s: NightSnapshot) => void;
  onError?: (e: unknown) => void;
}

export interface NightRun {
  stop(): void;
  /** True when the whole night has been computed. */
  readonly finished: boolean;
}

/**
 * The night itself. Shared by the worker and the in-page fallback so there is
 * exactly one copy of the thing being claimed.
 */
export function* night(opts: {
  cells: ArrayLike<number>[];
  seed: number;
  cycles: number;
  remPerCycle: number;
  every: number;
}): Generator<NightSnapshot, void, void> {
  const net = new DreamNet(opts.seed);
  const n = opts.cells.length;
  for (const c of opts.cells) net.learn(fromMask(c));
  const beats = nightSchedule(n, opts.cycles, n, opts.remPerCycle);
  let ms = 0;

  const look = (beat: number, phase: Phase, t0: number): NightSnapshot => {
    const read = Array.from({ length: n }, (_, i) => net.recall(i));
    let score = 0;
    for (const r of read) score += r.score;
    ms += performance.now() - t0;
    return { beat, beats: beats.length, phase, score: score / Math.max(1, n), guesses: read.map((r) => r.state), ms, done: beat >= beats.length };
  };

  yield look(0, "awake", performance.now());

  let since = 0;
  for (let i = 0; i < beats.length; i++) {
    const t0 = performance.now();
    const beat = beats[i]!;
    if (beat.phase === "deep") net.deepBeat(beat.index);
    else net.remBeat();
    since++;
    if (since >= opts.every || i === beats.length - 1) {
      since = 0;
      yield look(i + 1, beat.phase, t0);
    } else {
      ms += performance.now() - t0;
    }
  }
}

/** Start a night. The page keeps drawing while it runs. */
export function runNight(opts: NightOptions): NightRun {
  const settings = {
    cells: opts.cells,
    seed: opts.seed ?? 17,
    cycles: opts.cycles ?? 6,
    remPerCycle: opts.remPerCycle ?? 26,
    every: opts.every ?? 8,
  };
  let stopped = false;
  let finished = false;
  const run: NightRun = {
    stop() { stopped = true; },
    get finished() { return finished; },
  };

  const deliver = (s: NightSnapshot): void => {
    if (stopped) return;
    if (s.done) finished = true;
    opts.onSnapshot(s);
  };

  // In slices between frames, when there is no worker to hand.
  const inPage = (): void => {
    const steps = night(settings);
    const tick = (): void => {
      if (stopped) return;
      const next = steps.next();
      if (next.done) return;
      deliver(next.value);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  if (typeof Worker === "undefined") {
    inPage();
    return run;
  }

  let worker: Worker;
  try {
    worker = new Worker(new URL("./night.worker.js", import.meta.url), { type: "module" });
  } catch (e) {
    opts.onError?.(e);
    inPage();
    return run;
  }

  worker.addEventListener("message", (ev: MessageEvent<NightSnapshot>) => {
    deliver(ev.data);
    if (ev.data.done) worker.terminate();
  });
  worker.addEventListener("error", (e) => {
    opts.onError?.(e);
    worker.terminate();
    if (!finished) inPage();
  });
  worker.postMessage({
    cells: settings.cells.map((c) => Uint8Array.from(c as ArrayLike<number>)),
    seed: settings.seed,
    cycles: settings.cycles,
    remPerCycle: settings.remPerCycle,
    every: settings.every,
  });
  const stop = run.stop;
  return {
    stop() { stop(); worker.terminate(); },
    get finished() { return finished; },
  };
}
