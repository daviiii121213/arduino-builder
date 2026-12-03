// Gráfico de barras simples (SVG/CSS leve), com texto acessível.
import { money, num } from "../utils/format";

export interface Bar {
  label: string;
  value: number;
  color?: string;
}

export function BarChart({ bars, unit = "", isMoney, height = 140, title }: { bars: Bar[]; unit?: string; isMoney?: boolean; height?: number; title: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const fmt = (v: number) => (isMoney ? money(v) : `${num(v, 1)}${unit}`);
  return (
    <figure style={{ margin: 0 }} role="img" aria-label={`${title}: ${bars.map((b) => `${b.label} ${fmt(b.value)}`).join("; ")}`}>
      <div className="chart-bars" style={{ height }}>
        {bars.map((b, i) => (
          <div className="bar-group" key={i} title={`${b.label}: ${fmt(b.value)}`}>
            <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>{b.value ? (isMoney ? money(b.value).replace(",00", "") : num(b.value, 0)) : ""}</span>
            <div className="bars"><div className="bar" style={{ height: `${(b.value / max) * 100}%`, background: b.color ?? "var(--primary)", width: "60%", maxWidth: 36 }} /></div>
            <span className="tiny muted ellipsis" style={{ maxWidth: "100%" }}>{b.label}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/** Barras horizontais (rótulos longos). */
export function HBars({ bars, isMoney, unit = "" }: { bars: Bar[]; isMoney?: boolean; unit?: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="col" style={{ gap: 8 }}>
      {bars.map((b, i) => (
        <div key={i} className="hbar">
          <span className="ellipsis">{b.label}</span>
          <div className="progress"><span style={{ width: `${(b.value / max) * 100}%`, background: b.color ?? "var(--primary)" }} /></div>
          <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{isMoney ? money(b.value) : `${num(b.value, 1)}${unit}`}</span>
        </div>
      ))}
    </div>
  );
}
