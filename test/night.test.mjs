/**
 * The night simulator has to reproduce what sleep laboratories measure.
 * These are the published group-level facts it is held to.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { simulateNight, typicalSleeper, circadian, caffeineAt } from "../docs/js/engine/night.js";

const night = (over = {}) =>
  simulateNight({
    sleeper: typicalSleeper,
    start: 8,
    end: 33,
    pressureAtStart: 0.25,
    opportunities: [{ toBed: 23, alarm: 31, useAlarm: true }],
    seed: 5,
    ...over,
  });

test("a normal night holds the published share of deep sleep and REM", () => {
  // Deep sleep is 13-23% of the night in healthy young adults, REM 20-25%.
  for (let seed = 1; seed <= 8; seed++) {
    const r = night({ seed });
    const deep = (100 * r.deep) / r.totalSleep;
    const rem = (100 * r.rem) / r.totalSleep;
    assert.ok(deep > 12 && deep < 25, `deep ${deep.toFixed(1)}% on seed ${seed}`);
    assert.ok(rem > 17 && rem < 28, `rem ${rem.toFixed(1)}% on seed ${seed}`);
  }
});

test("deep sleep comes first, dreaming sleep comes last", () => {
  const r = night();
  const s = r.sleeps[0];
  const mid = s.asleepAt + s.duration / 2;
  const span = (a, b) => {
    let deep = 0;
    let rem = 0;
    for (const m of r.minutes) {
      if (m.t < a || m.t >= b) continue;
      if (m.stage === "deep") deep += 1 / 60;
      if (m.stage === "rem") rem += 1 / 60;
    }
    return { deep, rem };
  };
  const first = span(s.asleepAt, mid);
  const second = span(mid, s.wokeAt);
  assert.ok(first.deep > second.deep * 1.5, `deep ${first.deep.toFixed(2)} vs ${second.deep.toFixed(2)}`);
  assert.ok(second.rem > first.rem * 1.5, `rem ${first.rem.toFixed(2)} vs ${second.rem.toFixed(2)}`);
});

test("sleep never runs past the alarm", () => {
  const r = night();
  assert.ok(r.totalSleep <= 8.0001, `slept ${r.totalSleep}`);
  for (const m of r.minutes) if (m.t >= 31) assert.equal(m.stage, "awake");
});

test("a longer day makes sleep come faster and go deeper", () => {
  const rested = night({ pressureAtStart: 0.2, seed: 4 });
  const tired = night({ pressureAtStart: 0.75, seed: 4 });
  assert.ok(tired.sleeps[0].latency <= rested.sleeps[0].latency, "tired falls asleep at least as fast");
  assert.ok(tired.deep > rested.deep, `deep ${tired.deep.toFixed(2)} vs ${rested.deep.toFixed(2)}`);
});

test("a short night costs deep sleep less than it costs dreaming sleep", () => {
  // Cut the night in half and the body protects slow-wave sleep: it is REM,
  // which lives in the hours before the alarm, that is lost first.
  const full = night({ seed: 6 });
  const short = night({ opportunities: [{ toBed: 26, alarm: 31, useAlarm: true }], seed: 6 });
  const deepKept = short.deep / full.deep;
  const remKept = short.rem / full.rem;
  assert.ok(deepKept > remKept, `deep kept ${deepKept.toFixed(2)}, rem kept ${remKept.toFixed(2)}`);
});

test("caffeine halves every five hours and delays sleep", () => {
  // Measured once the drink is fully absorbed, so this is elimination alone.
  const c3 = caffeineAt(23, [{ at: 20, mg: 200 }]);
  const c8 = caffeineAt(28, [{ at: 20, mg: 200 }]);
  assert.ok(Math.abs(c8 / c3 - 0.5) < 0.03, `ratio ${(c8 / c3).toFixed(3)}`);
  let withCoffee = 0;
  let without = 0;
  for (let seed = 1; seed <= 6; seed++) {
    withCoffee += night({ seed, caffeine: [{ at: 20, mg: 200 }] }).sleeps[0].latency;
    without += night({ seed }).sleeps[0].latency;
  }
  assert.ok(withCoffee > without + 20, `late coffee adds ${((withCoffee - without) / 6).toFixed(0)} min per night`);
});

test("the body clock bottoms out in the small hours and peaks in the evening", () => {
  let low = 0;
  let high = 0;
  for (let h = 0; h < 24; h += 0.25) {
    if (circadian(h, 5) < circadian(low, 5)) low = h;
    if (circadian(h, 5) > circadian(high, 5)) high = h;
  }
  assert.ok(low >= 2 && low <= 6, `trough at ${low}`);
  assert.ok(high >= 16 && high <= 22, `peak at ${high}`);
});

test("the same seed gives the same night, twice", () => {
  const a = night({ seed: "repeat" });
  const b = night({ seed: "repeat" });
  assert.equal(a.totalSleep, b.totalSleep);
  assert.equal(a.deep, b.deep);
});
