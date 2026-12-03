import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { chooseSequence, duration, makeFrame, makeSequenceFrame, sceneDuration } from "./assets/humanoid-model.mjs";

const sequences = [0.25, 0.75].flatMap((style) =>
  [0.1, 0.45, 0.8].map((action) => {
    let call = 0;
    return chooseSequence(() => (call++ ? action : style));
  })
);

test("each visit includes all three actions and alternates drawing styles", () => {
  for (const sequence of sequences) {
    assert.deepEqual(sequence.map((scene) => scene.action).sort(), ["juggle", "lift", "walk"]);
    assert.notEqual(sequence[0].style, sequence[1].style);
    assert.notEqual(sequence[1].style, sequence[2].style);
  }
  assert.equal(new Set(sequences.map((s) => `${s[0].action}:${s[0].style}`)).size, 6);
});

test("scene changes pass continuously through the same noise cloud", () => {
  for (const sequence of sequences) {
    for (const boundary of [sceneDuration, sceneDuration * 2]) {
      const before = makeSequenceFrame(sequence, boundary - 0.00001);
      const after = makeSequenceFrame(sequence, boundary + 0.00001);
      const byId = new Map(after.dots.map((dot) => [dot.id, dot]));
      for (const dot of before.dots) {
        const next = byId.get(dot.id);
        assert.ok(Math.hypot(dot.x - next.x, dot.y - next.y) < 0.001);
        assert.ok(Math.abs(dot.alpha - next.alpha) < 0.00001);
        assert.ok(Math.abs(dot.radius - next.radius) < 0.00001);
        assert.equal(dot.color, next.color);
      }
      for (const key of Object.keys(before.camera)) assert.ok(Math.abs(before.camera[key] - after.camera[key]) < 0.001);
    }
    const final = makeSequenceFrame(sequence, duration);
    assert.equal(final.phase, "still");
    assert.deepEqual(final, makeSequenceFrame(sequence, duration + 100));
  }
});

test("particles stay finite and inside the desktop artwork at every scene phase", () => {
  for (const sequence of sequences) {
    for (let time = 0; time <= duration; time += 0.5) {
      const frame = makeSequenceFrame(sequence, time);
      for (const width of [106, 146, 226, 300]) {
        const scale = Math.min((width - 12) / frame.camera.horizontalSpan, 345 / frame.camera.verticalSpan, 2.4);
        for (const dot of frame.dots) {
          const x = width / 2 + (dot.x - frame.camera.x) * scale;
          const y = 365 * 0.52 + (dot.y + frame.camera.y) * scale;
          const r = dot.radius * scale;
          assert.ok(Number.isFinite(x + y + r));
          assert.ok(x - r >= 0 && x + r <= width && y - r >= 0 && y + r <= 365, `${frame.style}/${frame.action} at ${time}s`);
        }
      }
    }
  }
});

test("the cube rises and the juggling balls move before settling into the hands", () => {
  const center = (frame, ball) => {
    const dots = frame.dots.filter((dot) => dot.id >= 3600 && (ball === undefined || dot.id % 3 === ball));
    return dots.reduce((sum, dot) => sum + dot.y / dots.length, 0);
  };
  for (const style of ["quiet", "woven"]) {
    assert.ok(center(makeFrame(style, 3, "lift")) - center(makeFrame(style, 8, "lift")) > 90);
    for (const ball of [0, 1, 2]) {
      assert.ok(Math.abs(center(makeFrame(style, 4, "juggle"), ball) - center(makeFrame(style, 4.5, "juggle"), ball)) > 5);
      assert.ok(center(makeFrame(style, 12, "juggle"), ball) > -145);
    }
  }
});

