"use client";

import { useEffect, useState } from "react";
import SubmodalMetaEditor from "@/components/modales/SubmodalMetaEditor";
import { formatoMoneda, mostrarMontoMoneda, obtenerMonedaInfo } from "@/lib/monedas";
import type { MetaDeudaDTO } from "@/types";

interface ModalMetasDeudasProps {
  abierto: boolean;
  items: MetaDeudaDTO[];
  balanceNetoGeneral: number;
  moneda: string;
  modoPrivacidad: boolean;
  onCerrar: () => void;
  onActualizado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function ModalMetasDeudas({
  abierto, items, balanceNetoGeneral, moneda, modoPrivacidad,
  onCerrar, onActualizado, onNotificar,
}: ModalMetasDeudasProps) {
  const [subAbierto, setSubAbierto] = useState(false);
  const [editando, setEditando] = useState<MetaDeudaDTO | null>(null);
  const [abonoAbiertoId, setAbonoAbiertoId] = useState<number | null>(null);
  const [montoAbono, setMontoAbono] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const { simbolo } = obtenerMonedaInfo(moneda);
  const activas = items.filter((m) => !m.pagada);
  const maskClass = modoPrivacidad ? "privacy-dots" : "";

  useEffect(() => {
    if (!abierto || subAbierto) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, subAbierto, onCerrar]);

  if (!abierto) return null;

  const reordenar = async (destIdx: number) => {
    if (dragIdx === null || dragIdx === destIdx) {
      setDragIdx(null);
      return;
    }
    const copia = [...activas];
    const [mov] = copia.splice(dragIdx, 1);
    copia.splice(destIdx, 0, mov);
    setDragIdx(null);
    await fetch("/api/metas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ordenIds: copia.map((x) => x.id) }),
    });
    await onActualizado();
  };

