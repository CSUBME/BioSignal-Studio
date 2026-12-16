export const sources = [
  "ECG",
  "EEG",
  "EMG",
  "Sine",
  "Cosine",
  "Composite",
] as const;
export const filters = [
  "Low-pass",
  "High-pass",
  "Band-pass",
  "Notch",
  "Moving average",
  "Weighted average",
  "Ensemble",
] as const;
export type Config = {
  source: (typeof sources)[number];
  filter: (typeof filters)[number];
  fs: number;
  seconds: number;
  amp: number;
  hz: number;
  seed: number;
  snr: number;
  white: boolean;
  drift: boolean;
  line: number;
  width: number;
  low: number;
  high: number;
  trials: number;
};
export const initial: Config = {
  source: "ECG",
  filter: "Low-pass",
  fs: 500,
  seconds: 5,
  amp: 1,
  hz: 1.2,
  seed: 42,
  snr: 8,
  white: true,
  drift: false,
  line: 50,
  width: 61,
  low: 35,
  high: 80,
  trials: 16,
};
export const limits = {
  fs: [128, 4096],
  seconds: [1, 16],
  amp: [0.01, 1000],
  hz: [0.1, 2047],
  snr: [-20, 60],
  seed: [0, 2147483647],
  width: [3, 201],
  low: [0.1, 2047],
  high: [0.1, 2047],
  trials: [2, 64],
} as const;
export function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason);
}
export function validate(c: Config) {
  check(
    c &&
      sources.includes(c.source) &&
      filters.includes(c.filter) &&
      [0, 50, 60].includes(c.line) &&
      typeof c.white === "boolean" &&
      typeof c.drift === "boolean",
    "Invalid configuration / 配置格式错误",
  );
  for (const k of Object.keys(limits) as (keyof typeof limits)[]) {
    const [a, b] = limits[k];
    check(
      Number.isFinite(c[k]) && c[k] >= a && c[k] <= b,
      k + " ∈ [" + a + ", " + b + "]",
    );
  }
  check(
    [c.seed, c.fs, c.trials, c.width].every(Number.isInteger) &&
      c.width % 2 === 1,
    "Integer settings required, odd window / 请输入整数及奇数窗口",
  );
  check(
    c.hz * (c.source === "Composite" ? 3 : c.source === "EEG" ? 1.8 : 1) <
      c.fs / 2,
    "Highest tone must be below Fs/2 / 频率过高",
  );
  check(c.source !== "ECG" || (c.hz >= 0.5 && c.hz <= 3), "ECG 0.5–3 Hz");
  const band = c.filter === "Band-pass" || c.filter === "Notch";
  if (band || c.filter.endsWith("-pass"))
    check(
      c.low < c.fs / 2 && (!band || (c.high > c.low && c.high < c.fs / 2)),
      "Cutoffs must increase below Fs/2 / 截止频率须递增且低于采样率一半",
    );
}
const tau = 2 * Math.PI;
export const seq = (n: number, fn: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => fn(i));
export const power = (x: number[]) =>
  x.reduce((s, v) => s + v * v, 0) / x.length;
