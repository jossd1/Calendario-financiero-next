"use client";

import { useMemo, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { MESES_ES, formatearFechaDMY, parseIsoDateParts } from "@/lib/format";
import { mostrarMontoMoneda } from "@/lib/monedas";
import type { CategoriaDTO, TransaccionDTO } from "@/types";

interface MovimientosDiaCardProps {
  fechaDia: string;
  movimientosPeriodo: TransaccionDTO[];
  categorias: CategoriaDTO[];
  moneda: string;
  modoPrivacidad: boolean;
  expandido?: boolean;
  alturaCompleta?: boolean;
  ultimosCreadosIds?: number[];
  onEditarTx: (tx: TransaccionDTO) => void;
  onEliminarTx: (txId: number) => Promise<void>;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
}

export default function MovimientosDiaCard({
  fechaDia,
  movimientosPeriodo,
  categorias,
  moneda,
  modoPrivacidad,
  expandido = false,
  alturaCompleta = false,
  ultimosCreadosIds = [],
  onEditarTx,
  onEliminarTx,
  onMarcarPagado,
}: MovimientosDiaCardProps) {
  const [pagandoId, setPagandoId] = useState<number | null>(null);

  const colorPorCategoria = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of categorias) {
      mapa.set(c.nombre, c.color || "#3b82f6");
    }
    return mapa;
  }, [categorias]);

  const delDia = useMemo(
    () => movimientosPeriodo.filter((t) => t.fecha_iso === fechaDia),
    [movimientosPeriodo, fechaDia]
  );

  const parts = parseIsoDateParts(fechaDia);
  const tituloDiaCorto = `${String(parts.day).padStart(2, "0")} ${MESES_ES[parts.month]?.slice(0, 3) ?? ""}`;

  const handleConfirmarPago = async (tx: TransaccionDTO) => {
    if (!onMarcarPagado) return;
    setPagandoId(tx.id);
    try {
      await onMarcarPagado(tx);
    } finally {
      setPagandoId(null);
    }
  };

  return (
    <aside className="panel day-movements-card">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "10px",
          gap: "8px",
        }}
      >
        <h4 className="panel-title" style={{ fontSize: "0.92rem" }}>
          Movimientos · {tituloDiaCorto}
        </h4>
        <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
          {delDia.length} reg.
        </span>
      </div>

      {delDia.length > 0 ? (
        <div
          className={`day-movements-scroll ${expandido ? "is-expanded" : ""} ${
            alturaCompleta ? "is-full-sidebar" : ""
          }`.trim()}
        >
          {delDia.map((tx) => {
            const esUltimo = ultimosCreadosIds[0] === tx.id;
            const esSecundario = ultimosCreadosIds[1] === tx.id;
            const esPendiente = tx.estado !== "pagado";
            const glowClass = esUltimo
              ? "is-just-created"
              : esSecundario
              ? "is-recent-secondary"
              : esPendiente
              ? "is-pending-row"
              : "";

            return (
              <div key={tx.id} className={`day-movement-row ${glowClass}`.trim()}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <span
                    className="cat-color-dot"
                    style={{
                      width: "7px",
                      height: "7px",
                      backgroundColor:
                        colorPorCategoria.get(tx.categoria) ?? "#3b82f6",
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="recent-mini-label">
                      {esPendiente && (
                        <span className="pending-hourglass" title={`Estado: ${tx.estado}`}>
                          ⏳
                        </span>
                      )}
                      {tx.descripcion || tx.categoria}
                    </div>
                    <div
                      style={{
                        fontSize: "0.7rem",
                        color: "var(--text-muted)",
                      }}
                    >
                      {tx.categoria}
                      {tx.billetera_nombre ? ` · ${tx.billetera_nombre}` : ""}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    flexShrink: 0,
                  }}
                >
                  {tx.monto > 0 ? (
                    <span
                      className={`tabular-nums ${
                        tx.tipo === "ingreso" ? "amt-in" : "amt-out"
                      } ${modoPrivacidad ? "privacy-dots" : ""}`}
                      style={{ fontSize: "0.8rem", fontWeight: 600 }}
                    >
                      {mostrarMontoMoneda(
                        tx.monto_fmt,
                        modoPrivacidad,
                        moneda,
                        tx.tipo === "ingreso" ? "+" : "-"
                      )}
                    </span>
                  ) : (
                    <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                      Recordatorio
                    </span>
                  )}
                  {esPendiente && onMarcarPagado && (
                    <button
                      type="button"
                      disabled={pagandoId === tx.id}
                      onClick={() => void handleConfirmarPago(tx)}
                      className="btn-quick-paid"
                      title={tx.monto > 0 ? "Marcar como pagado" : "Marcar como completado"}
                    >
                      {pagandoId === tx.id ? "..." : tx.monto > 0 ? "✓ Pagado" : "✓ Listo"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditarTx(tx)}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: "2px 6px", fontSize: "0.72rem" }}
                    title="Editar"
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    onClick={() => void onEliminarTx(tx.id)}
                    className="btn btn-danger btn-sm"
                    style={{ padding: "2px 6px", fontSize: "0.72rem" }}
                    title="Enviar a papelera"
                  >
                    <AppIcon name="papelera" size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            fontSize: "0.8rem",
            color: "var(--text-muted)",
            textAlign: "center",
            padding: "16px 0",
          }}
        >
          No hay movimientos registrados el {formatearFechaDMY(fechaDia)}.
        </div>
      )}
    </aside>
  );
}