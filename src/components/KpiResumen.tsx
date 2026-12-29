"use client";

import { useState, type CSSProperties } from "react";
import EditableText from "@/components/EditableText";
import {
  formatoMoneda,
  formatoMonedaCompacto,
  mostrarMontoMoneda,
} from "@/lib/monedas";
import type {
  ComparativaKpiDTO,
  MetaDeudaDTO,
  TextosUI,
  TopEgresoKpiDTO,
  VistaCalendario,
} from "@/types";

interface KpiResumenProps {
  tituloPeriodo: string;
  moneda: string;
  totalIngresos: number;
  totalEgresos: number;
  balanceNeto: number;
  comparativaKpi: ComparativaKpiDTO | null;
  topEgresoKpi: TopEgresoKpiDTO | null;
  mostrarComparativa: boolean;
  mostrarTopEgreso: boolean;
  modoPrivacidad: boolean;
  textos: TextosUI;
  resplandorActivo?: boolean;
  kpiModoGeneral?: boolean;
  editModeTextos?: boolean;
  vista?: VistaCalendario;
  onGuardarTexto?: (clave: string, valor: string) => void;
  esMesActual?: boolean;
  balanceNetoGeneral?: number;
  metasDeudas?: MetaDeudaDTO[];
  onAbrirMetas?: () => void;
  onPagarMeta?: (meta: MetaDeudaDTO) => Promise<void>;
}

