"use client";

import AppIcon from "@/components/AppIcon";
import { mostrarMontoMoneda } from "@/lib/monedas";
import type { BilleteraDTO, TransaccionDTO } from "@/types";

interface HistorialTableProps {
  items: TransaccionDTO[];
  simbolo: string;
  moneda: string;
  colorPorCategoria: Map<string, string>;
  billeteraMap: Map<number, BilleteraDTO>;
  tieneBilleteras: boolean;
  modoPrivacidad: boolean;
  sinLimiteHistorial: boolean;
  scrollDesbloqueado: boolean;
  armadoTxId: number | null;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
  onEditarTx: (tx: TransaccionDTO) => void;
  onEliminarTx: (txId: number) => void;
}

export default function HistorialTable({
  items, simbolo, moneda, colorPorCategoria, billeteraMap, tieneBilleteras,
  modoPrivacidad, sinLimiteHistorial, scrollDesbloqueado, armadoTxId,
  onMarcarPagado, onEditarTx, onEliminarTx,
}: HistorialTableProps) {
  return (
    <div
      id="tablaScrollContainer"
      style={{ overflowY: sinLimiteHistorial ? "visible" : scrollDesbloqueado ? "auto" : "hidden" }}
      className={`hist-table-wrap ${sinLimiteHistorial ? "is-unlimited" : ""}`}
    >
      <table className="tx-table tx-table-modern">
        <thead>
          <tr>
            <th style={{ width: "185px" }}>Fecha / Hora</th>
            <th>Monto ({simbolo})</th>
            <th>Categoría</th>
            {tieneBilleteras && <th>Billetera</th>}
            <th>Descripción</th>
            <th className="num">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {items.length > 0 ? (
            items.map((tx) => {
              const esPendiente = tx.estado !== "pagado";
              const sub = tx.billetera_id ? billeteraMap.get(tx.billetera_id) : undefined;
              return (
                <tr key={tx.id} className={esPendiente ? "is-pending-row" : undefined}>
                  <td className="tabular-nums" style={{ fontSize: "0.82rem", whiteSpace: "nowrap" }}>
                    <span>{tx.fecha_fmt}</span>
                    <span style={{ color: "var(--text-muted)", marginLeft: "6px" }}>{tx.hora_fmt}</span>
                  </td>
                  <td
                    className={`tabular-nums ${tx.tipo === "ingreso" ? "amt-in" : "amt-out"} ${
                      modoPrivacidad ? "privacy-dots" : ""
                    }`}
                    style={{ fontWeight: 600 }}
                  >
                    {mostrarMontoMoneda(tx.monto_fmt, modoPrivacidad, moneda, tx.tipo === "ingreso" ? "+" : "-")}
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <span className="cat-color-dot" style={{ backgroundColor: colorPorCategoria.get(tx.categoria) ?? "#3b82f6" }} />
                      {esPendiente && <span className="pending-hourglass" title={`Estado: ${tx.estado}`}>⏳</span>}
                      <span style={{ fontWeight: 500 }}>{tx.categoria}</span>
                    </span>
                  </td>
                  {tieneBilleteras && (
                    <td>
                      {sub || tx.billetera_nombre ? (
                        <span className="hist-wallet-tag">{sub ? `${sub.icono} ${sub.nombre}` : tx.billetera_nombre}</span>
                      ) : (
                        <span style={{ color: "var(--text-muted)" }}>—</span>
                      )}
                    </td>
                  )}
                  <td style={{ color: "var(--text-secondary)" }}>{tx.descripcion || "—"}</td>
                  <td className="num">
                    <div className="row-actions">
                      {esPendiente && onMarcarPagado && (
                        <button type="button" onClick={() => void onMarcarPagado(tx)} className="btn-quick-paid" title="Marcar como pagado">
                          ✓ Pagado
                        </button>
                      )}
                      <button type="button" onClick={() => onEditarTx(tx)} className="btn btn-secondary btn-sm" style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Editar">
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
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={tieneBilleteras ? 6 : 5}>
                <div className="empty-state">No hay transacciones registradas en este periodo.</div>
              </td>
            </tr>
          )}
          {items.length > 0 && (
            <tr>
              <td colSpan={tieneBilleteras ? 6 : 5} style={{ textAlign: "center", fontSize: "0.76rem", color: "var(--text-muted)", padding: "14px 12px" }}>
                Mostrando únicamente los movimientos recientes del mes actual. Usa <strong>Ver Mes</strong> para consultar periodos anteriores.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}