/**
 * The dreaming network.
 *
 * The claim under test is the whole room: a network that cannot finish its
 * own pictures can finish them after a night, with nothing added but sleep.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { DreamNet, SIDE, UNITS, fromMask, similarity, nightSchedule } from "../docs/js/engine/dream.js";
import { Rng } from "../docs/js/engine/rng.js";

/** A few shapes to learn: blobs, bars and rings, drawn on the grid. */
function shape(kind, seed) {
  const r = new Rng(seed);
  const mask = new Uint8Array(UNITS);
  const cx = r.between(12, 28);
  const cy = r.between(12, 28);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      let on = false;
      if (kind === 0) on = d < 9 && d > 5;
      else if (kind === 1) on = Math.abs(dx) < 3 || Math.abs(dy) < 3;
      else if (kind === 2) on = Math.abs(dx) + Math.abs(dy) < 11 && Math.abs(dx) + Math.abs(dy) > 7;
      else on = d < 7;
      if (on) mask[y * SIDE + x] = 1;
    }
  }
  return fromMask(mask);
}

function loaded(count, seed = 1) {
  const net = new DreamNet(seed);
  for (let i = 0; i < count; i++) net.learn(shape(i % 4, seed * 100 + i));
  return net;
}

function sleep(net, cycles = 6) {
  for (const beat of nightSchedule(net.stored.length, cycles)) {
    if (beat.phase === "deep") net.deepBeat(beat.index);
    else net.remBeat();
  }
}

test("one or two pictures it can do awake", () => {
  const net = loaded(2);
  assert.ok(net.recallAll().mean > 0.8);
});

test("pile on more and it jams: that is the failure sleep has to fix", () => {
  const net = loaded(10);
  assert.ok(net.recallAll().mean < 0.6, `awake recall ${net.recallAll().mean.toFixed(2)}`);
});

test("a night fixes it", () => {
  for (const seed of [1, 2, 3]) {
    const net = loaded(10, seed);
    const before = net.recallAll().mean;
    sleep(net);
    const after = net.recallAll().mean;
    assert.ok(after > before + 0.3, `seed ${seed}: ${before.toFixed(2)} -> ${after.toFixed(2)}`);
    assert.ok(after > 0.68, `seed ${seed}: only reached ${after.toFixed(2)}`);
  }
});

test("dreaming alone helps, and so does replay alone, but the night does both", () => {
  const base = loaded(10, 7);
  const before = base.recallAll().mean;

  const remOnly = base.clone(7);
  for (let i = 0; i < 220; i++) remOnly.remBeat();

  const deepOnly = base.clone(7);
  for (let i = 0; i < 60; i++) deepOnly.deepBeat(i % 10);

  const whole = base.clone(7);
  sleep(whole);

  assert.ok(remOnly.recallAll().mean > before, "dreaming alone helps");
  assert.ok(deepOnly.recallAll().mean > before, "replay alone helps");
  assert.ok(whole.recallAll().mean >= Math.max(remOnly.recallAll().mean, deepOnly.recallAll().mean) - 0.03);
});

test("dreaming cannot run away with itself", () => {
  // The unlearning rule only touches attractors deeper than the floor, so a
  // night that never ends still leaves the pictures standing.
  const net = loaded(8, 5);
  sleep(net);
  const afterOneNight = net.recallAll().mean;
  for (let i = 0; i < 2500; i++) net.remBeat();
  const afterTooMuch = net.recallAll().mean;
  assert.ok(afterTooMuch > afterOneNight - 0.12, `${afterOneNight.toFixed(2)} -> ${afterTooMuch.toFixed(2)}`);
});

test("it finishes the half it was never shown, not the half it was given", () => {
  const net = loaded(8, 9);
  sleep(net);
  const { state, score } = net.recall(0);
  assert.ok(score > 0.7);
  // The visible half must be untouched.
  const target = net.stored[0];
  for (let i = 0; i < UNITS; i++) if (i % SIDE < SIDE / 2) assert.equal(state[i], target[i]);
});

test("the same night twice gives the same dream", () => {
  const a = loaded(6, 2);
  const b = loaded(6, 2);
  sleep(a);
  sleep(b);
  assert.equal(a.recallAll().mean, b.recallAll().mean);
});

test("similarity behaves", () => {
  const p = shape(0, 1);
  assert.ok(Math.abs(similarity(p, p) - 1) < 1e-9);
  const flipped = p.map((v) => -v);
  assert.ok(similarity(p, flipped) < -0.99);
});
