"use client";

import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import BilleteraEdicionForm from "@/components/modales/BilleteraEdicionForm";
import type { BilleteraDTO } from "@/types";

interface BilleterasListaTabProps {
  perfilId: number;
  billeteras: BilleteraDTO[];
  nombrePerfil: string;
  armadoKey: string | null;
  procesando: boolean;
  onArmar: (key: string) => void;
  onProcesando: (v: boolean) => void;
  onReordenar: (ids: number[]) => Promise<void>;
  onActualizado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function BilleterasListaTab({
  perfilId, billeteras, nombrePerfil, armadoKey, procesando, 
  onArmar, onProcesando, onReordenar, onActualizado, onNotificar,
}: BilleterasListaTabProps) {
  const [nombre, setNombre] = useState("");
  const [atajo, setAtajo] = useState("");
  const [icono, setIcono] = useState("💳");
  const [editBil, setEditBil] = useState<BilleteraDTO | null>(null);
  const [creandoPrimera, setCreandoPrimera] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => { if (billeteras.length > 0) setCreandoPrimera(false); }, [billeteras.length]);
  const limpiarDrag = () => { setDragIdx(null); setHoverIdx(null); };

  const soltar = async (destIdx: number) => {
    if (dragIdx === null || dragIdx === destIdx) return limpiarDrag();
    const copia = [...billeteras];
    const [mov] = copia.splice(dragIdx, 1);
    copia.splice(destIdx, 0, mov);
    limpiarDrag();
    await onReordenar(copia.map((x) => x.id));
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    onProcesando(true);
    try {
      const res = await fetch(editBil ? `/api/billeteras/${editBil.id}` : "/api/billeteras", {
        method: editBil ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          perfil_id: perfilId,
          nombre: nombre.trim(),
          atajo: atajo.trim() || nombre.trim().slice(0, 1).toLowerCase(),
          icono: icono.trim() || "💳",
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "Error.");
      setEditBil(null); setNombre(""); setAtajo(""); setIcono("💳"); setCreandoPrimera(false);
      onNotificar("success", data.mensaje ?? "Billetera guardada.");
      await onActualizado();
    } finally { onProcesando(false); }
  };

  const eliminar = async (id: number) => {
    const key = `b-${id}`;
    if (armadoKey !== key) return onArmar(key);
    const res = await fetch(`/api/billeteras/${id}?perfil_id=${perfilId}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.ok) return onNotificar("error", data.error ?? "No se pudo eliminar.");
    onNotificar("success", "Billetera eliminada.");
    await onActualizado();
  };

  if (billeteras.length === 0 && !creandoPrimera) {
    return (
      <div className="modal-billetera-empty">
        <p>Este perfil aún no tiene billeteras creadas.</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreandoPrimera(true)}>+ Agregar billetera</button>
      </div>
    );
  }

  return (
    <>
      <div className="modal-perfiles-list">
        {billeteras.length === 0 ? (
          <div className="modal-subperfil-empty-hint">
            Al crear esta primera billetera, se generará automáticamente <strong>Principal</strong> con tus registros actuales de <strong>{nombrePerfil}</strong>.
          </div>
        ) : billeteras.map((b, idx) => (
          <div
            key={b.id} draggable
            onDragStart={() => { setDragIdx(idx); setHoverIdx(idx); }}
            onDragOver={(e) => { e.preventDefault(); if (hoverIdx !== idx) setHoverIdx(idx); }}
            onDrop={(e) => { e.preventDefault(); void soltar(idx); }}
            onDragEnd={limpiarDrag}
            className={`modal-drag-row ${dragIdx === idx ? "is-origin" : ""} ${hoverIdx === idx && dragIdx !== idx ? "is-target" : ""}`}
          >
            <span className="modal-row-num tabular-nums">{idx + 1}</span>
            <div className="modal-row-body">
              <div className="modal-row-top"><span>{b.icono}</span><strong>{b.nombre}</strong><code className="modal-sub-code">[{b.atajo}]</code></div>
            </div>
            <div className="modal-row-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditBil(b); setNombre(b.nombre); setAtajo(b.atajo); setIcono(b.icono); }}>✏️</button>
              <button type="button" className={`btn btn-danger btn-sm ${armadoKey === `b-${b.id}` ? "btn-danger-armed" : ""}`} onClick={() => void eliminar(b.id)}>
                {armadoKey === `b-${b.id}` ? "⚠️" : <AppIcon name="papelera" size={13} />}
              </button>
            </div>
          </div>
        ))}
      </div>

      {editBil ? (
        <BilleteraEdicionForm nombreOriginal={editBil.nombre} icono={icono} nombre={nombre} atajo={atajo} procesando={procesando} onCambiarIcono={setIcono} onCambiarNombre={setNombre} onCambiarAtajo={setAtajo} onCancelar={() => { setEditBil(null); setNombre(""); setAtajo(""); setIcono("💳"); }} onSubmit={guardar} />
      ) : (
        <form onSubmit={guardar} className="modal-add-footer">
          <div className="modal-sub-form-row">
            <input type="text" value={icono} onChange={(e) => setIcono(e.target.value)} className="input-control modal-sub-icon-input" placeholder="Icono" maxLength={6} />
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} className="input-control" placeholder="Nombre (ej. Yape, Efectivo)..." required maxLength={40} style={{ flex: 2, minWidth: "130px" }} />
            <input type="text" value={atajo} onChange={(e) => setAtajo(e.target.value)} className="input-control" placeholder="Atajo (letra/n°)" maxLength={10} style={{ flex: 1, minWidth: "90px" }} />
            <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">+ Agregar</button>
            {billeteras.length === 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreandoPrimera(false)}>Cancelar</button>}
          </div>
        </form>
      )}
    </>
  );
}