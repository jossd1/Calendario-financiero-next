"use client";

import { useEffect, useRef, useState } from "react";
import type { MetaDeudaDTO } from "@/types";

interface SubmodalMetaEditorProps {
  abierto: boolean;
  editando: MetaDeudaDTO | null;
  monedaSimbolo: string;
  onCerrar: () => void;
  onGuardado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function SubmodalMetaEditor({
  abierto, editando, monedaSimbolo, onCerrar, onGuardado, onNotificar,
}: SubmodalMetaEditorProps) {
  const [tipo, setTipo] = useState<"meta" | "deuda">("meta");
  const [nombre, setNombre] = useState("");
  const [total, setTotal] = useState("");
  const [fecha, setFecha] = useState("");
  const [modoRapido, setModoRapido] = useState(true);
  const [contadorRapido, setContadorRapido] = useState(0);
  const [guardando, setGuardando] = useState(false);

  const nombreRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setContadorRapido(0);
    if (editando) {
      setTipo(editando.tipo);
      setNombre(editando.nombre);
      setTotal(String(editando.monto_objetivo));
      setFecha(editando.fecha_limite ?? "");
    } else {
      setTipo("meta");
      setNombre("");
      setTotal("");
      setFecha("");
    }
    setTimeout(() => nombreRef.current?.focus(), 30);
  }, [abierto, editando]);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const guardar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!nombre.trim() || !total || Number(total) <= 0) {
      nombreRef.current?.focus();
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch(editando ? `/api/metas/${editando.id}` : "/api/metas", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo,
          nombre: nombre.trim(),
          monto_objetivo: total,
          monto_abonado: editando?.monto_abonado ?? 0,
          fecha_limite: fecha || null,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        onNotificar("error", data.error ?? "No se pudo guardar.");
        return;
      }
      await onGuardado();
      if (editando || !modoRapido) {
        onCerrar();
      } else {
        setContadorRapido((c) => c + 1);
        setNombre("");
        setTotal("");
        nombreRef.current?.focus();
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!editando) return;
    setGuardando(true);
    try {
      const res = await fetch(`/api/metas/${editando.id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.ok) {
        onNotificar("success", "Eliminada correctamente.");
        await onGuardado();
        onCerrar();
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <div className="modal-backdrop-blur" style={{ zIndex: 170 }} onClick={onCerrar} />
      <div
        className="modal-flotante"
        style={{ zIndex: 180, maxWidth: "430px", width: "92%" }}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-content-box" style={{ position: "relative", overflow: "hidden", gap: "14px" }}>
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
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span className="cat-color-dot" style={{ backgroundColor: "#a855f7" }} />
              <h3 className="panel-title" style={{ fontSize: "0.95rem" }}>
                {editando ? "Editar meta / deuda" : "Nueva meta / deuda"}
              </h3>
              {!editando && contadorRapido > 0 && (
                <span style={{ fontSize: "0.72rem", padding: "1px 7px", borderRadius: "999px", background: "rgba(168, 85, 247, 0.16)", color: "#d8b4fe", fontWeight: 700 }}>
                  +{contadorRapido}
                </span>
              )}
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onCerrar}>✕</button>
          </div>

          <form onSubmit={(e) => void guardar(e)} className="form-stack">
            <div className="mode-pill-group">
              <button type="button" className={`mode-pill-btn ${tipo === "meta" ? "active-ver-mes" : ""}`} onClick={() => setTipo("meta")}>
                Meta
              </button>
              <button type="button" className={`mode-pill-btn ${tipo === "deuda" ? "active-ver-dia" : ""}`} onClick={() => setTipo("deuda")}>
                Deuda
              </button>
            </div>

            <input
              ref={nombreRef}
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre de la meta o deuda..."
              maxLength={100}
              className="input-control"
              required
            />

            <div className="form-row-2col">
              <div className="form-field">
                <label>Total ({monedaSimbolo})</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max="999999.99"
                  value={total}
                  onChange={(e) => setTotal(e.target.value)}
                  placeholder="1000"
                  className="input-control tabular-nums"
                  required
                />
              </div>
              <div className="form-field">
                <label>Fecha límite</label>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="input-control tabular-nums"
                />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", paddingTop: "6px" }}>
              <button type="submit" disabled={guardando} className="btn btn-primary btn-sm">
                {guardando ? "..." : editando ? "Guardar cambios" : modoRapido ? "Enter ↵ Guardar y otra" : "Guardar"}
              </button>

              {editando ? (
                <button type="button" disabled={guardando} onClick={() => void eliminar()} className="btn btn-danger btn-sm">
                  Eliminar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setModoRapido((v) => !v); nombreRef.current?.focus(); }}
                  className={`btn-simple-toggle ${modoRapido ? "active" : ""}`}
                >
                  ⚡ Modo rápido
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </>
  );
}