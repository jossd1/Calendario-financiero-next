"use client";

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
import { formatoMoneda, obtenerMonedaInfo } from "@/lib/monedas";
import type { EvolucionMensualItem } from "@/types/general";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

interface GeneralGraficoBolsaProps {
  evolucion: EvolucionMensualItem[];
  moneda: string;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
}

export default function GeneralGraficoBolsa({
  evolucion,
  moneda,
  modoPrivacidad,
  paletaSobria,
}: GeneralGraficoBolsaProps) {
  const { simbolo } = obtenerMonedaInfo(moneda);
  const valores = evolucion.map((e) => e.acumulado);
  const ultimoValor = valores[valores.length - 1] ?? 0;
  const colorBadge = paletaSobria ? "#475569" : "#9333ea";
  const colorLineaUnica = paletaSobria ? "#64748b" : "#a855f7";

  const criptoPlugin: Plugin<"line"> = {
    id: "criptoOverlay",
    afterDatasetsDraw(chart) {
      const { ctx, chartArea, scales, tooltip } = chart;
      if (!chartArea || !scales.y) return;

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

        const labelText = modoPrivacidad
          ? `${simbolo} •••`
          : `${ultimoValor.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const padX = 6;
        const w = ctx.measureText(labelText).width + padX * 2;
        const h = 18;
        ctx.fillStyle = colorBadge;
        ctx.beginPath();
        ctx.roundRect(chartArea.right + 4, yUltimo - h / 2, w, h, 4);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "middle";
        ctx.fillText(labelText, chartArea.right + 4 + padX, yUltimo);
        ctx.restore();
      }

      const active = tooltip?.getActiveElements?.() ?? [];
      if (active.length > 0) {
        const pt = active[0].element;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.x, chartArea.top);
        ctx.lineTo(pt.x, chartArea.bottom);
        ctx.stroke();
        ctx.restore();
      }
    },
  };

  const data: ChartData<"line", number[], string> = {
    labels: evolucion.map((e) => e.etiqueta),
    datasets: [
      {
        label: "Saldo Acumulado",
        data: valores,
        borderWidth: 2.2,
        tension: 0.08,
        fill: true,
        pointRadius: 0,
        pointHoverRadius: 5,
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
          grad.addColorStop(0, paletaSobria ? "rgba(148,163,184,0.16)" : "rgba(168,85,247,0.22)");
          grad.addColorStop(1, "rgba(6, 9, 17, 0.01)");
          return grad;
        },
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { right: 64 } },
    interaction: { mode: "index", intersect: false },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8" } },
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
        backgroundColor: "rgba(17, 24, 39, 0.96)",
        borderColor: "rgba(168, 85, 247, 0.35)",
        borderWidth: 1,
        displayColors: false,
        padding: 9,
        callbacks: {
          title: (items) => items[0]?.label ?? "",
          label: (ctx) => (modoPrivacidad ? `${simbolo} •••` : formatoMoneda(ctx.parsed.y ?? 0, moneda)),
        },
      },
    },
  };

  return (
    <div className="chart-wrapper">
      <Line data={data} options={options} plugins={[criptoPlugin]} />
    </div>
  );
}