export default function KpiResumen({
  tituloPeriodo,
  moneda,
  totalIngresos,
  totalEgresos,
  balanceNeto,
  resplandorActivo,
  kpiModoGeneral,
  vista,
  comparativaKpi,
  topEgresoKpi,
  mostrarComparativa,
  mostrarTopEgreso,
  modoPrivacidad,
  textos,
  esMesActual,
  balanceNetoGeneral,
  metasDeudas,
  onAbrirMetas,
  onPagarMeta,
}: KpiResumenProps) {
  const [indiceMeta, setIndiceMeta] = useState(0);
  const [pagadaRecienId, setPagadaRecienId] = useState<number | null>(null);
  const [pagandoMeta, setPagandoMeta] = useState(false);

  const usarKpiMetas = Boolean(esMesActual && !kpiModoGeneral);
  const metasActivas = (metasDeudas ?? []).filter((m) => !m.pagada);
  const metaActiva = metasActivas[indiceMeta % Math.max(1, metasActivas.length)] ?? null;
  const progresoMeta = metaActiva
    ? Math.min(metaActiva.monto_objetivo, Math.max(0, (balanceNetoGeneral ?? 0) + metaActiva.monto_abonado))
    : 0;
  const pctMeta =
    metaActiva && metaActiva.monto_objetivo > 0
      ? Math.min(100, Number(((progresoMeta / metaActiva.monto_objetivo) * 100).toFixed(1)))
      : 0;

  const mostrarCuartoKpi = usarKpiMetas || Boolean(mostrarTopEgreso && topEgresoKpi);
  const balanceColor = balanceNeto >= 0 ? "var(--neutral-color)" : "var(--expense-color)";
  const maskClass = modoPrivacidad ? "privacy-dots" : "";

  const renderDeltaPct = (delta: number | null, invertirColores = false) => {
    if (delta === null) {
      return (
        <span className="kpi-delta" style={{ color: "var(--text-muted)" }}>
          Sin base en periodo anterior
        </span>
      );
    }
    const positivo = delta >= 0;
    const bueno = invertirColores ? delta <= 0 : delta >= 0;
    return (
      <span className={`kpi-delta tabular-nums ${bueno ? "amt-in" : "amt-out"}`}>
        {positivo ? "▲ +" : "▼ "}
        {delta}% vs periodo anterior
      </span>
    );
  };

  const claseGlow =
    resplandorActivo && (vista === "general" || kpiModoGeneral) ? "glow-kpi-general" : "";

  return (
    <section className={`kpi-grid ${mostrarCuartoKpi ? "kpi-grid-4" : ""} ${claseGlow}`.trim()}>
      {/* 1. INGRESOS */}
      <article className="kpi-card">
        <div className="kpi-card-top">
          <span className="kpi-title">
            <EditableText clave="kpiIngresosTitulo" textos={textos} />
          </span>
          <span
            className="kpi-icon-badge"
            style={{
              color: "var(--income-color)",
              backgroundColor: "var(--income-soft)",
              borderColor: "rgba(16, 185, 129, 0.25)",
            }}
            aria-hidden="true"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            </svg>
          </span>
        </div>
        <strong
          className={`kpi-value income ${maskClass}`}
          title={!modoPrivacidad ? formatoMoneda(totalIngresos, moneda) : undefined}
        >
          {mostrarMontoMoneda(
            formatoMonedaCompacto(totalIngresos, moneda, Infinity, 100000000),
            modoPrivacidad,
            moneda
          )}
        </strong>
        {mostrarComparativa && comparativaKpi && (
          <div>{renderDeltaPct(comparativaKpi.ingresos_pct_delta, false)}</div>
        )}
        <span className="kpi-meta">
          {tituloPeriodo} · <EditableText clave="kpiIngresosSub" textos={textos} />
        </span>
      </article>

      {/* 2. EGRESOS */}
      <article className="kpi-card">
        <div className="kpi-card-top">
          <span className="kpi-title">
            <EditableText clave="kpiEgresosTitulo" textos={textos} />
          </span>
          <span
            className="kpi-icon-badge"
            style={{
              color: "var(--expense-color)",
              backgroundColor: "var(--expense-soft)",
              borderColor: "rgba(239, 68, 68, 0.25)",
            }}
            aria-hidden="true"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
              <polyline points="16 17 22 17 22 11" />
            </svg>
          </span>
        </div>
        <strong
          className={`kpi-value expense ${maskClass}`}
          title={!modoPrivacidad ? formatoMoneda(totalEgresos, moneda) : undefined}
        >
          {mostrarMontoMoneda(
            formatoMonedaCompacto(totalEgresos, moneda, Infinity, 100000000),
            modoPrivacidad,
            moneda
          )}
        </strong>
        {mostrarComparativa && comparativaKpi && (
          <div>{renderDeltaPct(comparativaKpi.egresos_pct_delta, true)}</div>
        )}
        <span className="kpi-meta">
          {tituloPeriodo} · <EditableText clave="kpiEgresosSub" textos={textos} />
        </span>
      </article>

      {/* 3. BALANCE NETO */}
      <article className="kpi-card">
        <div className="kpi-card-top">
          <span className="kpi-title">
            <EditableText clave="kpiBalanceTitulo" textos={textos} />
          </span>
          <span
            className="kpi-icon-badge"
            style={{
              color: "var(--neutral-color)",
              backgroundColor: "var(--accent-soft)",
              borderColor: "rgba(148, 163, 184, 0.25)",
            }}
            aria-hidden="true"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v18" />
              <path d="M5 7h14" />
              <path d="M5 7l-2.5 6h5L5 7z" />
              <path d="M19 7l-2.5 6h5L19 7z" />
              <path d="M8 21h8" />
            </svg>
          </span>
        </div>
        <strong
          className={`kpi-value ${balanceNeto >= 0 ? "balance-pos" : "balance-neg"} ${maskClass}`}
          title={!modoPrivacidad ? formatoMoneda(balanceNeto, moneda) : undefined}
        >
          {mostrarMontoMoneda(
            formatoMonedaCompacto(balanceNeto, moneda, Infinity, 100000000),
            modoPrivacidad,
            moneda
          )}
        </strong>
        {mostrarComparativa && comparativaKpi && (
          <div>
            <span className={`kpi-delta tabular-nums ${comparativaKpi.balance_diff >= 0 ? "amt-in" : "amt-out"}`}>
              {comparativaKpi.balance_diff >= 0 ? "▲ +" : "▼ "}
              {mostrarMontoMoneda(formatoMoneda(comparativaKpi.balance_diff, moneda), modoPrivacidad, moneda)} vs periodo anterior
            </span>
          </div>
        )}
        <span className="kpi-meta">
          {tituloPeriodo} · <EditableText clave="kpiBalanceSub" textos={textos} />
        </span>

        {usarKpiMetas && metaActiva && (
          <div className="neto-guide-track" title={`${pctMeta}% de ${metaActiva.nombre}`}>
            <div className="neto-guide-fill" style={{ width: `${pctMeta}%` }} />
          </div>
        )}
      </article>

      {/* 4. METAS/DEUDAS (MES ACTUAL) O MAYOR EGRESO (OTROS PERIODOS) */}
      {usarKpiMetas ? (() => {
        const esPagada = Boolean(metaActiva && pagadaRecienId === metaActiva.id);
        return (
          <article className={`kpi-card kpi-meta-card ${esPagada ? "is-paid" : ""}`}>
            {esPagada && (
              <div className="kpi-achievement-pop">↑ Logro: Completada</div>
            )}
            <div className="kpi-card-top">
              <span className="kpi-title" style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                <span className="cat-color-dot" style={{ backgroundColor: esPagada ? "#00d88a" : "#a855f7" }} />
                {metaActiva
                  ? esPagada
                    ? metaActiva.tipo === "deuda" ? "Deuda Pagada" : "Meta Completada"
                    : metaActiva.tipo === "deuda" ? "Deuda Activa" : "Meta Activa"
                  : "Metas / Deudas"}
              </span>
              <button type="button" onClick={onAbrirMetas} className="kpi-meta-badge-btn" title="Gestionar Metas y Deudas">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
                <span className="kpi-meta">Pulsa 🎯 para crear tu primera meta</span>
              </>
            ) : pctMeta >= 100 || esPagada ? (
              <>
                <strong className="kpi-value kpi-top-cat-name" style={{ color: "var(--text-primary)", fontSize: "1.18rem" }}>
                  {metaActiva.nombre}
                </strong>
                <div className={`tabular-nums ${maskClass}`} style={{ fontSize: "1.15rem", fontWeight: 700, color: esPagada ? "#00d88a" : "#a855f7" }}>
                  {mostrarMontoMoneda(formatoMoneda(esPagada ? 0 : metaActiva.monto_objetivo, moneda), modoPrivacidad, moneda)}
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
                    {esPagada ? "Pagada ✓" : metaActiva.tipo === "deuda" ? "Pagar deuda" : "Completar meta"}
                  </button>
                  <button
                    type="button"
                    disabled={metasActivas.length <= 1 || !esPagada}
                    className="btn-meta-next"
                    title="Siguiente meta/deuda"
                    onClick={() => {
                      setPagadaRecienId(null);
                      setIndiceMeta((i) => i + 1);
                    }}
                  >
                    →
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
      })() : mostrarCuartoKpi && topEgresoKpi ? (
        <article
          className="kpi-card kpi-top-egreso-card"
          style={
            {
              "--kpi-top-accent": topEgresoKpi.color,
              "--kpi-cat-color": topEgresoKpi.color,
            } as CSSProperties
          }
        >
          <div className="kpi-card-top">
            <span className="kpi-title" style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
              <span className="cat-color-dot kpi-top-dot" style={{ backgroundColor: "var(--kpi-cat-color)" }} />
              <EditableText clave="kpiTopEgresoTitulo" textos={textos} />
            </span>
            <span className="kpi-icon-badge kpi-top-badge" aria-hidden="true">
              <svg width="14" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
              </svg>
            </span>
          </div>
          <strong className="kpi-value kpi-top-cat-name">{topEgresoKpi.categoria}</strong>
          <div
            className={`tabular-nums kpi-top-amount ${maskClass}`}
            style={{ color: "color-mix(in srgb, var(--kpi-cat-color, var(--range-end-color)) 76%, #000000)" }}
            title={!modoPrivacidad ? topEgresoKpi.monto_fmt : undefined}
          >
            {mostrarMontoMoneda(
              formatoMonedaCompacto(topEgresoKpi.monto, moneda, Infinity, 100000000),
              modoPrivacidad,
              moneda
            )}{" "}
            ({topEgresoKpi.porcentaje}%)
          </div>
          <span className="kpi-meta">{topEgresoKpi.cantidad} movimiento(s) en el periodo</span>
        </article>
      ) : null}
    </section>
  );
}