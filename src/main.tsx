import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AudioLines,
  ChartNoAxesColumn,
  PanelsTopLeft,
  SlidersHorizontal,
  FolderOpen,
  Save,
  Sun,
  Moon,
  FileDown,
  Upload,
  RotateCcw,
  ShieldCheck,
  FlaskConical,
  Languages,
  ChartSpline,
} from "lucide-react";
import {
  experiment,
  spectrum,
  filters,
  sources,
  initial,
  limits,
  check,
  type Config,
} from "./core";
import { readConfig, preset, readCsv, csv, save } from "./io";
import { Plot, type Curve } from "./Plot";
import "./style.css";
const fmt = (v?: number | null) =>
  v == null || Number.isNaN(v)
    ? "—"
    : !Number.isFinite(v)
      ? "∞"
      : v !== 0 && Math.abs(v) < 0.01
        ? v.toExponential(2)
        : v.toFixed(2);
const templates: Config[] = [
  initial,
  {
    ...initial,
    source: "EEG",
    hz: 10,
    filter: "Band-pass",
    low: 8,
    high: 14,
    width: 151,
    line: 0,
    snr: 2,
  },
  {
    ...initial,
    source: "EMG",
    hz: 80,
    filter: "Notch",
    low: 43,
    high: 57,
    width: 151,
    snr: 3,
  },
  { ...initial, source: "Sine", hz: 12, filter: "Ensemble", line: 0, snr: 0 },
];
const icons = [PanelsTopLeft, Activity, ChartNoAxesColumn, ChartSpline];
function App() {
  const [zh, setZh] = useState(localStorage.lang === "zh"),
    [light, setLight] = useState(localStorage.theme === "light");
  const t = (en: string, cn: string) => (zh ? cn : en);
  useEffect(() => {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    localStorage.lang = zh ? "zh" : "en";
    localStorage.theme = light ? "light" : "dark";
  }, [zh, light]);
  const [c, set] = useState(initial),
    [view, show] = useState(0);
  const [file, load] = useState<ReturnType<typeof readCsv>>(),
    [message, tell] = useState("");
  function patch(p: Partial<Config>) {
    tell("");
    set({ ...c, ...p });
  }
  function reset(k: Config) {
    load(undefined);
    set(k);
    tell("");
    show(0);
  }
  const { r, error } = useMemo(() => {
    try {
      return { r: experiment(c, file?.values) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [c, file]);
  const unit = file ? "a.u." : "mV",
    ensemble = c.filter === "Ensemble";
  const colors = light
    ? ["#a66c28", "#1964bf", "#008066"]
    : ["#c0a177", "#54bbff", "#31e6b2"];
  const curves: Curve[] = r
    ? [
        {
          name: t("Input", "输入"),
          x: r.time,
          y: r.raw,
          color: colors[0],
          width: 1,
        },
        ...(r.ref
          ? [
              {
                name: t("Reference", "参考"),
                x: r.time,
                y: r.ref,
                color: colors[1],
                width: 1.6,
                dash: "dash" as const,
              },
            ]
          : []),
        {
          name: t("Output", "输出"),
          x: r.time,
          y: r.out,
          color: colors[2],
          width: 1.9,
        },
      ]
    : [];
  const spectra = useMemo(
    () =>
      r &&
      [r.raw, r.ref, r.out]
        .filter((x): x is number[] => !!x)
        .map((x) => spectrum(x, c.fs)),
    [r, c.fs],
  );
  const response = useMemo(
    () => (r?.h ? spectrum(r.h, c.fs, true) : null),
    [r, c.fs],
  );
  const views = zh
    ? ["实验概览", "时域对比", "FFT 频谱", "频率响应"]
    : ["Overview", "Time domain", "FFT spectrum", "Filter response"];
  const kinds = zh
    ? ["心电 ECG", "脑电 EEG", "肌电 EMG", "正弦波", "余弦波", "复合波"]
    : sources;
  const methods = zh
    ? [
        "FIR 低通",
        "FIR 高通",
        "FIR 带通",
        "FIR 陷波",
        "移动平均",
        "加权移动平均",
        "集合平均",
      ]
    : filters;
  function field(
    k: keyof typeof limits,
    label: string,
    unit = "",
    disabled = false,
  ) {
    const [min, max] = limits[k];
    return (
      <label>
        {label}
        <div className="field">
          <input
            aria-label={label}
            type="number"
            min={min}
            max={max}
            step={
              k === "width"
                ? 2
                : ["amp", "seconds", "hz", "low", "high"].includes(k)
                  ? 0.1
                  : 1
            }
            value={Number.isNaN(c[k]) ? "" : c[k]}
            disabled={disabled}
            onChange={(e) => patch({ [k]: e.target.valueAsNumber })}
          />
          <small>{unit}</small>
        </div>
      </label>
    );
  }
  async function upload(f: File, config: boolean) {
    try {
      check(f.size < (config ? 16384 : 8e6), "File too large / 文件太大");
      const text = await f.text();
      if (config) {
        const params = readConfig(text);
        if (JSON.parse(text).imported) {
          check(
            file && (!file.fs || file.fs === params.fs),
            t(
              "Load a CSV with matching sample rate first",
              "请先载入采样率相符的 CSV",
            ),
          );
          set(params);
          tell(t("Parameters applied to loaded CSV", "参数已应用到当前 CSV"));
        } else {
          reset(params);
          tell(
            t("Parameters restored · synthetic mode", "已恢复参数 · 合成模式"),
          );
        }
      } else {
        const data = readCsv(text);
        load(data);
        set({ ...initial, fs: data.fs ?? c.fs, low: 30, high: 55 });
        show(0);
        tell(t("Imported · no reference", "导入成功 · 无参考信号"));
      }
    } catch (e) {
      tell((e as Error).message);
    }
  }
  function picker(config: boolean) {
    const label = config
      ? t("Open preset", "恢复配置")
      : t("Import CSV", "导入 CSV");
    return (
      <label className="pick">
        {config ? <FolderOpen /> : <Upload />}
        {label}
        <input
          aria-label={label}
          type="file"
          accept={config ? ".json" : ".csv"}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f, config);
            e.target.value = "";
          }}
        />
      </label>
    );
  }
  const stats = [
    ["Input SNR", "输入信噪比", r?.input?.snr, "dB"],
    ["Output SNR", "输出信噪比", r?.output?.snr, "dB"],
    ["SNR gain", "信噪比增益", r?.gain, "dB"],
    ["RMSE", "均方根误差", r?.output?.rmse, unit],
    ["MSE", "均方误差", r?.output?.mse, unit + "²"],
  ] as const;
  return (
    <div className={light ? "app light" : "app"}>
      <header>
        <img
          src={import.meta.env.BASE_URL + "logo.svg"}
          width="38"
          alt="CSUBME"
        />
        <b>
          BioSignal <em>Studio</em>
        </b>
        <span className="sep">/</span>
        <span className="brand">CSUBME</span>
        <div className="spacer" />
        <span className="privacy">
          <ShieldCheck />
          {t("Local processing", "本地计算")}
        </span>
        <button onClick={() => setZh(!zh)}>
          <Languages />
          {t("中文", "EN")}
        </button>
        <button
          title={t("Toggle theme", "切换主题")}
          onClick={() => setLight(!light)}
        >
          {light ? <Moon /> : <Sun />}
        </button>
        <button
          className="primary"
          disabled={!r}
          onClick={() => r && save("biosignal.csv", csv(r))}
        >
          <FileDown />
          {t("Export CSV", "导出 CSV")}
        </button>
      </header>
      <div className="shell">
        <nav>
          <h4>{t("Workspace", "工作区")}</h4>
          {views.map((v, i) => {
            const Icon = icons[i];
            return (
              <button key={i} aria-pressed={view === i} onClick={() => show(i)}>
                <Icon />
                {v}
              </button>
            );
          })}
          <h4>{t("Experiments", "示例实验")}</h4>
          {templates.map((p, i) => (
            <button key={i} onClick={() => reset(p)}>
              <span className="num">0{i + 1}</span>
              {
                (zh
                  ? ["心电去噪", "脑电 α 频段", "肌电陷波", "多次观测"]
                  : [
                      "ECG denoising",
                      "EEG alpha band",
                      "EMG notch",
                      "Repeat trials",
                    ])[i]
              }
            </button>
          ))}
          <h4>{t("Data", "数据")}</h4>
          {picker(false)}
          {picker(true)}
          <button
            disabled={!r}
            onClick={() => save("parameters.json", preset(c, !!file))}
          >
            <Save />
            {t("Save preset", "保存配置")}
          </button>
          <p>
            {t(
              "CSV needs a signal column. Optional time_s in seconds. Presets store parameters only.",
              "CSV 须含 signal 列，可选 time_s 秒列。配置仅保存参数。",
            )}
          </p>
        </nav>
        <main>
          <div className="headline">
            <div>
              <div className="tag">
                <i />
                {file
                  ? t("Imported CSV", "导入 CSV")
                  : t("Teaching simulation", "教学模拟")}
              </div>
              <h1>
                {file
                  ? t("Imported signal", "导入信号")
                  : kinds[sources.indexOf(c.source)] +
                    " " +
                    t("experiment", "实验")}
              </h1>
            </div>
            <code>
              {c.fs} Hz <span>·</span>{" "}
              {r?.raw.length.toLocaleString("en-US") ?? "—"}{" "}
              {t("samples", "点")}
            </code>
          </div>
          {message && (
            <div className="notice" role="status">
              {message}
            </div>
          )}
          {error ? (
            <div className="notice" role="alert">
              {error}
            </div>
          ) : (
            r && (
              <>
                <div className="stats" aria-live="polite">
                  {stats.map(([en, cn, val, u], i) => (
                    <div key={i}>
                      <small>{t(en, cn)}</small>
                      <div className={i === 2 ? "gain" : ""}>
                        {i === 2 && val && val > 0 ? "+" : ""}
                        {fmt(val)} <span>{u}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {file && (
                  <p>
                    {t(
                      "No clean reference. Error and SNR metrics are unavailable.",
                      "无干净参考信号，无法计算误差和信噪比。",
                    )}
                  </p>
                )}
                {(view === 0 || view === 1) && (
                  <Plot
                    title={views[1]}
                    xLabel={t("Time (s)", "时间 (s)")}
                    lines={curves}
                    unit={unit}
                    light={light}
                    zh={zh}
                    large={view === 1}
                  />
                )}
                {(view === 0 || view === 2) && (
                  <Plot
                    title={views[2]}
                    xLabel={t("Frequency (Hz)", "频率 (Hz)")}
                    lines={curves.map((l, i) => ({
                      ...l,
                      x: spectra![i].f,
                      y: spectra![i].y,
                    }))}
                    unit={unit}
                    light={light}
                    zh={zh}
                    large={view === 2}
                  />
                )}
                {view === 3 &&
                  (response ? (
                    <Plot
                      title={views[3]}
                      xLabel={t("Frequency (Hz)", "频率 (Hz)")}
                      lines={[
                        {
                          name: methods[filters.indexOf(c.filter)],
                          color: colors[2],
                          x: response.f,
                          y: response.y,
                          width: 2,
                        },
                      ]}
                      unit="dB"
                      light={light}
                      zh={zh}
                      large
                    />
                  ) : (
                    <p>
                      {t(
                        "Ensemble averages across observations. No temporal filter response applies.",
                        "集合平均沿观测维度进行，没有对应的时间滤波器响应。",
                      )}
                    </p>
                  ))}
                <div className="help">
                  {t(
                    "Drag to zoom · Double-click to reset",
                    "拖动放大 · 双击复位",
                  )}
                  <span>
                    {t(
                      "Education & research only · No clinical use",
                      "仅供教育与研究 · 不用于临床诊断",
                    )}
                  </span>
                </div>
              </>
            )
          )}
        </main>
        <aside>
          <div className="param">
            <SlidersHorizontal />
            {t("Parameters", "实验参数")}
            <div className="spacer" />
            <button
              title={t("Reset experiment", "重置实验")}
              onClick={() => reset(initial)}
            >
              <RotateCcw />
            </button>
          </div>
          <section>
            <h3>
              <Activity />
              {t("Signal source", "信号源")}
            </h3>
            {file ? (
              <button onClick={() => reset(initial)}>
                {t("Return to simulation", "返回教学模拟")}
              </button>
            ) : (
              <select
                aria-label={t("Source", "信号源")}
                value={c.source}
                onChange={(e) => {
                  const source = e.target.value as Config["source"];
                  patch({
                    source,
                    hz: source === "ECG" ? 1.2 : source === "EMG" ? 40 : 10,
                  });
                }}
              >
                {sources.map((v, i) => (
                  <option key={v} value={v}>
                    {kinds[i]}
                  </option>
                ))}
              </select>
            )}
            <div className="pair">
              {field("fs", t("Sample rate", "采样率"), "Hz", !!file?.fs)}
              {!file && (
                <>
                  {field("seconds", t("Duration", "时长"), "s")}
                  {field("amp", t("Amplitude", "振幅"), "mV")}
                  {field(
                    "hz",
                    c.source === "ECG"
                      ? t("Beat rate", "心搏频率")
                      : t("Frequency", "频率"),
                    "Hz",
                  )}
                </>
              )}
            </div>
          </section>
          {!file && (
            <section>
              <h3>
                <AudioLines />
                {t("Noise lab", "噪声实验室")}
              </h3>
              <div className="checks">
                <label>
                  <input
                    type="checkbox"
                    checked={c.white}
                    onChange={() => patch({ white: !c.white })}
                  />
                  {t("Gaussian white noise", "高斯白噪声")}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={c.drift}
                    onChange={() => patch({ drift: !c.drift })}
                  />
                  {t("Baseline drift", "基线漂移")}
                </label>
              </div>
              <label>
                {t("Mains interference", "工频干扰")}
                <div className="segments">
                  {[0, 50, 60].map((i) => (
                    <button
                      aria-pressed={c.line === i}
                      key={i}
                      onClick={() => patch({ line: i })}
                    >
                      {i ? i + " Hz" : t("Off", "关闭")}
                    </button>
                  ))}
                </div>
              </label>
              <div className="pair">
                {field(
                  "snr",
                  t("Target SNR", "目标信噪比"),
                  "dB",
                  !c.line && !c.white && !c.drift,
                )}
                {field("seed", t("Seed", "随机种子"))}
              </div>
            </section>
          )}
          <section>
            <h3>
              <FlaskConical />
              {t("Processing", "信号处理")}
            </h3>
            <select
              aria-label={t("Filter", "滤波算法")}
              value={c.filter}
              onChange={(e) => {
                const filter = e.target.value as Config["filter"];
                patch({
                  filter,
                  ...(filter === "Ensemble" ? { white: true } : {}),
                  ...(filter === "Notch"
                    ? {
                        low: (c.line || 50) - 5,
                        high: Math.min(c.fs / 2 - 1, (c.line || 50) + 5),
                        width: 151,
                      }
                    : filter === "Band-pass"
                      ? { low: 5, high: 35 }
                      : {}),
                });
              }}
            >
              {filters.map((v, i) => (
                <option value={v} key={v} disabled={!!file && v === "Ensemble"}>
                  {i < 4 && !zh ? "FIR " : ""}
                  {methods[i]}
                </option>
              ))}
            </select>
            <div className="pair">
              {ensemble ? (
                field("trials", t("Observations", "观测次数"))
              ) : (
                <>
                  {field("width", t("Odd window", "奇数窗长"))}
                  {(c.filter.endsWith("-pass") || c.filter === "Notch") &&
                    field("low", t("Cutoff 1", "截止频率 1"), "Hz")}
                  {(c.filter === "Band-pass" || c.filter === "Notch") &&
                    field("high", t("Cutoff 2", "截止频率 2"), "Hz")}
                </>
              )}
            </div>
            <p>
              {ensemble
                ? t(
                    "Aligned trials share one reference. Coherent noise can persist.",
                    "多次对齐观测共用参考信号，相干噪声可能保留。",
                  )
                : t(
                    "Centered window · Reflected edges",
                    "居中窗口 · 边界镜像延拓",
                  )}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