  const enviarAbono = async (metaId: number) => {
    const val = Number(montoAbono.replace(",", "."));
    if (!Number.isFinite(val) || val <= 0) return;
    const res = await fetch(`/api/metas/${metaId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "abonar", monto: val }),
    });
    const data = await res.json();
    if (data.ok) {
      setAbonoAbiertoId(null);
      setMontoAbono("");
      onNotificar("success", data.mensaje ?? "Abono aplicado.");
      await onActualizado();
    } else {
      onNotificar("error", data.error ?? "No se pudo abonar.");
    }
  };

  const foco = activas[0] ?? null;
  const cola = activas.slice(1);

  const calcularProgreso = (m: MetaDeudaDTO, esFoco: boolean) => {
    const base = esFoco ? Math.max(0, balanceNetoGeneral + m.monto_abonado) : Math.max(0, m.monto_abonado);
    const prog = Math.min(m.monto_objetivo, base);
    const pct = m.monto_objetivo > 0 ? Math.min(100, Math.round((prog / m.monto_objetivo) * 100)) : 0;
    return { prog, pct };
  };

  return (
    <>
      <div className="modal-backdrop-blur" onClick={onCerrar} />
      <div
        className="modal-flotante"
        style={{ maxWidth: "560px", width: "92%" }}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-content-box" style={{ position: "relative", overflow: "hidden", paddingBottom: "62px", gap: "18px" }}>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 0,
              left: "50%",
              transform: "translateX(-50%)",
              width: "64%",
              height: "2px",
              background: "linear-gradient(90deg, transparent 0%, #a855f7 50%, transparent 100%)",
              pointerEvents: "none",
            }}
          />
          <div className="panel-header">
            <h3 className="panel-title">🎯 Metas / Deudas</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onCerrar}>✕</button>
          </div>

          {!foco ? (
            <div className="empty-state" style={{ padding: "28px 16px" }}>
              No hay metas ni deudas activas. Pulsa <strong>+</strong> para crear una.
            </div>
          ) : (() => {
            const { prog, pct } = calcularProgreso(foco, true);
            return (
              <div
                draggable
                onDragStart={() => setDragIdx(0)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void reordenar(0)}
                style={{
                  padding: "18px",
                  borderRadius: "13px",
                  background: "linear-gradient(135deg, rgba(168, 85, 247, 0.08), rgba(7, 13, 24, 0.95))",
                  border: "1px solid rgba(168, 85, 247, 0.36)",
                  borderLeft: "3px solid #a855f7",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  cursor: "grab",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-secondary)", fontWeight: 600 }}>
                    ● {foco.tipo === "deuda" ? "Deuda en foco" : "Meta en foco"}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>⋮⋮</span>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "10px" }}>
                  <strong style={{ fontSize: "1.05rem" }}>{foco.nombre}</strong>
                  <span className="tabular-nums" style={{ fontSize: "1.45rem", fontWeight: 700, color: "#a855f7" }}>{pct}%</span>
                </div>

                <div style={{ width: "100%", height: "5px", borderRadius: "999px", background: "rgba(148, 163, 184, 0.16)", overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: "#a855f7" }} />
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span className={`tabular-nums ${maskClass}`} style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    <strong>{mostrarMontoMoneda(formatoMoneda(prog, moneda), modoPrivacidad, moneda)}</strong> / {mostrarMontoMoneda(formatoMoneda(foco.monto_objetivo, moneda), modoPrivacidad, moneda)}
                  </span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAbonoAbiertoId((v) => (v === foco.id ? null : foco.id))}>+ Abonar</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditando(foco); setSubAbierto(true); }}>✏️</button>
                  </div>
                </div>

                {abonoAbiertoId === foco.id && (
                  <div style={{ display: "flex", gap: "8px", paddingTop: "8px", borderTop: "1px dashed var(--border-hairline)" }}>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={montoAbono}
                      onChange={(e) => setMontoAbono(e.target.value)}
                      placeholder={`Monto ${simbolo}`}
                      className="input-control tabular-nums"
                      style={{ flex: 1, padding: "5px 9px", fontSize: "0.82rem" }}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void enviarAbono(foco.id)}>OK</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAbonoAbiertoId(null)}>✕</button>
                  </div>
                )}
              </div>
            );
          })()}

          {cola.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "220px", overflowY: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase" }}>
                <span>En cola ({cola.length})</span>
                <span>Arrastra para reordenar</span>
              </div>
              {cola.map((m, i) => {
                const realIdx = i + 1;
                const { pct } = calcularProgreso(foco, true);
                return (
                  <div
                    key={m.id}
                    draggable
                    onDragStart={() => setDragIdx(realIdx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void reordenar(realIdx)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 14px",
                      borderRadius: "10px",
                      background: "rgba(6, 9, 17, 0.72)",
                      border: "1px dashed var(--border-hairline)",
                      cursor: "grab",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                      <span className="tabular-nums" style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                        {String(realIdx + 1).padStart(2, "0")}
                      </span>
                      <span className="cat-color-dot" style={{ backgroundColor: m.tipo === "deuda" ? "#38bdf8" : "#a855f7" }} />
                      <span style={{ fontSize: "0.86rem", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {m.nombre}
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                      <span className="tabular-nums" style={{ fontSize: "0.84rem", fontWeight: 600, color: "#a855f7" }}>{pct}%</span>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ padding: "2px 6px" }} onClick={() => { setEditando(m); setSubAbierto(true); }}>✏️</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => { setEditando(null); setSubAbierto(true); }}
            className="btn btn-primary"
            style={{ position: "absolute", right: "20px", bottom: "16px", width: "40px", height: "40px", padding: 0, fontSize: "1.2rem" }}
            title="Nueva meta o deuda"
          >
            +
          </button>
        </div>
      </div>

      <SubmodalMetaEditor
        abierto={subAbierto}
        editando={editando}
        monedaSimbolo={simbolo}
        onCerrar={() => setSubAbierto(false)}
        onGuardado={onActualizado}
        onNotificar={onNotificar}
      />
    </>
  );
}