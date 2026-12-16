import type { ChartData, ChartOptions, Plugin } from "chart.js";
import { formatoMoneda } from "@/lib/monedas";
import type { EvolucionDiariaItem } from "@/types/general";

export function crearCriptoOverlayPlugin(params: {
  ultimoValor: number;
  simbolo: string;
  modoPrivacidad: boolean;
  colorBadge: string;
  colorLinea: string;
}): Plugin<"line"> {
  const { ultimoValor, simbolo, modoPrivacidad, colorBadge, colorLinea } = params;

  return {
    id: "criptoOverlay",
    afterDatasetsDraw(chart) {
      const { ctx, chartArea, scales, tooltip } = chart;
      if (!chartArea || !scales.y) return;

      const dibujarBadgeY = (valor: number, bg: string) => {
        const yPos = scales.y.getPixelForValue(valor);
        if (yPos < chartArea.top || yPos > chartArea.bottom) return;
        const txt = modoPrivacidad
          ? `${simbolo} ••••`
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
        ctx.strokeStyle = `${colorLinea}99`;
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
}

export function buildCriptoLineConfig(params: {
  visibles: EvolucionDiariaItem[];
  moneda: string;
  simbolo: string;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
  colorLinea: string;
  onHoverIdx: (idx: number | null) => void;
}): {
  data: ChartData<"line", number[], string>;
  options: ChartOptions<"line">;
} {
  const { visibles, moneda, simbolo, modoPrivacidad, paletaSobria, colorLinea, onHoverIdx } = params;

  const data: ChartData<"line", number[], string> = {
    labels: visibles.map((e) => e.etiqueta),
    datasets: [
      {
        label: "Saldo Acumulado",
        data: visibles.map((e) => e.acumulado),
        borderWidth: 2.2,
        tension: 0.28,
        fill: true,
        pointRadius: (ctx) => (ctx.dataIndex === visibles.length - 1 ? 4.5 : 0),
        pointBackgroundColor: "#c084fc",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 1.5,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: colorLinea,
        pointHoverBorderColor: "#ffffff",
        pointHoverBorderWidth: 2,
        borderColor: (context) => {
          const { ctx, chartArea } = context.chart;
          if (!chartArea) return colorLinea;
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
    animation: { duration: 0 },
    layout: { padding: { right: 68 } },
    interaction: { mode: "index", intersect: false },
    onHover: (_evt, elements) => onHoverIdx(elements[0]?.index ?? null),
    scales: {
      x: {
        border: { display: false, dash: [2, 4] },
        grid: { color: "rgba(148, 163, 184, 0.05)" },
        ticks: { color: "#94a3b8", maxTicksLimit: 8 },
      },
      y: {
        position: "right",
        border: { display: false, dash: [2, 4] },
        grid: { color: "rgba(148, 163, 184, 0.06)" },
        ticks: {
          color: "#94a3b8",
          font: { family: '"JetBrains Mono", monospace', size: 11 },
          callback: (v) => {
            if (modoPrivacidad) return `${simbolo} ••••`;
            const num = Number(v);
            if (Math.abs(num) >= 1000) return `${(num / 1000).toFixed(2).replace(/\.00$/, "")}K`;
            return `${simbolo} ${num.toLocaleString("en-US")}`;
          },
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
            if (modoPrivacidad) return `Saldo: ${simbolo} ••••`;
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

  return { data, options };
}