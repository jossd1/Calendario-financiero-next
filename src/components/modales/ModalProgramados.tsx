"use client";

import { useEffect, useState } from "react";
import ProgramadosCreateForm from "@/components/modales/ProgramadosCreateForm";
import { formatoMoneda, mostrarMontoMoneda } from "@/lib/monedas";
import type { CategoriaDTO, TransaccionDTO } from "@/types";
import AppIcon from "@/components/AppIcon";

interface ModalProgramadosProps {
  abierto: boolean;
  items: TransaccionDTO[];
  moneda: string;
  categoriasEgreso: CategoriaDTO[];
  categoriasIngreso: CategoriaDTO[];
  hoyIso: string;
  limitarAnios: boolean;
  sumarEnKpi: boolean;
  modoPrivacidad: boolean;
  onCerrar: () => void;
  onToggleSumarEnKpi: (val: boolean) => Promise<void>;
  onActualizado: () => Promise<void>;
  onEditarTx: (tx: TransaccionDTO) => void;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function ModalProgramados({
  abierto,
  items,
  moneda,
  categoriasEgreso,
  categoriasIngreso,
  hoyIso,
  limitarAnios,
  sumarEnKpi,
  modoPrivacidad,
  onCerrar,
  onToggleSumarEnKpi,
  onActualizado,
  onEditarTx,
  onNotificar,
}: ModalProgramadosProps) {
  const [confirmandoId, setConfirmandoId] = useState<number | null>(null);
  const maskClass = modoPrivacidad ? "privacy-dots" : "";

  useEffect(() => {
    if (!abierto) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const totalPendiente = items.reduce(
    (acc, tx) => (tx.tipo === "egreso" ? acc - tx.monto : acc + tx.monto),
    0
  );

  const handleEliminar = async (txId: number) => {
    try {
      const res = await fetch(`/api/transacciones/${txId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.ok) {
        onNotificar("success", "Pago pendiente enviado a papelera.");
        await onActualizado();
      }
    } catch {
      onNotificar("error", "Error al eliminar.");
    }
  };

  const handleMarcarPagado = async (tx: TransaccionDTO) => {
    setConfirmandoId(tx.id);
    try {
      // Si el monto es 0, es solo un recordatorio: se da por cumplido y se elimina sin crear movimiento financiero
      if (tx.monto <= 0) {
        const res = await fetch(`/api/transacciones/${tx.id}?permanente=1`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!data.ok) {
          onNotificar("error", data.error ?? "No se pudo completar el recordatorio.");
          return;
        }
        onNotificar("success", "Recordatorio cumplido.");
        await onActualizado();
        return;
      }

      // Si tiene monto real, se confirma como pagado en el historial financiero
      const res = await fetch(`/api/transacciones/${tx.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tx.tipo,
          monto: tx.monto,
          categoria: tx.categoria,
          descripcion: tx.descripcion,
          fecha: tx.fecha_iso,
          billetera_id: tx.billetera_id,
          estado: "pagado",
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        onNotificar("error", data.error ?? "No se pudo confirmar.");
        return;
      }
      onNotificar("success", "Movimiento confirmado como Pagado.");
      await onActualizado();
    } catch {
      onNotificar("error", "Error de red al procesar.");
    } finally {
      setConfirmandoId(null);
    }
  };

  return (
    <>
      <div className="modal-backdrop-blur" onClick={onCerrar} />
      <div
        className="modal-flotante"
        style={{ maxWidth: "700px" }}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-content-box">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">⏳ Pagos Pendientes</h3>
              <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                Proyección aparte (no alteran tu saldo real hasta confirmarlos)
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                className="period-badge-inline"
                style={{ fontSize: "0.82rem", padding: "3px 10px" }}
              >
                {items.length} pend. ·{" "}
                <span className={maskClass}>
                  {mostrarMontoMoneda(
                    formatoMoneda(totalPendiente, moneda),
                    modoPrivacidad,
                    moneda
                  )}
                </span>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onCerrar}
              >
                ✕
              </button>
            </div>
          </div>

          <ProgramadosCreateForm
            moneda={moneda}
            categoriasEgreso={categoriasEgreso}
            categoriasIngreso={categoriasIngreso}
            hoyIso={hoyIso}
            limitarAnios={limitarAnios}
            onCreado={onActualizado}
            onNotificar={onNotificar}
          />

          <div
            style={{
              maxHeight: "240px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              overflowX: "hidden",
            }}
          >
            {items.length > 0 ? (
              items.map((tx) => {
                const vencidoOHoy = tx.fecha_iso <= hoyIso;
                const esTextoLargo = (tx.descripcion || tx.categoria).length > 34;
                const badgeHoy = vencidoOHoy ? (
                  <span
                    style={{
                      fontSize: "0.68rem",
                      padding: "1px 7px",
                      borderRadius: "6px",
                      background: "rgba(245, 158, 11, 0.18)",
                      color: "#fbbf24",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      flexShrink: 0,
                    }}
                  >
                    {tx.fecha_iso < hoyIso ? "Vencido" : "Hoy"}
                  </span>
                ) : null;

                return (
                  <div
                    key={tx.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: esTextoLargo ? "stretch" : "center",
                      background: vencidoOHoy
                        ? "rgba(245, 158, 11, 0.08)"
                        : "rgba(255,255,255,0.03)",
                      border: vencidoOHoy
                        ? "1px solid rgba(245, 158, 11, 0.42)"
                        : "1px solid var(--border-hairline)",
                      padding: "10px 12px",
                      borderRadius: "9px",
                      gap: "12px",
                    }}
                  >
                    <div
                      style={{
                        flex: "1 1 200px",
                        minWidth: 0,
                        overflowWrap: "anywhere",
                        wordBreak: "break-word",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "7px",
                          flexWrap: esTextoLargo ? "nowrap" : "wrap",
                        }}
                      >
                        {vencidoOHoy && (
                          <span
                            className="hourglass-trampoline"
                            style={{ fontSize: "0.85rem", flexShrink: 0 }}
                          >
                            ⏳
                          </span>
                        )}
                        <strong>{tx.descripcion || tx.categoria}</strong>
                        {!esTextoLargo && badgeHoy}
                      </div>
                      <div
                        style={{
                          fontSize: "0.74rem",
                          color: "var(--text-secondary)",
                          marginTop: "3px",
                        }}
                      >
                        {tx.fecha_fmt} · {tx.categoria}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        justifyContent: "space-between",
                        alignSelf: "stretch",
                        gap: "8px",
                        flexShrink: 0,
                      }}
                    >
                      {esTextoLargo && badgeHoy}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "7px",
                          marginTop: esTextoLargo ? "auto" : 0,
                        }}
                      >
                        {tx.monto > 0 && (
                          <span
                            className={`tabular-nums ${
                              tx.tipo === "ingreso" ? "amt-in" : "amt-out"
                            } ${maskClass}`}
                            style={{ fontWeight: 700, fontSize: "0.88rem" }}
                          >
                            {mostrarMontoMoneda(
                              tx.monto_fmt,
                              modoPrivacidad,
                              moneda,
                              tx.tipo === "ingreso" ? "+" : "-"
                            )}
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={confirmandoId === tx.id}
                          onClick={() => void handleMarcarPagado(tx)}
                          className="btn btn-primary btn-sm"
                          style={{ padding: "3px 9px", fontSize: "0.75rem" }}
                        >
                          {confirmandoId === tx.id
                            ? "..."
                            : tx.monto > 0
                            ? "✓ Pagado"
                            : "✓ Listo"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCerrar();
                            onEditarTx(tx);
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ padding: "3px 7px", fontSize: "0.75rem" }}
                          title="Editar"
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleEliminar(tx.id)}
                          className="btn btn-danger btn-sm"
                          style={{ padding: "3px 7px", fontSize: "0.75rem" }}
                          title="Enviar a papelera"
                        >
                          <AppIcon name="papelera" size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="empty-state" style={{ padding: "20px" }}>
                No tienes pagos pendientes o programados.
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}