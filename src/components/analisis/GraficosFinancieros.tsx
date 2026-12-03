"use client";

import { useState } from "react";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import EditableText from "@/components/EditableText";
import {
  formatoMoneda,
  mostrarMontoMoneda,
  obtenerMonedaInfo,
} from "@/lib/monedas";
import type { ChartDataDTO, DesgloseCategoria, TextosUI } from "@/types";

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  LineElement,
  PointElement,
  Filler,
  Tooltip,
  Legend
);

const PALETA_FALLBACK = [
  "#ec4899", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#06b6d4",
  "#84cc16", "#f97316", "#e11d48",
];

const PALETA_SOBRIA = [
  "#6b8cae", "#689f84", "#b58d67", "#9a7aa0", "#6f9ea3", "#a87676",
  "#8794a5", "#8fa372",
];

interface GraficosFinancierosProps {
  chartData: ChartDataDTO;
  desgloseEgresos: DesgloseCategoria[];
  moneda: string;
  colorPorCategoria: Map<string, string>;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
  textos: TextosUI;
  editModeTextos: boolean;
  onGuardarTexto: (clave: string, valor: string) => void;
}

export default function GraficosFinancieros({
  chartData,
  desgloseEgresos,
  moneda,
  colorPorCategoria,
  modoPrivacidad,
  paletaSobria,
  textos,
  editModeTextos,
  onGuardarTexto,
}: GraficosFinancierosProps) {
  const [modoFlujo, setModoFlujo] = useState<"barras" | "acumulado">("barras");
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);
  const { simbolo } = obtenerMonedaInfo(moneda);

  const colorDeCategoria = (nombre: string, idx: number) =>
    paletaSobria
      ? PALETA_SOBRIA[idx % PALETA_SOBRIA.length]
      : colorPorCategoria.get(nombre) ??
        PALETA_FALLBACK[idx % PALETA_FALLBACK.length];

  const barData = {
    labels: chartData.flujoLabels,
    datasets: [
      {
        label: `Ingresos (${simbolo})`,
        data: chartData.flujoIngresos,
        backgroundColor: paletaSobria ? "rgba(82, 183, 136, 0.78)" : "rgba(16, 185, 129, 0.85)",
        borderRadius: 6,
        maxBarThickness: 26,
      },
      {
        label: `Egresos (${simbolo})`,
        data: chartData.flujoEgresos,
        backgroundColor: paletaSobria ? "rgba(217, 112, 112, 0.78)" : "rgba(239, 68, 68, 0.85)",
        borderRadius: 6,
        maxBarThickness: 26,
      },
    ],
  };

  const barOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8" } },
      y: {
        beginAtZero: true,
        grid: { color: "rgba(148, 163, 184, 0.1)" },
        ticks: {
          color: "#94a3b8",
          callback: (v) =>
            modoPrivacidad ? `${simbolo} •••` : `${simbolo} ${Number(v).toLocaleString("en-US")}`,
        },
      },
    },
    plugins: {
      legend: { position: "top", align: "end", labels: { boxWidth: 12, color: "#cbd5e1" } },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            ` ${ctx.dataset.label}: ${
              modoPrivacidad ? `${simbolo} •••` : formatoMoneda(ctx.parsed.y ?? 0, moneda)
            }`,
        },
      },
    },
  };

  const acumuladoSeries = chartData.flujoIngresos.reduce<number[]>((acc, ing, i) => {
    const netoDia = ing - (chartData.flujoEgresos[i] ?? 0);
    const prev = i > 0 ? acc[i - 1] : 0;
    acc.push(Number((prev + netoDia).toFixed(2)));
    return acc;
  }, []);

  const lineColor = paletaSobria ? "#94a3b8" : "#38bdf8";
  const lineData = {
    labels: chartData.flujoLabels,
    datasets: [
      {
        label: `Saldo Acumulado (${simbolo})`,
        data: acumuladoSeries,
        borderColor: lineColor,
        backgroundColor: paletaSobria ? "rgba(148, 163, 184, 0.12)" : "rgba(56, 189, 248, 0.14)",
        fill: true,
        tension: 0.25,
        pointRadius: 3,
      },
    ],
  };

  const lineOptions: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8" } },
      y: {
        grid: { color: "rgba(148, 163, 184, 0.1)" },
        ticks: {
          color: "#94a3b8",
          callback: (v) =>
            modoPrivacidad ? `${simbolo} •••` : `${simbolo} ${Number(v).toLocaleString("en-US")}`,
        },
      },
    },
    plugins: {
      legend: { position: "top", align: "end", labels: { boxWidth: 12, color: "#cbd5e1" } },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            ` ${ctx.dataset.label}: ${
              modoPrivacidad ? `${simbolo} •••` : formatoMoneda(ctx.parsed.y ?? 0, moneda)
            }`,
        },
      },
    },
  };

  const totalEgresos = desgloseEgresos.reduce((acc, item) => acc + item.monto, 0);
  const top1 = desgloseEgresos[0] ?? null;
  const top2 = desgloseEgresos[1] ?? null;
  const restoMonto = top1 ? Math.max(0, totalEgresos - top1.monto) : 0;
  const restoPct = top1 ? Math.max(0, 100 - top1.porcentaje).toFixed(1) : "0.0";
  const fraseResumen = top1
    ? top2
      ? `${top1.categoria} y ${top2.categoria} concentran el ${Math.min(100, top1.porcentaje + top2.porcentaje).toFixed(1)}% del total registrado.`
      : `${top1.categoria} concentra el ${top1.porcentaje}% del total registrado.`
    : "";

  return (
    <div className="charts-stack" style={{ marginTop: "16px" }}>
      <article className="analysis-subcard">
        <div className="panel-header">
          <h3 className="panel-title">
            <EditableText clave="tituloGraficoBarras" textos={textos} editMode={editModeTextos} onGuardarTexto={onGuardarTexto} />
          </h3>
          <div className="mode-pill-group">
            <button type="button" onClick={() => setModoFlujo("barras")} className={`mode-pill-btn ${modoFlujo === "barras" ? "active-ver-dia" : ""}`}>
              Barras
            </button>
            <button type="button" onClick={() => setModoFlujo("acumulado")} className={`mode-pill-btn ${modoFlujo === "acumulado" ? "active-ver-dia" : ""}`}>
              Acumulado
            </button>
          </div>
        </div>
        <div className="chart-wrapper">
          {modoFlujo === "barras" ? <Bar data={barData} options={barOptions} /> : <Line data={lineData} options={lineOptions} />}
        </div>
      </article>

      <article className="cat-dual-card">
        <header className="cat-dual-head">
          <div className="cat-dual-title-wrap">
            <span className="cat-dual-icon" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h12" />
              </svg>
            </span>
            <h3 className="panel-title">
              <EditableText clave="tituloGraficoDona" textos={textos} editMode={editModeTextos} onGuardarTexto={onGuardarTexto} />
            </h3>
          </div>
          <span className="cat-dual-badge tabular-nums">
            {desgloseEgresos.length} {desgloseEgresos.length === 1 ? "categoría" : "categorías"}
          </span>
        </header>

        {desgloseEgresos.length > 0 ? (
          <div className="cat-dual-body">
            <div className="cat-dual-left">
              {desgloseEgresos.map((item, idx) => {
                const colorCat = colorDeCategoria(item.categoria, idx);
                const dimmed = hoveredCat !== null && hoveredCat !== item.categoria;
                return (
                  <div
                    key={item.categoria}
                    tabIndex={0}
                    onMouseEnter={() => setHoveredCat(item.categoria)}
                    onMouseLeave={() => setHoveredCat(null)}
                    onFocus={() => setHoveredCat(item.categoria)}
                    onBlur={() => setHoveredCat(null)}
                    className={`cat-dual-line ${dimmed ? "is-dimmed" : ""}`}
                  >
                    <span className="cat-dual-name">
                      <span className="cat-color-dot" style={{ backgroundColor: colorCat }} />
                      <span>{item.categoria}</span>
                    </span>
                    <div className="cat-dual-track">
                      <div className="cat-dual-fill" style={{ width: `${item.porcentaje}%`, backgroundColor: colorCat }} />
                    </div>
                    <div className="cat-dual-metrics tabular-nums">
                      <span className={`cat-dual-amount ${modoPrivacidad ? "privacy-dots" : ""}`}>
                        {mostrarMontoMoneda(item.monto_fmt, modoPrivacidad, moneda)}
                      </span>
                      <span className="cat-dual-pct">({item.porcentaje}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="cat-dual-right">
              <div className="cat-dual-rtop">
                <span className="cat-dual-kicker">Total de egresos</span>
                <div className={`cat-dual-total tabular-nums ${modoPrivacidad ? "privacy-dots" : ""}`}>
                  {mostrarMontoMoneda(formatoMoneda(totalEgresos, moneda), modoPrivacidad, moneda)}
                </div>
                <p className="cat-dual-desc">{fraseResumen}</p>
                <div className="cat-dual-mix-bar" aria-hidden="true">
                  {desgloseEgresos.map((item, idx) => {
                    const segDimmed = hoveredCat !== null && hoveredCat !== item.categoria;
                    return (
                      <span
                        key={item.categoria}
                        className={`cat-dual-mix-seg ${segDimmed ? "is-dimmed" : ""}`}
                        style={{ width: `${item.porcentaje}%`, backgroundColor: colorDeCategoria(item.categoria, idx) }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="cat-dual-breakdown">
                <div className="cat-dual-rrow">
                  <span>Rubro principal</span>
                  <span>{top1 ? `${top1.categoria} (${top1.porcentaje}%)` : "—"}</span>
                </div>
                <div className="cat-dual-rrow">
                  <span>Resto de categorías</span>
                  <span className={`tabular-nums ${modoPrivacidad ? "privacy-dots" : ""}`}>
                    {mostrarMontoMoneda(formatoMoneda(restoMonto, moneda), modoPrivacidad, moneda)} ({restoPct}%)
                  </span>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <div className="empty-state">No hay egresos en este periodo.</div>
        )}
      </article>
    </div>
  );
}