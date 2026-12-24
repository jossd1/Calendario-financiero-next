"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { DIAS_SEMANA_ES, buildIsoDate, daysInMonth, parseIsoDateParts } from "@/lib/format";
import { formatoMoneda, mostrarMontoMoneda } from "@/lib/monedas";
import type { BilleteraDTO, TransaccionDTO } from "@/types";

interface VerMesFeedProps {
  items: TransaccionDTO[];
  mesNum: number;
  anioNum: number;
  nombreMes: string;
  moneda: string;
  colorPorCategoria: Map<string, string>;
  billeteraMap: Map<number, BilleteraDTO>;
  tieneBilleteras: boolean;
  modoPrivacidad: boolean;
  armadoTxId: number | null;
  onEditarTx: (tx: TransaccionDTO) => void;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
  onEliminarTx: (txId: number) => void;
}

const TAMANO_BLOQUE_DIAS = 6;

export default function VerMesFeed({
  items, mesNum, anioNum, nombreMes, moneda, colorPorCategoria,
  billeteraMap, tieneBilleteras, modoPrivacidad, armadoTxId,
  onEditarTx, onEliminarTx, onMarcarPagado,
}: VerMesFeedProps) {
  const [soloConActividad, setSoloConActividad] = useState(false);
  const [diasVisiblesCount, setDiasVisiblesCount] = useState(TAMANO_BLOQUE_DIAS);
  const [diaActivo, setDiaActivo] = useState<string | null>(null);
  const centinelaRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  const agrupadosPorDia = useMemo(() => {
    const mapa = new Map<string, TransaccionDTO[]>();
    for (const tx of items) {
      const arr = mapa.get(tx.fecha_iso) ?? [];
      arr.push(tx);
      mapa.set(tx.fecha_iso, arr);
    }
    // Orden cronológico: el más viejo arriba, el más nuevo abajo
    for (const arr of mapa.values()) {
      arr.sort((a, b) => (a.creado_en_ms ?? a.id) - (b.creado_en_ms ?? b.id) || a.id - b.id);
    }
    return Array.from(mapa.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const setDiasConTx = useMemo(
    () => new Set(agrupadosPorDia.map(([fecha]) => fecha)),
    [agrupadosPorDia]
  );

  const diasDelMes = useMemo(() => {
    const totalDias = daysInMonth(anioNum, mesNum);
    const lista = Array.from({ length: totalDias }, (_, idx) => {
      const dia = idx + 1;
      const fechaIso = buildIsoDate(anioNum, mesNum, dia);
      return { dia, fechaIso, tieneTx: setDiasConTx.has(fechaIso) };
    });
    return soloConActividad ? lista.filter((d) => d.tieneTx) : lista;
  }, [anioNum, mesNum, setDiasConTx, soloConActividad]);

  useEffect(() => {
    setDiasVisiblesCount(TAMANO_BLOQUE_DIAS);
    setDiaActivo(agrupadosPorDia[0]?.[0] ?? null);
  }, [mesNum, anioNum, agrupadosPorDia]);

  useEffect(() => {
    const el = centinelaRef.current;
    const root = feedRef.current;
    if (!el || !root || diasVisiblesCount >= agrupadosPorDia.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setDiasVisiblesCount((c) => Math.min(agrupadosPorDia.length, c + TAMANO_BLOQUE_DIAS));
        }
      },
      { root, rootMargin: "220px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [diasVisiblesCount, agrupadosPorDia.length]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-vm-fecha]"));
    if (cards.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visibles = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topFecha = visibles[0]?.target.getAttribute("data-vm-fecha");
        if (topFecha) setDiaActivo(topFecha);
      },
      { root, rootMargin: "-10px 0px -70% 0px", threshold: 0.01 }
    );
    for (const c of cards) obs.observe(c);
    return () => obs.disconnect();
  }, [diasVisiblesCount, agrupadosPorDia]);

  const irADia = (fechaIso: string) => {
    const idx = agrupadosPorDia.findIndex(([f]) => f === fechaIso);
    if (idx < 0) return;
    setDiaActivo(fechaIso);

    const posicionar = () => {
      const root = feedRef.current;
      const target = document.getElementById(`vm-dia-${fechaIso}`);
      if (!root || !target) return;
      root.scrollTo({ top: Math.max(0, target.offsetTop - 4), behavior: "auto" });
    };

    if (idx >= diasVisiblesCount) {
      setDiasVisiblesCount(idx + 2);
      requestAnimationFrame(() => requestAnimationFrame(posicionar));
      return;
    }
    posicionar();
  };

  if (items.length === 0) {
    return <div className="empty-state">No hay transacciones registradas en este mes.</div>;
  }

  const diasMostrados = agrupadosPorDia.slice(0, diasVisiblesCount);

  return (
    <div className="vm-workspace">
      <aside className="vm-day-ribbon" aria-label="Mapa de días del mes">
        <button
          type="button"
          onClick={() => setSoloConActividad((v) => !v)}
          className={`vm-ribbon-header ${soloConActividad ? "is-filtered" : ""}`}
          title="Clic para alternar: todos los días del mes / solo días con registros"
        >
          {nombreMes.slice(0, 3)}
        </button>

        <div className="vm-ribbon-track">
          {diasDelMes.map(({ dia, fechaIso, tieneTx }) => {
            const activo = diaActivo === fechaIso;
            return (
              <button
                key={fechaIso}
                type="button"
                disabled={!tieneTx}
                onClick={() => irADia(fechaIso)}
                className={`vm-day-node tabular-nums ${tieneTx ? "has-activity" : ""} ${activo ? "is-active" : ""}`}
              >
                {String(dia).padStart(2, "0")}
              </button>
            );
          })}
        </div>
      </aside>

      <div ref={feedRef} className="vm-days-feed">
        {diasMostrados.map(([fechaIso, itemsDelDia]) => {
          const parts = parseIsoDateParts(fechaIso);
          const dowIndex = (new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay() + 6) % 7;
          const diaNombre = (DIAS_SEMANA_ES[dowIndex] ?? "").slice(0, 3);
          const netoDia = itemsDelDia.reduce((acc, t) => acc + (t.tipo === "ingreso" ? t.monto : -t.monto), 0);

          return (
            <article
              key={fechaIso}
              id={`vm-dia-${fechaIso}`}
              data-vm-fecha={fechaIso}
              className={`vm-day-card ${diaActivo === fechaIso ? "is-active" : ""}`}
            >
              <aside className="vm-day-first-col">
                <div className="vm-day-first-sticky">
                  <div>
                    <div className="vm-day-title tabular-nums">{parts.day} {nombreMes.slice(0, 3)}</div>
                    <div className="vm-day-dow">{diaNombre}</div>
                  </div>
                  <div>
                    <div className={`vm-day-net tabular-nums ${netoDia >= 0 ? "amt-in" : "amt-out"} ${modoPrivacidad ? "privacy-dots" : ""}`}>
                      {mostrarMontoMoneda(formatoMoneda(Math.abs(netoDia), moneda), modoPrivacidad, moneda, netoDia >= 0 ? "+" : "-")}
                    </div>
                    <div className="vm-day-count">
                      {itemsDelDia.length} {itemsDelDia.length === 1 ? "movimiento" : "movimientos"}
                    </div>
                  </div>
                </div>
              </aside>

              <div className="vm-tx-col">
                <div className={`vm-tx-head-row ${tieneBilleteras ? "has-wallet" : ""}`}>
                  <span>Hora</span>
                  <span>Monto</span>
                  <span>Categoría</span>
                  {tieneBilleteras && <span>Billetera</span>}
                  <span>Nota</span>
                  <span aria-hidden="true" />
                  <span>Acción</span>
                </div>

                {itemsDelDia.map((tx, idx) => {
                  const bil = tx.billetera_id ? billeteraMap.get(tx.billetera_id) : undefined;
                  const esPendiente = tx.estado !== "pagado";
                  return (
                    <div key={tx.id} className={`vm-tx-clean-row ${tieneBilleteras ? "has-wallet" : ""} ${esPendiente ? "is-pending-row" : ""}`.trim()}>
                      <span className="vm-tx-hora tabular-nums">{tx.hora_fmt || "—"}</span>
                      <span className={`tabular-nums ${tx.tipo === "ingreso" ? "amt-in" : "amt-out"} ${modoPrivacidad ? "privacy-dots" : ""}`} style={{ fontWeight: 600 }}>
                        {mostrarMontoMoneda(tx.monto_fmt, modoPrivacidad, moneda, tx.tipo === "ingreso" ? "+" : "-")}
                      </span>
                      <span className="vm-tx-cat">
                        <span className="cat-color-dot" style={{ backgroundColor: colorPorCategoria.get(tx.categoria) ?? "#3b82f6" }} />
                        {esPendiente && <span className="pending-hourglass" title={`Estado: ${tx.estado}`}>⏳</span>}
                        <span>{tx.categoria}</span>
                      </span>
                      {tieneBilleteras && (
                        <span className="vm-tx-wallet">
                          {bil ? `${bil.icono} ${bil.nombre}` : tx.billetera_nombre || "—"}
                        </span>
                      )}
                      <span className="vm-tx-note">{tx.descripcion || "—"}</span>
                      <span className="vm-tx-num tabular-nums">{idx + 1}</span>
                      <div className="row-actions">
                        {esPendiente && onMarcarPagado && (
                          <button type="button" onClick={() => void onMarcarPagado(tx)} className="btn-quick-paid" title="Marcar como pagado">✓ Pagado</button>
                        )}
                        <button type="button" onClick={() => onEditarTx(tx)} className="btn btn-secondary btn-sm" style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Editar">✏️</button>
                        <button type="button" onClick={() => onEliminarTx(tx.id)} className={`btn btn-danger btn-sm ${armadoTxId === tx.id ? "btn-danger-armed" : ""}`} style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Eliminar">
                          {armadoTxId === tx.id ? "⚠️" : <AppIcon name="papelera" size={14} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
        {diasVisiblesCount < agrupadosPorDia.length && <div ref={centinelaRef} style={{ height: "12px" }} />}
      </div>
    </div>
  );
}