import { useEffect, useRef } from "react";
import Plotly from "plotly.js-basic-dist-min";
import { Download, Maximize2 } from "lucide-react";
export type Curve = {
  name: string;
  x: number[];
  y: number[];
  color: string;
  width: number;
  dash?: "dot" | "dash";
};
export function Plot({
  title,
  lines,
  unit,
  xLabel,
  light,
  zh,
  large = false,
}: {
  title: string;
  lines: Curve[];
  unit: string;
  xLabel: string;
  light: boolean;
  zh: boolean;
  large?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current!;
    const ro = new ResizeObserver(() => {
      if (node.clientWidth && node.classList.contains("js-plotly-plot"))
        void Plotly.Plots.resize(node);
    });
    ro.observe(node);
    return () => {
      ro.disconnect();
      Plotly.purge(node);
    };
  }, []);
  useEffect(() => {
    const color = light ? "#465871" : "#9cb0c6",
      gridcolor = light ? "#e0e8ef" : "#203145";
    const axis = {
      gridcolor,
      zerolinecolor: gridcolor,
      tickfont: { size: 11 },
      automargin: true,
    };
    const bg = light ? "#ffffff" : "#101e2d";
    void Plotly.react(
      el.current!,
      lines.map((l) => ({
        x: l.x,
        y: l.y,
        type: "scatter",
        mode: "lines",
        name: l.name,
        line: { color: l.color, width: l.width, dash: l.dash },
        hovertemplate: "%{y:.5g}<extra>%{fullData.name}</extra>",
      })),
      {
        autosize: true,
        margin: { l: 58, r: 22, t: 16, b: 46 },
        font: { family: "Segoe UI, sans-serif", color, size: 12 },
        paper_bgcolor: bg,
        plot_bgcolor: bg,
        xaxis: {
          ...axis,
          title: { text: xLabel, font: { size: 12 }, standoff: 6 },
        },
        yaxis: {
          ...axis,
          title: { text: unit, font: { size: 12 }, standoff: 6 },
        },
        showlegend: false,
        hovermode: "x unified",
        dragmode: "zoom",
      },
      { displayModeBar: false, responsive: true, displaylogo: false },
    );
  }, [lines, light, xLabel, unit]);
  return (
    <section className="plot">
      <div className="plotTitle">
        <strong>{title}</strong>
        <div className="legend">
          {lines.map((l) => (
            <span key={l.name}>
              <i
                style={{
                  borderColor: l.color,
                  borderTopStyle: l.dash ? "dashed" : "solid",
                }}
              />
              {l.name}
            </span>
          ))}
        </div>
        <button
          title={zh ? "重置缩放" : "Reset zoom"}
          onClick={() =>
            void Plotly.relayout(el.current!, {
              "xaxis.autorange": true,
              "yaxis.autorange": true,
            })
          }
        >
          <Maximize2 />
        </button>
        <button
          title={zh ? "导出 PNG" : "Export PNG"}
          onClick={async () => {
            const node = el.current!;
            await Plotly.relayout(node, {
              showlegend: true,
              legend: { orientation: "h", y: 1.08, x: 1, xanchor: "right" },
              title: { text: title, x: 0.05 },
              margin: { l: 58, r: 22, t: 100, b: 46 },
            });
            try {
              await Plotly.downloadImage(node, {
                format: "png",
                filename: "BioSignal-" + title,
                width: 1600,
                height: 700,
              });
            } finally {
              await Plotly.relayout(node, {
                showlegend: false,
                title: { text: "" },
                margin: { l: 58, r: 22, t: 16, b: 46 },
              });
            }
          }}
        >
          <Download />
        </button>
      </div>
      <div
        className={large ? "canvas big" : "canvas"}
        ref={el}
        role="img"
        aria-label={title + " · " + lines.map((l) => l.name).join(", ")}
      />
    </section>
  );
}
