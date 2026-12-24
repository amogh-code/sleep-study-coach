/**
 * The coach, and the one claim this whole project rests on.
 *
 * If sleep really settles a fresh memory, then a planner that knows it should
 * put work *before* a night rather than after it, and it should beat
 * cramming. If sleep does nothing, the same planner should stop caring about
 * bedtimes. Both have to be true, or the result is a story rather than a
 * finding.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { makePlan, evaluate, baselines, nightCount } from "../docs/js/engine/coach.js";
import { defaultModel } from "../docs/js/engine/memory.js";
import { typicalSleeper } from "../docs/js/engine/night.js";
import { hourOfDay } from "../docs/js/engine/clock.js";

const items = Array.from({ length: 24 }, (_, i) => ({
  id: `i${i}`,
  front: `item ${i}`,
  difficulty: 0.85 + (i % 5) * 0.08,
}));

const brief = (over = {}) => ({
  items,
  start: 9,            // 9 am on day zero
  exam: 3 * 24 + 9,    // 9 am three days later
  budget: 6,
  blockLength: 1,
  earliestHour: 8,
  latestHour: 22,
  sleeper: typicalSleeper,
  usualBedtime: 23,
  usualWake: 7,
  seed: 4,
  ...over,
});

test("the coach beats both an all-nighter and an even spread", () => {
  const b = brief();
  const plan = makePlan(b);
  const base = baselines(b);
  for (const [name, p] of Object.entries(base)) {
    assert.ok(plan.score > p.score, `coach ${plan.score.toFixed(3)} vs ${name} ${p.score.toFixed(3)}`);
  }
});

test("the all-nighter actually costs the night before the exam", () => {
  // The last bedtime in the list is the night AFTER the exam, so moving that
  // one costs nothing. The night that has to shrink is the last one that ends
  // before the exam.
  const b = brief();
  const base = baselines(b);
  const all = base["All-nighter"];
  const spread = base["Evenly spread"];
  const lastNight = all.sleepPerNight.at(-1);
  assert.ok(lastNight < 5, `slept ${lastNight?.toFixed(1)} h before the exam`);
  assert.ok(lastNight < spread.sleepPerNight.at(-1), "the all-nighter must sleep less than the even spread");
  assert.ok(all.alertnessAtExam < spread.alertnessAtExam, "and sit the exam less awake");
});

test("the coach never schedules work in the small hours", () => {
  const plan = makePlan(brief());
  for (const block of plan.blocks) {
    const h = hourOfDay(block.at);
    assert.ok(h >= 8 && h <= 22, `block at ${h.toFixed(1)}`);
  }
});

test("sleeping soon after learning beats sleeping late, over the same 24 hours", () => {
  // Payne and colleagues' design, run inside the engine. Two people study the
  // same thing and are tested exactly 24 hours later. One studies in the
  // evening and sleeps three hours later; the other studies in the morning
  // and stays up for fourteen. Same gap, same sleep, different order.
  const run = (bonus) => {
    const model = { ...defaultModel, sleepBonus: bonus };
    const evening = brief({ model, start: 20, exam: 20 + 24, budget: 2 });
    const morning = brief({ model, start: 9, exam: 9 + 24, budget: 2 });
    const beds = [23, 23];
    return (
      evaluate(evening, [{ at: 20, length: 1 }, { at: 21, length: 1 }], beds).score -
      evaluate(morning, [{ at: 9, length: 1 }, { at: 10, length: 1 }], beds).score
    );
  };
  const off = run(1);
  const on = run(1.35);
  assert.ok(on > off, `sleep-soon advantage ${on.toFixed(4)} with the bonus, ${off.toFixed(4)} without`);
  // The part the sleep bonus is responsible for, on its own, is about one
  // point of recall - the same size as the effect measured on real review
  // logs in research/duolingo.
  const attributable = on - off;
  assert.ok(attributable > 0.002 && attributable < 0.05, `attributable ${attributable.toFixed(4)}`);
});

test("the stronger sleep is, the later in the day the coach studies", () => {
  // This is the behaviour that makes the engine falsifiable. If the sleep
  // benefit is real, work belongs in front of a night. If it is zero, the
  // coach should spread work through the day and leave bedtime alone.
  const meanHour = (plan) => {
    const hours = plan.blocks.map((b) => hourOfDay(b.at)).sort((a, b) => a - b);
    return hours.reduce((a, b) => a + b, 0) / hours.length;
  };
  const across = (bonus) => {
    let total = 0;
    for (const seed of [4, 11, 23]) {
      total += meanHour(makePlan(brief({ seed, model: { ...defaultModel, sleepBonus: bonus } })));
    }
    return total / 3;
  };
  const off = across(1);
  const on = across(1.9);
  assert.ok(on > off + 0.75, `mean study hour ${off.toFixed(1)} with no sleep benefit, ${on.toFixed(1)} with a strong one`);
});

test("the same hours spread over more days are worth more", () => {
  const short = evaluateFixed(brief({ start: 2 * 24 + 9 }));
  const long = evaluateFixed(brief({ start: 9 }));
  assert.ok(long > short, `three days ${long.toFixed(3)} vs one day ${short.toFixed(3)}`);
  function evaluateFixed(b) {
    return makePlan(b).score;
  }
});

test("more study hours never score worse", () => {
  let last = 0;
  for (const budget of [2, 4, 6, 8]) {
    const s = makePlan(brief({ budget })).score;
    assert.ok(s >= last - 0.02, `budget ${budget} scored ${s.toFixed(3)} after ${last.toFixed(3)}`);
    last = s;
  }
});

test("an empty plan scores nothing and nights alone cannot teach you", () => {
  const b = brief();
  const nothing = evaluate(b, [], Array.from({ length: nightCount(b) }, () => 23));
  assert.equal(nothing.score, 0);
});

test("the same brief gives the same plan twice", () => {
  const a = makePlan(brief());
  const c = makePlan(brief());
  assert.deepEqual(a.blocks, c.blocks);
  assert.equal(a.score, c.score);
});
