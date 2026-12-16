import Papa from "papaparse";
import { check, validate, initial, type Config, type experiment } from "./core";
export function readConfig(text: string): Config {
  const obj = JSON.parse(text);
  check(
    obj?.version === 1 &&
      obj.params &&
      Object.keys(obj.params).length === Object.keys(initial).length,
    "Invalid preset / 配置版本错误",
  );
  validate(obj.params);
  return obj.params;
}
export const preset = (params: Config, imported = false) =>
  JSON.stringify({ version: 1, imported, params }, null, 2);
export function readCsv(text: string) {
  check(text.length < 8e6, "CSV < 8 MB");
  const p = Papa.parse<string[]>(text.trim(), {
    delimiter: ",",
    skipEmptyLines: "greedy",
  });
  const rows = p.data;
  const header = rows.shift()?.map((s) => s.trim().toLowerCase()) ?? [];
  const column = header.indexOf("signal");
  check(
    !p.errors.length &&
      column >= 0 &&
      new Set(header).size === header.length &&
      rows.length >= 16 &&
      rows.length <= 65536,
    "CSV: signal header, 16–65536 samples / 需 signal 表头和 16–65536 个样本",
  );
  function num(s: string) {
    check(
      /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim()) &&
        Number.isFinite(+s) &&
        Math.abs(+s) <= 1e9,
      "Invalid number / 无效数字",
    );
    return +s;
  }
  const values = rows.map((r) => {
    check(r.length === header.length, "Uneven rows / 列数不一致");
    return num(r[column]);
  });
  const ix = header.indexOf("time_s");
  if (ix < 0) return { values, fs: null };
  const t = rows.map((r) => num(r[ix])),
    fs = Math.round((t.length - 1) / (t.at(-1)! - t[0]));
  check(
    fs >= 128 &&
      fs <= 4096 &&
      t.every((v, i) => Math.abs((v - t[0]) * fs - i) < 0.01),
    "Expected uniform 128–4096 Hz / 时间轴须等间隔，采样率为范围内整数",
  );
  return { values, fs };
}
export function csv(r: ReturnType<typeof experiment>) {
  return Papa.unparse({
    fields: ["time_s", "signal", "filtered", ...(r.ref ? ["reference"] : [])],
    data: r.time.map((t, i) => [
      t,
      r.raw[i],
      r.out[i],
      ...(r.ref ? [r.ref[i]] : []),
    ]),
  });
}
export function save(filename: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