function normal(seed: number) {
  let state = seed >>> 0;
  function uniform() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  }
  return () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(tau * uniform());
}
export function generate(c: Config) {
  validate(c);
  const random = normal(c.seed ^ 0x7483);
  return seq(Math.round(c.fs * c.seconds), (i) => {
    const t = i / c.fs,
      p = (t * c.hz) % 1,
      w = tau * c.hz * t;
    const g = (m: number, d: number) => Math.exp(-0.5 * ((p - m) / d) ** 2);
    let y: number;
    switch (c.source) {
      case "ECG":
        y =
          0.12 * g(0.16, 0.032) -
          0.15 * g(0.27, 0.01) +
          g(0.3, 0.012) -
          0.25 * g(0.33, 0.014) +
          0.28 * g(0.58, 0.065);
        break;
      case "EEG":
        y = 0.65 * Math.sin(w) + 0.25 * Math.sin(1.8 * w) + 0.1 * random();
        break;
      case "EMG":
        y =
          (0.1 + 0.9 * Math.sin(Math.PI * 0.8 * t) ** 6) *
          (0.6 * random() + 0.4 * Math.cos(w));
        break;
      case "Sine":
        y = Math.sin(w);
        break;
      case "Cosine":
        y = Math.cos(w);
        break;
      case "Composite":
        y = (Math.sin(w) + 0.5 * Math.cos(3 * w)) / 1.5;
    }
    return c.amp * y;
  });
}
export function observe(x: number[], c: Config, trial = 0) {
  validate(c);
  if (!c.white && !c.line && !c.drift) return x.slice();
  const rnd = normal((c.seed + Math.imul(0x9e3779b9, trial)) >>> 0);
  const noise = x.map(
    (_, i) =>
      (c.white ? rnd() : 0) +
      (c.drift ? 0.8 * Math.sin((tau * 0.3 * i) / c.fs) : 0) +
      (c.line ? 0.7 * Math.sin((tau * c.line * i) / c.fs) : 0),
  );
  const scale = Math.sqrt((power(x) / power(noise)) * 10 ** (-c.snr / 10));
  check(
    Number.isFinite(scale) && scale > 0,
    "Undefined noise scaling / 信号功率为零",
  );
  return x.map((v, i) => v + scale * noise[i]);
}
export function ensemble(rows: number[][]) {
  check(
    rows.length >= 2 &&
      rows[0].length &&
      rows.every(
        (x) => x.length === rows[0].length && x.every(Number.isFinite),
      ),
    "Need aligned observations / 需要等长多次观测",
  );
  return rows[0].map(
    (_, i) => rows.reduce((s, r) => s + r[i], 0) / rows.length,
  );
}
export function kernel(c: Config) {
  validate(c);
  const n = c.width,
    m = (n - 1) / 2;
  const norm = (a: number[]) => {
    const s = a.reduce((x, y) => x + y, 0);
    return a.map((v) => v / s);
  };
  const lp = (f: number) =>
    norm(
      seq(n, (i) => {
        const k = i - m;
        return (
          (0.54 - 0.46 * Math.cos((tau * i) / (n - 1))) *
          (k ? Math.sin((tau * f * k) / c.fs) / (Math.PI * k) : (2 * f) / c.fs)
        );
      }),
    );
  const invert = (a: number[]) => a.map((v, i) => +(i === m) - v);
  switch (c.filter) {
    case "Moving average":
      return seq(n, () => 1 / n);
    case "Weighted average":
      return norm(seq(n, (i) => m + 1 - Math.abs(i - m)));
    case "Low-pass":
      return lp(c.low);
    case "High-pass":
      return invert(lp(c.low));
    case "Band-pass":
    case "Notch": {
      const lo = lp(c.low),
        bp = lp(c.high).map((v, i) => v - lo[i]);
      return c.filter === "Notch" ? invert(bp) : bp;
    }
    case "Ensemble":
      return null;
  }
}
export function apply(x: number[], h: number[]) {
  check(
    x.length > 1 &&
      h.length % 2 === 1 &&
      h.every(Number.isFinite) &&
      x.every(Number.isFinite),
    "Invalid convolution / 无效卷积",
  );
  const period = 2 * (x.length - 1);
  return x.map((_, i) =>
    h.reduce((s, a, k) => {
      const j = Math.abs(i + (h.length - 1) / 2 - k) % period;
      return s + a * x[Math.min(j, period - j)];
    }, 0),
  );
}
export function metrics(ref: number[] | null, x: number[]) {
  if (!ref) return null;
  check(
    ref.length &&
      ref.length === x.length &&
      x.every(Number.isFinite) &&
      ref.every(Number.isFinite),
    "Length or value error / 长度或数值错误",
  );
  const mse = power(x.map((v, i) => v - ref[i])),
    p = power(ref);
  return {
    mse,
    rmse: Math.sqrt(mse),
    snr: p === 0 ? null : 10 * Math.log10(p / mse),
  };
}
// Iterative, radix-2 decimation in time. Preserve original length for amplitude.
export function spectrum(x: number[], fs: number, response = false) {
  check(
    x.length >= 2 &&
      x.length <= 65536 &&
      x.every(Number.isFinite) &&
      Number.isFinite(fs) &&
      fs > 0,
    "Invalid FFT / 无效频谱输入",
  );
  const n = 2 ** Math.ceil(Math.log2(Math.max(response ? 4096 : 2, x.length)));
  const re = seq(n, (i) => x[i] ?? 0),
    im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let size = 2; size <= n; size *= 2) {
    for (let k = 0; k < size / 2; k++) {
      const a = Math.cos((-tau * k) / size),
        b = Math.sin((-tau * k) / size);
      for (let i = k; i < n; i += size) {
        const j = i + size / 2,
          u = re[j] * a - im[j] * b,
          v = re[j] * b + im[j] * a;
        re[j] = re[i] - u;
        im[j] = im[i] - v;
        re[i] += u;
        im[i] += v;
      }
    }
  }
  return {
    f: seq(n / 2 + 1, (k) => (fs * k) / n),
    y: seq(n / 2 + 1, (k) => {
      const mag = Math.hypot(re[k], im[k]);
      return response
        ? 20 * Math.log10(Math.max(1e-6, mag))
        : (mag * (k === 0 || k === n / 2 ? 1 : 2)) / x.length;
    }),
  };
}
export function experiment(c: Config, imported?: number[]) {
  validate(c);
  if (imported)
    check(
      imported.length >= 16 &&
        imported.length <= 65536 &&
        imported.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e9),
      "Invalid CSV / 无效数据",
    );
  const ref = imported ? null : generate(c),
    raw = ref ? observe(ref, c) : imported!;
  const h = kernel(c);
  if (!h)
    check(
      ref && c.white,
      "Ensemble requires synthetic data and white noise / 集合平均需要合成信号和白噪声",
    );
  const out = h
    ? apply(raw, h)
    : ensemble(
        Array.from({ length: c.trials }, (_, i) =>
          i ? observe(ref!, c, i) : raw,
        ),
      );
  const input = metrics(ref, raw),
    output = metrics(ref, out);
  const gain =
    input?.snr != null && output?.snr != null && Number.isFinite(input.snr)
      ? output.snr - input.snr
      : null;
  return {
    ref,
    raw,
    out,
    h,
    input,
    output,
    gain,
    time: seq(raw.length, (i) => i / c.fs),
  };
}
