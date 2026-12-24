"use client";

import { useState } from "react";
import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import PerfilEdicionForm from "@/components/modales/PerfilEdicionForm";
import { obtenerMonedaInfo } from "@/lib/monedas";
import type { PerfilDTO } from "@/types";

interface PerfilesListaTabProps {
  perfiles: PerfilDTO[];
  perfilActual: PerfilDTO;
  opcionesMoneda: CustomSelectOption[];
  armadoKey: string | null;
  procesando: boolean;
  onArmar: (key: string) => void;
  onProcesando: (v: boolean) => void;
  onReordenar: (ids: number[]) => Promise<void>;
  onIrBilleteras: (perfil: PerfilDTO) => void;
  onActualizado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function PerfilesListaTab({
  perfiles, perfilActual, opcionesMoneda, armadoKey, procesando,
  onArmar, onProcesando, onReordenar, onIrBilleteras, onActualizado, onNotificar,
}: PerfilesListaTabProps) {
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevaDesc, setNuevaDesc] = useState("");
  const [nuevaMoneda, setNuevaMoneda] = useState("PEN");
  const [editPerfil, setEditPerfil] = useState<PerfilDTO | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editMoneda, setEditMoneda] = useState("PEN");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const limpiarDrag = () => { setDragIdx(null); setHoverIdx(null); };

  const soltar = async (destIdx: number) => {
    if (dragIdx === null || dragIdx === destIdx) return limpiarDrag();
    const copia = [...perfiles];
    const [mov] = copia.splice(dragIdx, 1);
    copia.splice(destIdx, 0, mov);
    limpiarDrag();
    await onReordenar(copia.map((x) => x.id));
  };

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    onProcesando(true);
    try {
      const res = await fetch("/api/perfiles", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nuevoNombre.trim(), descripcion: nuevaDesc.trim(), moneda: nuevaMoneda }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo crear.");
      setNuevoNombre(""); setNuevaDesc(""); setNuevaMoneda("PEN");
      onNotificar("success", data.mensaje ?? "Perfil creado.");
      await onActualizado();
    } finally { onProcesando(false); }
  };

  const guardarEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPerfil || !editNombre.trim()) return;
    onProcesando(true);
    try {
      const res = await fetch(`/api/perfiles/${editPerfil.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: editNombre.trim(), descripcion: editDesc.trim(), moneda: editMoneda }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "Error.");
      setEditPerfil(null);
      onNotificar("success", "Perfil actualizado.");
      await onActualizado();
    } finally { onProcesando(false); }
  };

  const eliminar = async (id: number) => {
    const key = `p-${id}`;
    if (armadoKey !== key) return onArmar(key);
    onProcesando(true);
    try {
      const res = await fetch(`/api/perfiles/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo eliminar.");
      onNotificar("success", "Perfil eliminado.");
      await onActualizado();
    } finally { onProcesando(false); }
  };

  return (
    <>
      <div className="modal-perfiles-list">
        {perfiles.map((p, idx) => {
          const mInfo = obtenerMonedaInfo(p.moneda);
          return (
            <div
              key={p.id} draggable
              onDragStart={() => { setDragIdx(idx); setHoverIdx(idx); }}
              onDragOver={(e) => { e.preventDefault(); if (hoverIdx !== idx) setHoverIdx(idx); }}
              onDrop={(e) => { e.preventDefault(); void soltar(idx); }}
              onDragEnd={limpiarDrag}
              className={`modal-drag-row ${dragIdx === idx ? "is-origin" : ""} ${hoverIdx === idx && dragIdx !== idx ? "is-target" : ""}`}
            >
              <span className="modal-row-num tabular-nums">{idx + 1}</span>
              <div className="modal-row-body">
                <div className="modal-row-top">
                  <strong>{p.nombre}</strong>
                  <span className="modal-badge-moneda tabular-nums">{mInfo.codigo} ({mInfo.simbolo})</span>
                  {p.id === perfilActual.id && (
                    <span style={{ fontSize: "0.68rem", background: "rgba(148, 163, 184, 0.16)", color: "var(--text-secondary)", padding: "2px 7px", borderRadius: "5px", fontWeight: 600 }}>En uso</span>
                  )}
                </div>
                {p.descripcion && <div className="modal-row-sub">{p.descripcion}</div>}
              </div>
              <div className="modal-row-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onIrBilleteras(p)} title={`Gestionar billeteras de ${p.nombre}`}><AppIcon name="billetera" size={13} /></button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditPerfil(p); setEditNombre(p.nombre); setEditDesc(p.descripcion); setEditMoneda(mInfo.codigo); }} title="Editar perfil">✏️</button>
                <button type="button" className={`btn btn-danger btn-sm ${armadoKey === `p-${p.id}` ? "btn-danger-armed" : ""}`} onClick={() => void eliminar(p.id)} title="Eliminar perfil">
                  {armadoKey === `p-${p.id}` ? "⚠️" : <AppIcon name="papelera" size={13} />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {editPerfil ? (
        <PerfilEdicionForm nombreOriginal={editPerfil.nombre} nombre={editNombre} descripcion={editDesc} moneda={editMoneda} procesando={procesando} onCambiarNombre={setEditNombre} onCambiarDescripcion={setEditDesc} onCambiarMoneda={setEditMoneda} onCancelar={() => setEditPerfil(null)} onSubmit={guardarEdit} />
      ) : (
        <form onSubmit={crear} className="modal-add-footer">
          <div className="modal-add-row">
            <input type="text" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} className="input-control" placeholder="Nombre del perfil..." required maxLength={80} style={{ flex: 1, minWidth: "150px" }} />
            <input type="text" value={nuevaDesc} onChange={(e) => setNuevaDesc(e.target.value)} className="input-control" placeholder="Descripción..." maxLength={160} style={{ flex: 1, minWidth: "150px" }} />
          </div>
          <div className="modal-add-row">
            <div style={{ flex: 1 }}><CustomSelect ariaLabel="Moneda" menuDirection="up" value={nuevaMoneda} options={opcionesMoneda} onChange={setNuevaMoneda} /></div>
            <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">+ Agregar</button>
          </div>
        </form>
      )}
    </>
  );
}