"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryScale, Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
import { Line } from "react-chartjs-2";
import { buildCriptoLineConfig, crearCriptoOverlayPlugin } from "@/components/calendario/GeneralBolsaConfig";
import { formatoMoneda, mostrarMontoMoneda, obtenerMonedaInfo } from "@/lib/monedas";
import type { EvolucionDiariaItem } from "@/types/general";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

type PeriodoCripto = "1D" | "1M" | "6M" | "1A" | "Todo";

interface GeneralGraficoBolsaProps {
  evolucion: EvolucionDiariaItem[];
  moneda: string;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
  extraRight?: React.ReactNode;
}

function restarMesesISO(fechaIso: string, meses: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - meses, d)).toISOString().slice(0, 10);
}

export default function GeneralGraficoBolsa({
  evolucion = [], moneda, modoPrivacidad, paletaSobria, extraRight,
}: GeneralGraficoBolsaProps) {
  const [periodo, setPeriodo] = useState<PeriodoCripto>("Todo");
  const [ventana, setVentana] = useState({ inicio: 0, fin: Math.max(0, evolucion.length - 1) });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; ini: number; tam: number } | null>(null);
  const hoverIdxRef = useRef<number | null>(null);
  const ventanaRef = useRef(ventana);
  ventanaRef.current = ventana;

  useEffect(() => {
    const total = evolucion.length;
    if (total === 0) return setVentana({ inicio: 0, fin: 0 });
    if (periodo === "Todo") return setVentana({ inicio: 0, fin: total - 1 });
    if (periodo === "1D") return setVentana({ inicio: Math.max(0, total - 2), fin: total - 1 });
    const mesesMap: Record<Exclude<PeriodoCripto, "Todo" | "1D">, number> = { "1M": 1, "6M": 6, "1A": 12 };
    const limite = restarMesesISO(evolucion[total - 1].fecha_iso, mesesMap[periodo]);
    let idx = evolucion.findIndex((item) => item.fecha_iso >= limite);
    if (idx < 0 || idx >= total - 1) idx = Math.max(0, total - 2);
    setVentana({ inicio: idx, fin: total - 1 });
  }, [evolucion, periodo]);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el || evolucion.length <= 4) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { inicio, fin } = ventanaRef.current;
      const total = evolucion.length;
      const tam = Math.max(1, fin - inicio);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        const paso = Math.max(1, Math.round(tam * 0.12)) * ((e.shiftKey ? e.deltaY : e.deltaX) > 0 ? 1 : -1);
        const nIni = Math.max(0, Math.min(total - 1 - tam, inicio + paso));
        return setVentana({ inicio: nIni, fin: Math.min(total - 1, nIni + tam) });
      }
      const nuevoTam = Math.max(3, Math.min(total - 1, tam + Math.max(1, Math.round(tam * 0.16)) * (e.deltaY > 0 ? 1 : -1)));
      const nIni = Math.max(0, Math.min(total - 1 - nuevoTam, fin - nuevoTam));
      setVentana({ inicio: nIni, fin: Math.min(total - 1, nIni + nuevoTam) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [evolucion.length]);

  const visibles = useMemo(() => {
    if (evolucion.length === 0) return [];
    const ini = Math.max(0, Math.min(ventana.inicio, evolucion.length - 1));
    const fin = Math.max(ini, Math.min(ventana.fin, evolucion.length - 1));
    return evolucion.slice(ini, fin + 1);
  }, [evolucion, ventana]);

  const { simbolo } = obtenerMonedaInfo(moneda);
  const primero = visibles[0];
  const ultimo = visibles[visibles.length - 1];
  const puntoActivo = hoverIdx !== null && visibles[hoverIdx] ? visibles[hoverIdx] : ultimo;
  const valorInicial = primero?.acumulado ?? 0;
  const ultimoValor = ultimo?.acumulado ?? 0;
  const valorMostrado = puntoActivo?.acumulado ?? ultimoValor;
  const deltaMonto = Number((valorMostrado - valorInicial).toFixed(2));
  const deltaPct = valorInicial !== 0 ? Number(((deltaMonto / Math.abs(valorInicial)) * 100).toFixed(2)) : null;

  const colorBadge = paletaSobria ? "#475569" : "#9333ea";
  const colorLinea = paletaSobria ? "#64748b" : "#a855f7";
  const tamanioVentana = Math.max(1, ventana.fin - ventana.inicio);
  const maxOffset = Math.max(0, evolucion.length - 1 - tamanioVentana);

  const moverVentana = (nIni: number) => {
    const clamped = Math.max(0, Math.min(nIni, maxOffset));
    setVentana({ inicio: clamped, fin: Math.min(evolucion.length - 1, clamped + tamanioVentana) });
  };

  const criptoPlugin = useMemo(
    () => crearCriptoOverlayPlugin({ ultimoValor, simbolo, modoPrivacidad, colorBadge, colorLinea }),
    [colorBadge, colorLinea, modoPrivacidad, simbolo, ultimoValor]
  );

  const { data, options } = useMemo(
    () => buildCriptoLineConfig({
      visibles, moneda, simbolo, modoPrivacidad, paletaSobria, colorLinea,
      onHoverIdx: (idx) => {
        if (hoverIdxRef.current !== idx) { hoverIdxRef.current = idx; setHoverIdx(idx); }
      },
    }),
    [colorLinea, modoPrivacidad, moneda, paletaSobria, simbolo, visibles]
  );

  if (evolucion.length === 0) {
    return <div className="empty-state">No hay suficientes datos para graficar la evolución.</div>;
  }

  return (
    <div>
      <div className="crypto-toolbar">
        <div className="crypto-ticker">
          <span className="crypto-pair">SALDO/{moneda}</span>
          <strong className={`crypto-price tabular-nums ${modoPrivacidad ? "privacy-dots" : ""}`}>
            {mostrarMontoMoneda(formatoMoneda(valorMostrado, moneda), modoPrivacidad, moneda)}
          </strong>
          <span className={`crypto-delta tabular-nums ${deltaMonto >= 0 ? "is-up" : "is-down"} ${modoPrivacidad ? "privacy-dots" : ""}`}>
            {modoPrivacidad
              ? `${simbolo} ••••`
              : `${deltaMonto >= 0 ? "+" : ""}${formatoMoneda(deltaMonto, moneda)}${deltaPct !== null ? ` (${deltaMonto >= 0 ? "+" : ""}${deltaPct}%)` : ""}`}
          </span>
          {puntoActivo && <span className="crypto-date-pill">{puntoActivo.etiqueta}</span>}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <div className="crypto-periods" role="tablist" aria-label="Periodo del gráfico">
            {(["1D", "1M", "6M", "1A", "Todo"] as PeriodoCripto[]).map((p) => (
              <button key={p} type="button" onClick={() => setPeriodo(p)} className={`crypto-period-btn ${periodo === p ? "is-active" : ""}`}>{p}</button>
            ))}
          </div>
          {extraRight}
        </div>
      </div>

      <div
        ref={canvasWrapRef}
        onMouseDown={(e) => { if (maxOffset > 0 && e.button === 0) { setArrastrando(true); dragRef.current = { x: e.clientX, ini: ventana.inicio, tam: tamanioVentana }; } }}
        onMouseMove={(e) => {
          if (!dragRef.current || !canvasWrapRef.current) return;
          const deltaIdx = Math.round((-(e.clientX - dragRef.current.x) / Math.max(200, canvasWrapRef.current.clientWidth)) * dragRef.current.tam);
          const nIni = Math.max(0, Math.min(evolucion.length - 1 - dragRef.current.tam, dragRef.current.ini + deltaIdx));
          setVentana({ inicio: nIni, fin: Math.min(evolucion.length - 1, nIni + dragRef.current.tam) });
        }}
        onMouseUp={() => { setArrastrando(false); dragRef.current = null; }}
        onMouseLeave={() => {
          setArrastrando(false); dragRef.current = null;
          if (hoverIdxRef.current !== null) { hoverIdxRef.current = null; setHoverIdx(null); }
        }}
        className={`chart-wrapper crypto-canvas-wrap ${maxOffset > 0 ? "can-pan" : ""} ${arrastrando ? "is-dragging" : ""}`}
      >
        <Line data={data} options={options} plugins={[criptoPlugin]} />
      </div>

      {maxOffset > 0 && (
        <div className="crypto-scrubber">
          <button type="button" className="crypto-nav-btn" onClick={() => moverVentana(ventana.inicio - 1)} title="Anterior">◀</button>
          <span className="tabular-nums">{primero?.etiqueta}</span>
          <input type="range" min={0} max={maxOffset} value={ventana.inicio} onChange={(e) => moverVentana(Number(e.target.value))} aria-label="Deslizar ventana temporal" className="crypto-range-input" />
          <span className="tabular-nums">{ultimo?.etiqueta}</span>
          <button type="button" className="crypto-nav-btn" onClick={() => moverVentana(ventana.inicio + 1)} title="Siguiente">▶</button>
        </div>
      )}
    </div>
  );
}