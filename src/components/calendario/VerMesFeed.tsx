"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { parseIsoDateParts } from "@/lib/format";
import { formatoMoneda, mostrarMontoMoneda } from "@/lib/monedas";
import type { BilleteraDTO, TransaccionDTO } from "@/types";
import { useScrollFondoDashboard } from "@/hooks/useScrollFondoDashboard";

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
  onEliminarTx: (txId: number) => void;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
}

const TAMANO_BLOQUE_DIAS = 8;

export default function VerMesFeed({
  items, mesNum, anioNum, nombreMes, moneda, colorPorCategoria,
  billeteraMap, tieneBilleteras, modoPrivacidad, armadoTxId,
  onEditarTx, onEliminarTx, onMarcarPagado,
}: VerMesFeedProps) {
  const scrollDesbloqueado = useScrollFondoDashboard();
  const [diasVisiblesCount, setDiasVisiblesCount] = useState(TAMANO_BLOQUE_DIAS);
  const centinelaRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  const agrupadosPorDia = useMemo(() => {
    const mapa = new Map<string, TransaccionDTO[]>();
    for (const tx of items) {
      const arr = mapa.get(tx.fecha_iso) ?? [];
      arr.push(tx);
      mapa.set(tx.fecha_iso, arr);
    }
    for (const arr of mapa.values()) {
      arr.sort((a, b) => (a.creado_en_ms ?? a.id) - (b.creado_en_ms ?? b.id) || a.id - b.id);
    }
    return Array.from(mapa.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  useEffect(() => {
    setDiasVisiblesCount(TAMANO_BLOQUE_DIAS);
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

  if (items.length === 0) {
    return <div className="empty-state">No hay transacciones registradas en este mes.</div>;
  }

  const diasMostrados = agrupadosPorDia.slice(0, diasVisiblesCount);

  return (
    <div
      ref={feedRef}
      className="vm-days-feed-linear"
      style={{ overflowY: scrollDesbloqueado ? "auto" : "hidden" }}
    >
      {diasMostrados.map(([fechaIso, itemsDelDia]) => {
        const parts = parseIsoDateParts(fechaIso);
        const netoDia = itemsDelDia.reduce(
          (acc, t) => acc + (t.tipo === "ingreso" ? t.monto : -t.monto),
          0
        );

        return (
          <section key={fechaIso} className="vm-linear-day-group">
            <div className="vm-linear-day-header">
              <div className="vm-linear-day-left">
                <span className="vm-day-title tabular-nums">
                  {String(parts.day).padStart(2, "0")} {nombreMes.slice(0, 3)}
                </span>
                <span className="vm-day-count">
                  · {itemsDelDia.length} {itemsDelDia.length === 1 ? "movimiento" : "movimientos"}
                </span>
              </div>
              <span
                className={`vm-day-net tabular-nums ${netoDia >= 0 ? "amt-in" : "amt-out"} ${
                  modoPrivacidad ? "privacy-dots" : ""
                }`}
              >
                {mostrarMontoMoneda(
                  formatoMoneda(Math.abs(netoDia), moneda),
                  modoPrivacidad,
                  moneda,
                  netoDia >= 0 ? "+" : "-"
                )}
              </span>
            </div>

            <div className="vm-linear-rows-box">
              {itemsDelDia.map((tx, idx) => {
                const bil = tx.billetera_id ? billeteraMap.get(tx.billetera_id) : undefined;
                const esPendiente = tx.estado !== "pagado";

                return (
                  <div
                    key={tx.id}
                    className={`vm-tx-clean-row ${tieneBilleteras ? "has-wallet" : ""} ${
                      esPendiente ? "is-pending-row" : ""
                    }`.trim()}
                  >
                    <span className="vm-tx-num tabular-nums">{idx + 1}</span>
                    <span className="vm-tx-hora tabular-nums">{tx.hora_fmt || "—"}</span>
                    <span
                      className={`tabular-nums ${tx.tipo === "ingreso" ? "amt-in" : "amt-out"} ${
                        modoPrivacidad ? "privacy-dots" : ""
                      }`}
                      style={{ fontWeight: 600 }}
                    >
                      {mostrarMontoMoneda(
                        tx.monto_fmt,
                        modoPrivacidad,
                        moneda,
                        tx.tipo === "ingreso" ? "+" : "-"
                      )}
                    </span>
                    <span className="vm-tx-cat">
                      <span
                        className="cat-color-dot"
                        style={{ backgroundColor: colorPorCategoria.get(tx.categoria) ?? "#3b82f6" }}
                      />
                      {esPendiente && (
                        <span className="pending-hourglass" title={`Estado: ${tx.estado}`}>⏳</span>
                      )}
                      <span>{tx.categoria}</span>
                    </span>
                    {tieneBilleteras && (
                      <span className="vm-tx-wallet">
                        {bil ? `${bil.icono} ${bil.nombre}` : tx.billetera_nombre || "—"}
                      </span>
                    )}
                    <span className="vm-tx-note">{tx.descripcion || "—"}</span>
                    <div className="row-actions">
                      {esPendiente && onMarcarPagado && (
                        <button
                          type="button"
                          onClick={() => void onMarcarPagado(tx)}
                          className="btn-quick-paid"
                          title="Marcar como pagado"
                        >
                          ✓ Pagado
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditarTx(tx)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: "2px 6px", fontSize: "0.75rem" }}
                        title="Editar"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        onClick={() => onEliminarTx(tx.id)}
                        className={`btn btn-danger btn-sm ${armadoTxId === tx.id ? "btn-danger-armed" : ""}`}
                        style={{ padding: "2px 6px", fontSize: "0.75rem" }}
                        title="Eliminar"
                      >
                        {armadoTxId === tx.id ? "⚠️" : <AppIcon name="papelera" size={14} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {diasVisiblesCount < agrupadosPorDia.length && <div ref={centinelaRef} style={{ height: "12px" }} />}
    </div>
  );
}