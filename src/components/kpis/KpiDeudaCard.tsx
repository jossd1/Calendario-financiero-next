"use client";

import { useState } from "react";
import { formatoMoneda, mostrarMontoMoneda } from "@/lib/monedas";
import type { MetaDeudaDTO } from "@/types";

interface KpiDeudaCardProps {
  metasActivas: MetaDeudaDTO[];
  metaActiva: MetaDeudaDTO | null;
  progresoMeta: number;
  pctMeta: number;
  indiceMeta: number;
  moneda: string;
  modoPrivacidad: boolean;
  onCambiarIndice: (fn: (i: number) => number) => void;
  onAbrirMetas?: () => void;
  onPagarMeta?: (meta: MetaDeudaDTO) => Promise<void>;
  onRefrescarEstado?: () => Promise<void>;
}

export default function KpiDeudaCard({
  metasActivas, metaActiva, progresoMeta, pctMeta, indiceMeta,
  moneda, modoPrivacidad, onCambiarIndice, onAbrirMetas, onPagarMeta, onRefrescarEstado,
}: KpiDeudaCardProps) {
  const [pagadaRecienId, setPagadaRecienId] = useState<number | null>(null);
  const [pagandoMeta, setPagandoMeta] = useState(false);

  const maskClass = modoPrivacidad ? "privacy-dots" : "";
  const esPagada = Boolean(metaActiva && pagadaRecienId === metaActiva.id);
  const listaParaPagar = Boolean(metaActiva && (pctMeta >= 100 || esPagada));

  return (
    <article className={`kpi-card kpi-meta-card ${listaParaPagar ? "is-ready-pay" : ""} ${esPagada ? "is-paid" : ""}`.trim()}>
      {esPagada && (
        <div className="kpi-achievement-pop">↑ Logro: Deuda liquidada</div>
      )}
      <div className="kpi-card-top">
        <span className="kpi-title" style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
          <span className="cat-color-dot" style={{ backgroundColor: esPagada ? "#00d88a" : "#a855f7" }} />
          <span>{esPagada ? "Deuda Pagada" : "Deuda Activa"}</span>
          {metasActivas.length > 1 && (
            <span className="tabular-nums" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
              {(indiceMeta % metasActivas.length) + 1}/{metasActivas.length}
            </span>
          )}
        </span>
        <button type="button" onClick={onAbrirMetas} className="kpi-meta-badge-btn" title="Gestionar Deudas">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {esPagada ? (
              <>
                <path d="M5 13l4 4L19 7" />
                <path d="M12 3v3" />
              </>
            ) : (
              <>
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
              </>
            )}
          </svg>
        </button>
      </div>

      {!metaActiva ? (
        <>
          <strong className="kpi-value" style={{ color: "#a855f7" }}>0%</strong>
          <span className="kpi-meta">Pulsa el icono para agregar una deuda</span>
        </>
      ) : listaParaPagar ? (
        <>
          <div className="kpi-debt-name" title={metaActiva.nombre}>
            {metaActiva.nombre}
          </div>
          <div className={`kpi-debt-amount ${maskClass}`}>
            {mostrarMontoMoneda(
              formatoMoneda(esPagada ? 0 : metaActiva.monto_objetivo, moneda),
              modoPrivacidad,
              moneda
            )}
          </div>
          <div className="kpi-meta-actions">
            <button
              type="button"
              disabled={pagandoMeta || esPagada}
              className="btn-meta-pay"
              onClick={async () => {
                if (!onPagarMeta) return;
                setPagandoMeta(true);
                setPagadaRecienId(metaActiva.id);
                await onPagarMeta(metaActiva);
                setPagandoMeta(false);
              }}
            >
              {esPagada ? "Pagada ✓" : "Pagar deuda"}
            </button>
            <button
              type="button"
              disabled={!esPagada}
              className="btn-meta-next"
              title="Siguiente deuda"
              onClick={async () => {
                setPagadaRecienId(null);
                onCambiarIndice((i) => i + 1);
                await onRefrescarEstado?.();
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </>
      ) : (
        <>
          <strong className="kpi-value" style={{ color: "#a855f7" }}>{pctMeta}%</strong>
          <span className={`kpi-meta tabular-nums ${maskClass}`}>
            {metaActiva.nombre} · {mostrarMontoMoneda(formatoMoneda(progresoMeta, moneda), modoPrivacidad, moneda)} de {mostrarMontoMoneda(formatoMoneda(metaActiva.monto_objetivo, moneda), modoPrivacidad, moneda)}
          </span>
        </>
      )}
    </article>
  );
}