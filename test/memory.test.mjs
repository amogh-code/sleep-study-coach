/** The memory model, and what it says a night is worth. */
import test from "node:test";
import assert from "node:assert/strict";
import { newTrace, recall, study, sleepOn, defaultModel, expectedScore } from "../docs/js/engine/memory.js";

const item = { id: "a", front: "kitabu", back: "book", difficulty: 1 };

test("recall falls to one half after exactly one stability", () => {
  const t = { ...newTrace("a"), stability: 20, lastSeen: 0, reviews: 1 };
  assert.ok(Math.abs(recall(t, 20) - 0.5) < 1e-9);
  assert.ok(recall(t, 0) === 1);
  assert.ok(recall(t, 200) < 0.2);
});

test("forgetting slows down, it does not keep the same rate", () => {
  const t = { ...newTrace("a"), stability: 20, lastSeen: 0, reviews: 1 };
  const firstDay = recall(t, 0) - recall(t, 24);
  const secondDay = recall(t, 24) - recall(t, 48);
  assert.ok(firstDay > secondDay * 1.6, `lost ${firstDay.toFixed(3)} then ${secondDay.toFixed(3)}`);
});

test("retrieving something you nearly lost is worth more than drilling it fresh", () => {
  const first = study(newTrace("a"), item, 0, 100).trace;
  const soon = study(first, item, 1, 100).trace;
  const late = study(first, item, 20, 100).trace;
  assert.ok(late.stability > soon.stability, `${late.stability.toFixed(1)} vs ${soon.stability.toFixed(1)}`);
});

test("studying while exhausted buys less", () => {
  const sharp = study(newTrace("a"), item, 0, 100).trace;
  const wrecked = study(newTrace("a"), item, 0, 20).trace;
  assert.ok(wrecked.stability < sharp.stability * 0.75);
});

test("a night with deep sleep strengthens a fresh memory, and a night without does not", () => {
  const fresh = study(newTrace("a"), item, 0, 100).trace;
  const slept = sleepOn(fresh, 1.5, 6);
  const sleepless = sleepOn(fresh, 0, 6);
  assert.ok(slept.stability > fresh.stability * 1.1, `${slept.stability.toFixed(1)} vs ${fresh.stability.toFixed(1)}`);
  assert.equal(sleepless.stability, fresh.stability);
});

test("the sooner you sleep after learning, the more the night is worth", () => {
  const fresh = study(newTrace("a"), item, 0, 100).trace;
  const soon = sleepOn(fresh, 1.5, 2).stability;
  const later = sleepOn(fresh, 1.5, 14).stability;
  assert.ok(soon > later, `${soon.toFixed(2)} vs ${later.toFixed(2)}`);
});

test("turn the sleep bonus off and nights stop mattering", () => {
  const off = { ...defaultModel, sleepBonus: 1 };
  const fresh = study(newTrace("a"), item, 0, 100, off).trace;
  assert.equal(sleepOn(fresh, 2, 1, off).stability, fresh.stability);
});

test("a memory can only be slept on once, not farmed night after night", () => {
  let t = study(newTrace("a"), item, 0, 100).trace;
  const after = [];
  for (let n = 0; n < 5; n++) {
    t = sleepOn(t, 1.5, 6);
    after.push(t.stability);
  }
  const firstGain = after[0] / studyStability();
  const lastGain = after[4] / after[3];
  assert.ok(lastGain < 1.02, `fifth night still multiplying by ${lastGain.toFixed(3)}`);
  assert.ok(firstGain > 1.1);
  function studyStability() {
    return study(newTrace("a"), item, 0, 100).trace.stability;
  }
});

test("a set's score is the average chance across its items", () => {
  const a = { ...newTrace("a"), stability: 10, lastSeen: 0, reviews: 1 };
  const b = { ...newTrace("b"), stability: 100, lastSeen: 0, reviews: 1 };
  assert.ok(Math.abs(expectedScore([a, b], 10) - (recall(a, 10) + recall(b, 10)) / 2) < 1e-12);
});
