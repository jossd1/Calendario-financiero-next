"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type Plugin,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { formatoMoneda, mostrarMontoMoneda, obtenerMonedaInfo } from "@/lib/monedas";
import type { EvolucionDiariaItem } from "@/types/general";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

type PeriodoCripto = "1M" | "3M" | "6M" | "1A" | "Todo";

interface GeneralGraficoBolsaProps {
  evolucion: EvolucionDiariaItem[];
  moneda: string;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
}

function restarMesesISO(fechaIso: string, meses: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 - meses, d));
  return dt.toISOString().slice(0, 10);
}

export default function GeneralGraficoBolsa({
  evolucion,
  moneda,
  modoPrivacidad,
  paletaSobria,
}: GeneralGraficoBolsaProps) {
  const [periodo, setPeriodo] = useState<PeriodoCripto>("Todo");
  const [ventana, setVentana] = useState<{ inicio: number; fin: number }>({
    inicio: 0,
    fin: Math.max(0, evolucion.length - 1),
  });

  useEffect(() => {
    const total = evolucion.length;
    if (total === 0) return setVentana({ inicio: 0, fin: 0 });
    const ultimaFecha = evolucion[total - 1].fecha_iso;
    const mesesMap: Record<Exclude<PeriodoCripto, "Todo">, number> = {
      "1M": 1, "3M": 3, "6M": 6, "1A": 12,
    };
    if (periodo === "Todo") return setVentana({ inicio: 0, fin: total - 1 });
    const limite = restarMesesISO(ultimaFecha, mesesMap[periodo]);
    let idx = evolucion.findIndex((item) => item.fecha_iso >= limite);
    if (idx < 0 || idx >= total - 1) idx = Math.max(0, total - 2);
    setVentana({ inicio: idx, fin: total - 1 });
  }, [evolucion, periodo]);

  const visibles = useMemo(() => {
    if (evolucion.length === 0) return [];
    const ini = Math.max(0, Math.min(ventana.inicio, evolucion.length - 1));
    const fin = Math.max(ini, Math.min(ventana.fin, evolucion.length - 1));
    return evolucion.slice(ini, fin + 1);
  }, [evolucion, ventana]);

  const { simbolo } = obtenerMonedaInfo(moneda);
  const primero = visibles[0];
  const ultimo = visibles[visibles.length - 1];
  const valorInicial = primero?.acumulado ?? 0;
  const ultimoValor = ultimo?.acumulado ?? 0;
  const deltaMonto = Number((ultimoValor - valorInicial).toFixed(2));
  const deltaPct =
    valorInicial !== 0 ? Number(((deltaMonto / Math.abs(valorInicial)) * 100).toFixed(2)) : null;

  const colorBadge = paletaSobria ? "#475569" : "#9333ea";
  const colorLineaUnica = paletaSobria ? "#64748b" : "#a855f7";
  const tamanioVentana = Math.max(1, ventana.fin - ventana.inicio);
  const maxOffset = Math.max(0, evolucion.length - 1 - tamanioVentana);

  const moverVentana = (nuevoInicio: number) => {
    const clamped = Math.max(0, Math.min(nuevoInicio, maxOffset));
    setVentana({ inicio: clamped, fin: Math.min(evolucion.length - 1, clamped + tamanioVentana) });
  };

  const criptoPlugin: Plugin<"line"> = {
    id: "criptoOverlay",
    afterDatasetsDraw(chart) {
      const { ctx, chartArea, scales, tooltip } = chart;
      if (!chartArea || !scales.y) return;

      const dibujarBadgeY = (valor: number, bg: string) => {
        const yPos = scales.y.getPixelForValue(valor);
        if (yPos < chartArea.top || yPos > chartArea.bottom) return;
        const txt = modoPrivacidad
          ? `${simbolo} •••`
          : valor.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const padX = 6;
        const w = ctx.measureText(txt).width + padX * 2;
        const h = 18;
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(chartArea.right + 4, yPos - h / 2, w, h, 4);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, chartArea.right + 4 + padX, yPos);
      };

      const yUltimo = scales.y.getPixelForValue(ultimoValor);
      if (yUltimo >= chartArea.top && yUltimo <= chartArea.bottom) {
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = `${colorLineaUnica}99`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(chartArea.left, yUltimo);
        ctx.lineTo(chartArea.right, yUltimo);
        ctx.stroke();
        dibujarBadgeY(ultimoValor, colorBadge);
        ctx.restore();
      }

      const active = tooltip?.getActiveElements?.() ?? [];
      if (active.length > 0) {
        const pt = active[0].element;
        const hoverVal = Number(scales.y.getValueForPixel(pt.y) ?? 0);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.x, chartArea.top);
        ctx.lineTo(pt.x, chartArea.bottom);
        ctx.moveTo(chartArea.left, pt.y);
        ctx.lineTo(chartArea.right, pt.y);
        ctx.stroke();
        dibujarBadgeY(hoverVal, "#334155");
        ctx.restore();
      }
    },
  };

  const data: ChartData<"line", number[], string> = {
    labels: visibles.map((e) => e.etiqueta),
    datasets: [
      {
        label: "Saldo Acumulado",
        data: visibles.map((e) => e.acumulado),
        borderWidth: 2,
        tension: 0.04,
        fill: true,
        pointRadius: visibles.length <= 24 ? 2 : 0,
        pointHoverRadius: 5,
        pointBackgroundColor: colorLineaUnica,
        pointHoverBackgroundColor: colorLineaUnica,
        pointHoverBorderColor: "#0d1322",
        pointHoverBorderWidth: 2,
        borderColor: (context) => {
          const { ctx, chartArea } = context.chart;
          if (!chartArea) return colorLineaUnica;
          const grad = ctx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
          if (paletaSobria) {
            grad.addColorStop(0, "#64748b");
            grad.addColorStop(1, "#94a3b8");
          } else {
            grad.addColorStop(0, "#06b6d4");
            grad.addColorStop(0.55, "#6366f1");
            grad.addColorStop(1, "#a855f7");
          }
          return grad;
        },
        backgroundColor: (context) => {
          const { ctx, chartArea } = context.chart;
          if (!chartArea) return "rgba(168, 85, 247, 0.1)";
          const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          grad.addColorStop(0, paletaSobria ? "rgba(148,163,184,0.18)" : "rgba(168,85,247,0.24)");
          grad.addColorStop(1, "rgba(6, 9, 17, 0.01)");
          return grad;
        },
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { right: 68 } },
    interaction: { mode: "index", intersect: false },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8", maxTicksLimit: 8 } },
      y: {
        position: "right",
        grid: { color: "rgba(148, 163, 184, 0.08)" },
        ticks: {
          color: "#94a3b8",
          font: { family: '"JetBrains Mono", monospace', size: 11 },
          callback: (v) =>
            modoPrivacidad ? `${simbolo} •••` : `${simbolo} ${Number(v).toLocaleString("en-US")}`,
        },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "rgba(11, 17, 31, 0.96)",
        borderColor: "rgba(168, 85, 247, 0.42)",
        borderWidth: 1,
        displayColors: false,
        padding: 10,
        callbacks: {
          title: (items) => items[0]?.label ?? "",
          label: (ctx) => {
            const p = visibles[ctx.dataIndex];
            if (!p) return "";
            if (modoPrivacidad) return `Saldo: ${simbolo} •••`;
            return [
              `Saldo: ${formatoMoneda(p.acumulado, moneda)}`,
              `Ingresos: +${formatoMoneda(p.ingresos, moneda)} · Egresos: -${formatoMoneda(p.egresos, moneda)}`,
              `Neto del día: ${p.neto >= 0 ? "+" : ""}${formatoMoneda(p.neto, moneda)}`,
            ];
          },
        },
      },
    },
  };

  return (
    <div>
      <div className="crypto-toolbar">
        <div className="crypto-ticker">
          <span className="crypto-pair">SALDO/{moneda}</span>
          <strong className={`crypto-price tabular-nums ${modoPrivacidad ? "privacy-dots" : ""}`}>
            {mostrarMontoMoneda(formatoMoneda(ultimoValor, moneda), modoPrivacidad, moneda)}
          </strong>
          <span className={`crypto-delta tabular-nums ${deltaMonto >= 0 ? "is-up" : "is-down"} ${modoPrivacidad ? "privacy-dots" : ""}`}>
            {modoPrivacidad
              ? `${simbolo} •••`
              : `${deltaMonto >= 0 ? "+" : ""}${formatoMoneda(deltaMonto, moneda)}${deltaPct !== null ? ` (${deltaMonto >= 0 ? "+" : ""}${deltaPct}%)` : ""}`}
          </span>
        </div>

        <div className="crypto-periods" role="tablist" aria-label="Periodo del gráfico">
          {(["1M", "3M", "6M", "1A", "Todo"] as PeriodoCripto[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriodo(p)}
              className={`crypto-period-btn ${periodo === p ? "is-active" : ""}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-wrapper">
        <Line data={data} options={options} plugins={[criptoPlugin]} />
      </div>

      {maxOffset > 0 && (
        <div className="crypto-scrubber">
          <span className="tabular-nums">{primero?.etiqueta}</span>
          <input
            type="range"
            min={0}
            max={maxOffset}
            value={ventana.inicio}
            onChange={(e) => moverVentana(Number(e.target.value))}
            aria-label="Deslizar ventana temporal"
            className="crypto-range-input"
          />
          <span className="tabular-nums">{ultimo?.etiqueta}</span>
        </div>
      )}
    </div>
  );
}