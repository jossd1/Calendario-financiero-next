"use client";

import { useEffect, useMemo, useState } from "react";
import EditableText from "@/components/EditableText";
import GraficosFinancieros from "@/components/analisis/GraficosFinancieros";
import { MESES_ES, parseIsoDateParts } from "@/lib/format";
import { formatoMoneda, mostrarMontoMoneda } from "@/lib/monedas";
import type { AnalisisResultadoDTO, CategoriaDTO, ModoAnalisis, TextosUI } from "@/types";

interface PanelAnalisisProps {
  analisis: AnalisisResultadoDTO;
  moneda: string;
  categorias: CategoriaDTO[];
  modoAnalisis: ModoAnalisis;
  manualDesde: string;
  manualHasta: string;
  manualTipo: "todos" | "ingreso" | "egreso";
  mostrarComparativa?: boolean;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
  textos: TextosUI;
  editModeTextos: boolean;
  onGuardarTexto: (clave: string, valor: string) => void;
  onCambiarModoAnalisis: (modo: ModoAnalisis) => void;
  onAplicarManual: (desde: string, hasta: string, tipo: "todos" | "ingreso" | "egreso") => Promise<void>;
  onResetearAutomatico: () => Promise<void>;
}

function formatearRangoCorto(desde: string, hasta: string): string {
  const p1 = parseIsoDateParts(desde);
  const p2 = parseIsoDateParts(hasta);
  const m1 = (MESES_ES[p1.month] ?? "").slice(0, 3);
  const m2 = (MESES_ES[p2.month] ?? "").slice(0, 3);
  const d1 = String(p1.day).padStart(2, "0");
  const d2 = String(p2.day).padStart(2, "0");
  return p1.year === p2.year
    ? `${d1} ${m1} – ${d2} ${m2} ${p2.year}`
    : `${d1} ${m1} ${p1.year} – ${d2} ${m2} ${p2.year}`;
}

export default function PanelAnalisis({
  analisis, moneda, categorias, modoAnalisis, manualDesde, manualHasta, manualTipo,
  mostrarComparativa = true, modoPrivacidad, paletaSobria, textos, editModeTextos,
  onGuardarTexto, onCambiarModoAnalisis, onAplicarManual, onResetearAutomatico,
}: PanelAnalisisProps) {
  const [desdeInput, setDesdeInput] = useState(manualDesde || analisis.desde);
  const [hastaInput, setHastaInput] = useState(manualHasta || analisis.hasta);

  useEffect(() => {
    setDesdeInput(manualDesde || analisis.desde);
    setHastaInput(manualHasta || analisis.hasta);
  }, [manualDesde, manualHasta, analisis.desde, analisis.hasta]);

  const colorPorCategoria = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of categorias) mapa.set(c.nombre, c.color || "#3b82f6");
    return mapa;
  }, [categorias]);

  const diasRango = useMemo(() => {
    const t1 = new Date(`${analisis.desde}T00:00:00Z`).getTime();
    const t2 = new Date(`${analisis.hasta}T00:00:00Z`).getTime();
    const diff = Math.round((t2 - t1) / 86400000) + 1;
    return Number.isFinite(diff) && diff > 0 ? diff : 1;
  }, [analisis.desde, analisis.hasta]);

  const maskClass = modoPrivacidad ? "privacy-dots" : "";

  return (
    <section className="panel" id="analisis">
      <div className="panel-header" style={{ marginBottom: "12px" }}>
        <h3 className="panel-title">
          <EditableText clave="tituloAnalisis" textos={textos} editMode={editModeTextos} onGuardarTexto={onGuardarTexto} />
        </h3>

        <div className="analisis-controls-wrap">
          <div className={`manual-slide-drawer ${modoAnalisis === "manual" ? "is-open" : ""}`} aria-hidden={modoAnalisis !== "manual"}>
            <label className="manual-date-pill">
              <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>Desde</span>
              <span>📅</span>
              <input type="date" aria-label="Desde" value={desdeInput} onChange={(e) => { setDesdeInput(e.target.value); if (e.target.value && hastaInput) void onAplicarManual(e.target.value, hastaInput, manualTipo); }} className="manual-date-input" />
            </label>
            <label className="manual-date-pill">
              <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>Hasta</span>
              <span>📅</span>
              <input type="date" aria-label="Hasta" value={hastaInput} onChange={(e) => { setHastaInput(e.target.value); if (desdeInput && e.target.value) void onAplicarManual(desdeInput, e.target.value, manualTipo); }} className="manual-date-input" />
            </label>
          </div>

          <div className="mini-mode-switch" role="tablist" aria-label="Modo de análisis">
            <button type="button" className={modoAnalisis === "auto" ? "active" : ""} onClick={() => { onCambiarModoAnalisis("auto"); void onResetearAutomatico(); }}>
              Automatico
            </button>
            <button type="button" className={modoAnalisis === "manual" ? "active" : ""} onClick={() => onCambiarModoAnalisis("manual")}>
              Manual
            </button>
          </div>
        </div>
      </div>

      <div className="mini-telemetry-grid">
        <div className="m-card in">
          <span className="m-label">Ingresos</span>
          <strong className={`m-value amt-in tabular-nums ${maskClass}`}>
            {mostrarMontoMoneda(formatoMoneda(analisis.total_ingresos, moneda), modoPrivacidad, moneda, "+")}
          </strong>
        </div>
        <div className="m-card out">
          <span className="m-label">Egresos</span>
          <strong className={`m-value amt-out tabular-nums ${maskClass}`}>
            {mostrarMontoMoneda(formatoMoneda(analisis.total_egresos, moneda), modoPrivacidad, moneda, "-")}
          </strong>
        </div>
        <div className="m-card net">
          <span className="m-label">Neto</span>
          <strong className={`m-value tabular-nums ${analisis.balance_neto >= 0 ? "amt-in" : "amt-out"} ${maskClass}`} style={{ color: analisis.balance_neto >= 0 ? "var(--neutral-color)" : undefined }}>
            {mostrarMontoMoneda(formatoMoneda(Math.abs(analisis.balance_neto), moneda), modoPrivacidad, moneda, analisis.balance_neto >= 0 ? "+" : "-")}
          </strong>
        </div>

       <div className="m-card period">
          <span className="m-label" style={{ color: "#a5b4fc" }}>Periodo analizado</span>
          <div className="m-date-text tabular-nums">{formatearRangoCorto(analisis.desde, analisis.hasta)}</div>
        </div>
      </div>

      <GraficosFinancieros
        chartData={analisis.chart_data}
        desgloseEgresos={analisis.desglose_egresos_pct}
        desgloseIngresos={analisis.desglose_ingresos_pct}
        totalIngresos={analisis.total_ingresos}
        totalEgresos={analisis.total_egresos}
        diasRango={diasRango}
        mostrarComparativa={mostrarComparativa}
        moneda={moneda}
        colorPorCategoria={colorPorCategoria}
        modoPrivacidad={modoPrivacidad}
        paletaSobria={paletaSobria}
        textos={textos}
        editModeTextos={editModeTextos}
        onGuardarTexto={onGuardarTexto}
      />
    </section>
  );
}