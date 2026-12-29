"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

  const [entrada, setEntrada] = useState("");
  const [persistente, setPersistente] = useState(true);
  const [fechaLimite, setFechaLimite] = useState("");
  const [guardandoRapido, setGuardandoRapido] = useState(false);
  const inputRapidoRef = useRef<HTMLInputElement | null>(null);

  const { simbolo } = obtenerMonedaInfo(moneda);
  const activas = items.filter((m) => !m.pagada);
  const maskClass = modoPrivacidad ? "privacy-dots" : "";

  useEffect(() => {
    if (!abierto || subAbierto) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, subAbierto, onCerrar]);

  useEffect(() => {
    if (abierto && !subAbierto) {
      setTimeout(() => inputRapidoRef.current?.focus(), 30);
    }
  }, [abierto, subAbierto]);

  const parsedRapido = useMemo(() => {
    const t = entrada.trim();
    if (!t) return null;
    // Mientras escribe solo números (ej. "12", "1200", "1200 "), mantiene el hint neutro
    if (/^\d+(?:[.,]\d{0,2})?$/.test(t)) return null;

    const match = t.match(/^(\d+(?:[.,]\d{1,2})?)\s+(.+)$/);
    if (!match) return { valido: false as const };
    const monto = Number(match[1].replace(",", "."));
    const nombre = match[2].trim().slice(0, 100);
    if (!Number.isFinite(monto) || monto <= 0 || monto > 999999.99 || !nombre) {
      return { valido: false as const };
    }
    return { valido: true as const, monto, nombre };
  }, [entrada]);

  if (!abierto) return null;

  const crearRapido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedRapido || !parsedRapido.valido) {
      onNotificar("error", "Usa el formato: monto + espacio + nombre (ej. 1200 Laptop).");
      inputRapidoRef.current?.focus();
      return;
    }
    setGuardandoRapido(true);
    try {
      const res = await fetch("/api/metas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "deuda",
          nombre: parsedRapido.nombre,
          monto_objetivo: parsedRapido.monto.toFixed(2),
          monto_abonado: 0,
          fecha_limite: persistente ? null : fechaLimite || null,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        onNotificar("error", data.error ?? "No se pudo guardar.");
        return;
      }
      setEntrada("");
      onNotificar("success", `Añadida: ${parsedRapido.nombre}`);
      await onActualizado();
      inputRapidoRef.current?.focus();
    } catch {
      onNotificar("error", "Error de red al guardar.");
    } finally {
      setGuardandoRapido(false);
    }
  };

  const reordenar = async (destIdx: number) => {
    if (dragIdx === null || dragIdx === destIdx) { setDragIdx(null); return; }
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
      <div className="modal-flotante" style={{ maxWidth: "560px", width: "92%" }} role="dialog" aria-modal="true">
        <div
          className="modal-content-box"
          style={{
            position: "relative",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            padding: "24px 24px 20px",
            gap: "18px",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)",
              width: "64%", height: "2px",
              background: "linear-gradient(90deg, transparent 0%, #a855f7 50%, transparent 100%)",
              pointerEvents: "none",
            }}
          />

          <div className="panel-header" style={{ marginBottom: "2px" }}>
            <h3 className="panel-title">Metas / Deudas</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onCerrar}>✕</button>
          </div>

          {!foco ? (
            <div className="empty-state" style={{ padding: "24px 16px" }}>
              No hay elementos activos
            </div>
          ) : (() => {
            const { prog, pct } = calcularProgreso(foco, true);
            return (
              <div
                draggable onDragStart={() => setDragIdx(0)} onDragOver={(e) => e.preventDefault()} onDrop={() => void reordenar(0)}
                style={{
                  padding: "16px 18px", borderRadius: "13px",
                  background: "linear-gradient(135deg, rgba(168, 85, 247, 0.08), rgba(7, 13, 24, 0.96))",
                  border: "1px solid rgba(168, 85, 247, 0.36)", borderLeft: "3px solid #a855f7",
                  display: "flex", flexDirection: "column", gap: "11px", cursor: "grab",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-secondary)", fontWeight: 600 }}>● En foco</span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>⋮⋮</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "10px" }}>
                  <strong style={{ fontSize: "1.06rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{foco.nombre}</strong>
                  <span className="tabular-nums" style={{ fontSize: "1.5rem", fontWeight: 700, color: "#a855f7", lineHeight: 1 }}>{pct}%</span>
                </div>
                <div style={{ width: "100%", height: "5px", borderRadius: "999px", background: "rgba(148, 163, 184, 0.16)", overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: "#a855f7", transition: "width 0.25s ease" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span className={`tabular-nums ${maskClass}`} style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    <strong style={{ color: "var(--text-primary)" }}>{mostrarMontoMoneda(formatoMoneda(prog, moneda), modoPrivacidad, moneda)}</strong> / {mostrarMontoMoneda(formatoMoneda(foco.monto_objetivo, moneda), modoPrivacidad, moneda)}
                  </span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAbonoAbiertoId((v) => (v === foco.id ? null : foco.id))}>+ Abonar</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditando(foco); setSubAbierto(true); }}>✏️</button>
                  </div>
                </div>
                {abonoAbiertoId === foco.id && (
                  <div style={{ display: "flex", gap: "8px", paddingTop: "8px", borderTop: "1px dashed var(--border-hairline)" }}>
                    <input type="number" step="0.01" min="1" value={montoAbono} onChange={(e) => setMontoAbono(e.target.value)} placeholder={`Monto ${simbolo}`} className="input-control tabular-nums" style={{ flex: 1, padding: "5px 9px", fontSize: "0.82rem" }} />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void enviarAbono(foco.id)}>OK</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAbonoAbiertoId(null)}>✕</button>
                  </div>
                )}
              </div>
            );
          })()}

          {cola.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "200px", overflowY: "auto", paddingRight: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                <span>En cola ({cola.length})</span>
                <span>Arrastra para reordenar</span>
              </div>
              {cola.map((m, i) => {
                const realIdx = i + 1;
                const { pct } = calcularProgreso(m, false);
                return (
                  <div
                    key={m.id} draggable onDragStart={() => setDragIdx(realIdx)} onDragOver={(e) => e.preventDefault()} onDrop={() => void reordenar(realIdx)}
                    style={{
                      display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px",
                      borderRadius: "10px", background: "rgba(6, 9, 17, 0.72)", border: "1px dashed var(--border-hairline)", cursor: "grab", gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                      <span className="tabular-nums" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{String(realIdx + 1).padStart(2, "0")}</span>
                      <span className="cat-color-dot" style={{ backgroundColor: "#a855f7", opacity: pct > 0 ? 1 : 0.45 }} />
                      <span style={{ fontSize: "0.86rem", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.nombre}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                      <span className="tabular-nums" style={{ fontSize: "0.84rem", fontWeight: 600, color: pct > 0 ? "#a855f7" : "var(--text-muted)" }}>{pct}%</span>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ padding: "2px 6px" }} onClick={() => { setEditando(m); setSubAbierto(true); }}>✏️</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={(e) => void crearRapido(e)}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              paddingTop: "14px",
              borderTop: "1px solid var(--border-hairline)",
            }}
          >
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <input
                ref={inputRapidoRef}
                type="text"
                autoComplete="off"
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                placeholder={`1200 Laptop (${simbolo})...`}
                className="input-control tabular-nums"
                style={{ flex: 1, minWidth: "180px", padding: "8px 11px", fontSize: "0.85rem" }}
              />
              {!persistente && (
                <input
                  type="date"
                  value={fechaLimite}
                  onChange={(e) => setFechaLimite(e.target.value)}
                  className="input-control tabular-nums"
                  style={{ width: "140px", padding: "7px 8px", fontSize: "0.8rem" }}
                />
              )}
              <button
                type="button"
                role="switch"
                aria-checked={persistente}
                onClick={() => setPersistente((v) => !v)}
                className={`btn-simple-toggle ${persistente ? "active" : ""}`}
                style={{ padding: "6px 10px", fontSize: "0.75rem", flexShrink: 0 }}
                title="Persistente (sin fecha límite) o elegir fecha"
              >
                {persistente ? "∞ Persistente" : "📅 Fecha"}
              </button>
              <button type="submit" disabled={guardandoRapido} className="btn btn-primary btn-sm">
                {guardandoRapido ? "..." : "+"}
              </button>
            </div>
            <small
              style={{
                fontSize: "0.72rem",
                color: parsedRapido?.valido
                  ? "#c084fc"
                  : parsedRapido
                  ? "var(--range-end-color)"
                  : "var(--text-muted)",
              }}
            >
              {parsedRapido?.valido
                ? `⚡ Enter: añadir "${parsedRapido.nombre}" · ${formatoMoneda(parsedRapido.monto, moneda)} (${persistente ? "Persistente" : fechaLimite || "Sin fecha"})`
                : parsedRapido
                ? "Formato: monto + espacio + nombre"
                : "Ej: 1200 Laptop · Enter para añadir"}
            </small>
          </form>
        </div>
      </div>

      <SubmodalMetaEditor abierto={subAbierto} editando={editando} monedaSimbolo={simbolo} onCerrar={() => setSubAbierto(false)} onGuardado={onActualizado} onNotificar={onNotificar} />
    </>
  );
}