// Exercise the real playback controller with a controlled browser clock and observers.
function playback({ reduced = false, narrow = false } = {}) {
  const listeners = new Map(),
    queries = new Map(),
    pending = new Map(),
    times = [];
  let serial = 0,
    intersect;
  const button = {
    hidden: true,
    label: "Pause humanoid animation",
    addEventListener: (type, callback) => listeners.set(`button:${type}`, callback),
    setAttribute: (_, value) => (button.label = value),
  };
  const context = new Proxy({}, { get: (_, key) => (key === "canvas" ? {} : () => {}) });
  const canvas = { getContext: () => context };
  const artwork = {
    dataset: {},
    querySelector: (selector) => (selector === "button" ? button : canvas),
    getBoundingClientRect: () => ({ width: 300, height: 365 }),
    classList: { add() {} },
  };
  const document = {
    hidden: false,
    querySelector: () => artwork,
    addEventListener: (type, callback) => listeners.set(type, callback),
  };
  const source = readFileSync(new URL("assets/humanoid.mjs", import.meta.url), "utf8").replace(/^import .*;\n/, "");
  runInNewContext(source, {
    chooseSequence: () => sequences[0],
    duration,
    makeSequenceFrame: (_, elapsed) => {
      times.push(elapsed);
      return { dots: [], lines: [], camera: { horizontalSpan: 108, verticalSpan: 210, x: 10, y: 91 } };
    },
    document,
    window: { addEventListener: (type, callback) => listeners.set(type, callback) },
    devicePixelRatio: 1,
    getComputedStyle: () => ({ getPropertyValue: () => "#000" }),
    matchMedia: (query) => {
      const item = {
        matches: query.includes("reduced-motion") ? reduced : query.includes("max-width") ? narrow : false,
        addEventListener: (_, callback) => (item.change = callback),
      };
      queries.set(query, item);
      return item;
    },
    requestAnimationFrame: (callback) => (pending.set(++serial, callback), serial),
    cancelAnimationFrame: (id) => pending.delete(id),
    ResizeObserver: class {
      observe() {}
    },
    IntersectionObserver: class {
      constructor(callback) {
        intersect = callback;
      }
      observe() {}
    },
  });
  return {
    artwork,
    button,
    times,
    pending,
    document,
    queries,
    event: (name) => listeners.get(name)(),
    visibility: (visible) => intersect([{ isIntersecting: visible }]),
    tick: (now) => {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback(now));
    },
  };
}

test("clicking pauses the current frame and resuming excludes the paused time", () => {
  const p = playback();
  p.visibility(true);
  p.tick(1000);
  p.tick(6000);
  assert.equal(p.times.at(-1), 5);
  p.event("button:click");
  assert.equal(p.artwork.dataset.motion, "paused");
  assert.equal(p.button.label, "Resume humanoid animation");
  p.tick(20000);
  assert.equal(p.pending.size, 0);
  assert.equal(p.times.at(-1), 5);
  p.event("button:click");
  p.tick(25000);
  p.tick(26000);
  assert.equal(p.times.at(-1), 6);
  p.tick(56000);
  assert.equal(p.artwork.dataset.motion, "still");
  assert.equal(p.pending.size, 0);
  assert.equal(p.button.hidden, true);
  p.visibility(false);
  p.visibility(true);
  assert.equal(p.pending.size, 0);
});

test("reduced motion, narrow screens, scrolling away and hidden tabs stop playback", () => {
  for (const options of [{ reduced: true }, { narrow: true }]) {
    const p = playback(options);
    p.visibility(true);
    assert.equal(p.artwork.dataset.motion, "still");
    assert.equal(p.pending.size, 0);
  }
  for (const stop of [
    (p) => p.visibility(false),
    (p) => {
      p.document.hidden = true;
      p.event("visibilitychange");
    },
    (p) => {
      const query = p.queries.get("(prefers-reduced-motion: reduce)");
      query.matches = true;
      query.change();
    },
    (p) => p.event("pagehide"),
  ]) {
    const p = playback();
    p.visibility(true);
    p.tick(1000);
    stop(p);
    assert.equal(p.times.at(-1), duration);
    assert.equal(p.pending.size, 0);
    assert.equal(p.button.hidden, true);
  }
});
