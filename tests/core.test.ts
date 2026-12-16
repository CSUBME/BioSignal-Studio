import { describe, it, expect } from "vitest";
import {
  generate,
  experiment,
  ensemble,
  apply,
  metrics,
  initial,
  kernel,
  sources,
  spectrum,
  observe,
  power,
  type Config,
} from "../src/core";
import { readCsv, readConfig, csv, preset } from "../src/io";
const c = {
  ...initial,
  fs: 512,
  hz: 16,
  source: "Sine" as const,
  seconds: 2,
  line: 0,
};
const x = generate(c);
describe("teaching signals", () => {
  it.each(sources)("%s deterministic and linear in amplitude", (source) => {
    const p = { ...initial, source };
    expect(generate({ ...p, amp: 2 })).toEqual(generate(p).map((y) => 2 * y));
  });
  it("known waveforms", () => {
    expect(x[8]).toBeCloseTo(1, 12);
    expect(generate({ ...c, source: "Cosine" })[0]).toBe(1);
    expect(generate({ ...c, source: "Composite" })[0]).toBeCloseTo(1 / 3);
  });
});
describe("one-sided FFT", () => {
  it("locates bin and preserves peak", () => {
    const { f, y } = spectrum(
      x.map((v) => 3 * v),
      512,
    );
    expect(f[y.indexOf(Math.max(...y))]).toBe(16);
    expect(y[32]).toBeCloseTo(3, 12);
  });
  it("keeps DC and Nyquist single", () =>
    expect(spectrum([3, 1, 3, 1], 4).y).toEqual([2, 0, 1]));
  it("pads without diluting DC", () =>
    expect(spectrum([1, 1, 1], 3).y[0]).toBe(1));
  it("matches direct DFT for short, non-dyadic data", () => {
    const y = [1, 2, -1, -3, 4];
    spectrum(y, 8).y.forEach((v, k) => {
      const dot = (fn: (v: number) => number) =>
        y.reduce((a, b, i) => a + b * fn((2 * Math.PI * k * i) / 8), 0);
      expect(v).toBeCloseTo(
        (Math.hypot(dot(Math.sin), dot(Math.cos)) * (k && k !== 4 ? 2 : 1)) / 5,
        12,
      );
    });
  });
});
describe("noise and metrics", () => {
  it.each([0, 50, 60])("exact composite noise power, mains %i", (line) => {
    const p = { ...c, drift: true, line };
    const a = observe(x, p);
    expect(power(a.map((v, i) => v - x[i]))).toBeCloseTo(0.5 * 10 ** -0.8, 12);
    expect(metrics(x, a)?.snr).toBeCloseTo(8, 11);
    expect(observe(x, p)).toEqual(a);
    expect(observe(x, p, 1)).not.toEqual(a);
  });
  it.each([50, 60])("mains peak at %i Hz", (line) => {
    const a = observe(x, { ...c, white: false, line });
    const { f, y } = spectrum(
      a.map((v, i) => v - x[i]),
      512,
    );
    expect(f[y.indexOf(Math.max(...y))]).toBe(line);
  });
  it("drift at 0.3 Hz", () => {
    const a = observe(x, { ...c, white: false, drift: true });
    expect((a[256] - x[256]) / (a[128] - x[128])).toBeCloseTo(
      Math.sin(0.3 * Math.PI) / Math.sin(0.15 * Math.PI),
      10,
    );
  });
  it("known MSE, RMSE and SNR", () =>
    expect(metrics([2, 2], [1, 3])).toEqual({
      mse: 1,
      rmse: 1,
      snr: 10 * Math.log10(4),
    }));
  it("handles perfect, zero and missing references", () => {
    expect(metrics(x, x)?.snr).toBe(Infinity);
    expect(metrics([0], [1])?.snr).toBeNull();
    expect(experiment({ ...initial, white: false, line: 0 }).gain).toBeNull();
    expect(experiment(c, x).output).toBeNull();
  });
  it("ensemble is across aligned trials", () => {
    expect(
      ensemble([
        [1, 8],
        [3, 4],
      ]),
    ).toEqual([2, 6]);
    const p = { ...c, filter: "Ensemble" as const, trials: 16 };
    const r = experiment(p);
    expect(r.out).toEqual(
      ensemble(Array.from({ length: 16 }, (_, i) => observe(x, p, i))),
    );
    expect(r.gain).toBeGreaterThan(10);
    expect(r.gain).toBeLessThan(14);
    expect(() => experiment(p, x)).toThrow();
  });
});
describe("centered kernels", () => {
  it("reflects without duplicating endpoints", () => {
    expect(apply([1, 2, 3], [0.25, 0.5, 0.25])).toEqual([1.5, 2, 2.5]);
    expect(apply([1, 1], kernel({ ...c, width: 201 })!)[0]).toBeCloseTo(1, 12);
  });
  it("normalized moving averages", () => {
    expect(kernel({ ...c, width: 3, filter: "Moving average" })).toEqual([
      1 / 3,
      1 / 3,
      1 / 3,
    ]);
    expect(kernel({ ...c, width: 3, filter: "Weighted average" })).toEqual([
      0.25, 0.5, 0.25,
    ]);
  });
  it.each([
    ["Low-pass", 10, 100],
    ["High-pass", 100, 10],
    ["Band-pass", 60, 10],
    ["Notch", 10, 60],
  ] as const)("%s pass and stop", (filter, pass, stop) => {
    const h = kernel({ ...c, width: 151, low: 40, high: 80, filter })!;
    const { y } = spectrum(h, 512, true);
    expect(Math.abs(y[pass * 8])).toBeLessThan(0.1);
    expect(y[stop * 8]).toBeLessThan(-45);
    expect(h).toHaveLength(151);
    h.forEach((v, i) => expect(v).toBeCloseTo(h[150 - i], 13));
  });
  it("stable at upper bounds", () => {
    const r = experiment({
      ...c,
      fs: 4096,
      seconds: 16,
      width: 201,
      snr: -20,
      amp: 1000,
    });
    expect(r.out.every(Number.isFinite)).toBe(true);
    expect(r.input?.snr).toBeCloseTo(-20, 10);
  });
});
it.each([
  { width: 4 },
  { width: 1 },
  { seed: -1 },
  { fs: 127 },
  { hz: 256 },
  { amp: NaN },
  { seconds: Infinity },
  { low: 256 },
  { filter: "Notch", high: 30 },
  { line: 90 },
  { trials: 1 },
  { source: "Composite", hz: 100 },
])("reject %j", (bad) =>
  expect(() => experiment({ ...c, ...bad } as Config)).toThrow(),
);
it("rejects malformed vectors", () => {
  for (const call of [
    () => apply([1], [1]),
    () => spectrum([], 1),
    () => ensemble([[1], [1, 2]]),
    () => metrics([1], []),
    () => experiment(c, [NaN]),
  ])
    expect(call).toThrow();
});
it("CSV round-trip imports only measured input", () => {
  const r = experiment(c);
  const a = readCsv(csv(r));
  expect(a.fs).toBe(c.fs);
  expect(a.values).toEqual(r.raw);
  expect(experiment(c, a.values).input).toBeNull();
  expect(readCsv("signal\n" + x.join("\n")).fs).toBeNull();
});
it("rejects malformed CSV", () => {
  const good = Array.from({ length: 16 }, (_, i) => i / 512 + ",0").join("\n");
  for (const data of [
    "x\n" + good,
    "signal\n1",
    "time_s,signal\n" + good.replace("0,0", "3,0"),
    "time_s,signal\n" + good.replace("0,0", "0,NaN"),
  ])
    expect(() => readCsv(data)).toThrow();
});
it("versioned parameter files", () => {
  expect(readConfig(preset(initial))).toEqual(initial);
  expect(() => readConfig("{}")).toThrow();
  expect(() => readConfig(preset({ ...c, fs: 0 }))).toThrow();
});
