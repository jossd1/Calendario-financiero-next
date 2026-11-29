"use client";

import { useCallback, useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import PerfilEdicionForm from "@/components/modales/PerfilEdicionForm";
import SubperfilEdicionForm from "@/components/modales/SubperfilEdicionForm";
import { MONEDAS_DISPONIBLES, obtenerMonedaInfo } from "@/lib/monedas";
import type { PerfilDTO, SubperfilDTO } from "@/types";

interface ModalPerfilesProps {
  abierto: boolean;
  modoInicial: "perfiles" | "subperfiles";
  perfiles: PerfilDTO[];
  perfilActual: PerfilDTO;
  subperfiles: SubperfilDTO[];
  onCerrar: (modoFinal: "perfiles" | "subperfiles") => void;
  onActualizado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function ModalPerfiles({
  abierto, modoInicial, perfiles, perfilActual, subperfiles, onCerrar, onActualizado, onNotificar,
}: ModalPerfilesProps) {
  const [tab, setTab] = useState<"perfiles" | "subperfiles">(modoInicial);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevaDesc, setNuevaDesc] = useState("");
  const [nuevaMoneda, setNuevaMoneda] = useState("PEN");
  const [editPerfil, setEditPerfil] = useState<PerfilDTO | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editMoneda, setEditMoneda] = useState("PEN");
  const [armadoKey, setArmadoKey] = useState<string | null>(null);

  const [subNombre, setSubNombre] = useState("");
  const [subAtajo, setSubAtajo] = useState("");
  const [subIcono, setSubIcono] = useState("💳");
  const [editSub, setEditSub] = useState<SubperfilDTO | null>(null);
  const [creandoPrimerSub, setCreandoPrimerSub] = useState(false);
  const [procesando, setProcesando] = useState(false);

  const [dragTipo, setDragTipo] = useState<"perfil" | "subperfil" | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const opcionesMoneda: CustomSelectOption[] = MONEDAS_DISPONIBLES.map((m) => ({
    value: m.codigo, label: `${m.codigo} · ${m.nombre}`, hint: m.simbolo,
  }));

  const cerrarYSincronizar = useCallback(() => {
    onCerrar(tab);
  }, [onCerrar, tab]);

  useEffect(() => {
    if (abierto) {
      setTab(modoInicial);
      setCreandoPrimerSub(false);
    }
  }, [abierto, modoInicial]);

  useEffect(() => {
    if (subperfiles.length > 0) setCreandoPrimerSub(false);
  }, [subperfiles.length]);

  useEffect(() => {
    if (!armadoKey) return;
    const t = setTimeout(() => setArmadoKey(null), 3000);
    return () => clearTimeout(t);
  }, [armadoKey]);

  useEffect(() => {
    if (!abierto) {
      setEditPerfil(null); setEditSub(null); setArmadoKey(null);
      setDragIdx(null); setHoverIdx(null); setDragTipo(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") cerrarYSincronizar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, cerrarYSincronizar]);

  if (!abierto) return null;

  const limpiarDrag = () => { setDragTipo(null); setDragIdx(null); setHoverIdx(null); };

  const soltarReorden = async (tipo: "perfil" | "subperfil", destIdx: number) => {
    if (dragTipo !== tipo || dragIdx === null || dragIdx === destIdx) return limpiarDrag();
    const lista = tipo === "perfil" ? perfiles : subperfiles;
    const copia = [...lista];
    const [mov] = copia.splice(dragIdx, 1);
    copia.splice(destIdx, 0, mov);
    limpiarDrag();
    await fetch(tipo === "perfil" ? "/api/perfiles" : "/api/subperfiles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ordenIds: copia.map((x) => x.id) }),
    });
    await onActualizado();
  };

  const crearPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    setProcesando(true);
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
    } finally { setProcesando(false); }
  };

  const guardarEdicionPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPerfil || !editNombre.trim()) return;
    setProcesando(true);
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
    } finally { setProcesando(false); }
  };

  const eliminarPerfil = async (id: number) => {
    const key = `p-${id}`;
    if (armadoKey !== key) return setArmadoKey(key);
    setArmadoKey(null); setProcesando(true);
    try {
      const res = await fetch(`/api/perfiles/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo eliminar.");
      onNotificar("success", "Perfil eliminado.");
      await onActualizado();
    } finally { setProcesando(false); }
  };

  const guardarSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subNombre.trim()) return;
    setProcesando(true);
    try {
      const res = await fetch(editSub ? `/api/subperfiles/${editSub.id}` : "/api/subperfiles", {
        method: editSub ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: subNombre.trim(),
          atajo: subAtajo.trim() || subNombre.trim().slice(0, 1).toLowerCase(),
          icono: subIcono.trim() || "💳",
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "Error.");
      setEditSub(null); setSubNombre(""); setSubAtajo(""); setSubIcono("💳"); setCreandoPrimerSub(false);
      onNotificar("success", data.mensaje ?? "Subperfil guardado.");
      await onActualizado();
    } finally { setProcesando(false); }
  };

  const eliminarSub = async (id: number) => {
    const key = `s-${id}`;
    if (armadoKey !== key) return setArmadoKey(key);
    setArmadoKey(null);
    const res = await fetch(`/api/subperfiles/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.ok) return onNotificar("error", data.error ?? "No se pudo eliminar.");
    onNotificar("success", "Subperfil eliminado.");
    await onActualizado();
  };

  const esVacioSub = tab === "subperfiles" && subperfiles.length === 0;

  return (
    <>
      <div className="modal-backdrop-blur" onClick={cerrarYSincronizar} />
      <div className="modal-flotante modal-perfiles-flotante" role="dialog" aria-modal="true">
        <div className="modal-content-box modal-perfiles-box">
          <div className="panel-header modal-perfiles-header">
            <button
              type="button"
              className="modal-switch-title"
              onClick={() => {
                setEditPerfil(null); setEditSub(null); setSubNombre(""); setSubAtajo(""); setSubIcono("💳");
                setTab((t) => (t === "perfiles" ? "subperfiles" : "perfiles"));
              }}
              title="Clic para cambiar entre gestión de Perfiles y Subperfiles"
            >
              <AppIcon name={tab === "perfiles" ? "perfilEngranaje" : "subperfil"} size={18} />
              <span className="modal-switch-label">
                {tab === "perfiles" ? "Perfiles" : `Subperfiles · ${perfilActual.nombre}`}
              </span>
              <span className="modal-switch-hint">
                ⇄ {tab === "perfiles" ? "Subperfiles" : "Perfiles"}
              </span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={cerrarYSincronizar}>✕</button>
          </div>

          {tab === "perfiles" ? (
            <>
              <div className="modal-perfiles-list">
                {perfiles.map((p, idx) => {
                  const mInfo = obtenerMonedaInfo(p.moneda);
                  const esOrig = dragTipo === "perfil" && dragIdx === idx;
                  const esDest = dragTipo === "perfil" && hoverIdx === idx && dragIdx !== idx;
                  return (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={() => { setDragTipo("perfil"); setDragIdx(idx); setHoverIdx(idx); }}
                      onDragOver={(e) => { e.preventDefault(); if (hoverIdx !== idx) setHoverIdx(idx); }}
                      onDrop={(e) => { e.preventDefault(); void soltarReorden("perfil", idx); }}
                      onDragEnd={limpiarDrag}
                      className={`modal-drag-row ${esOrig ? "is-origin" : ""} ${esDest ? "is-target" : ""}`}
                    >
                      <span className="modal-row-num tabular-nums">{idx + 1}</span>
                      <div className="modal-row-body">
                        <div className="modal-row-top">
                          <strong>{p.nombre}</strong>
                          <span className="modal-badge-moneda tabular-nums">{mInfo.codigo} ({mInfo.simbolo})</span>
                          {p.id === perfilActual.id && <span className="modal-badge-activo">Activo</span>}
                        </div>
                        {p.descripcion && <div className="modal-row-sub">{p.descripcion}</div>}
                      </div>
                      <div className="modal-row-actions">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditPerfil(p); setEditNombre(p.nombre); setEditDesc(p.descripcion); setEditMoneda(mInfo.codigo); }}>✏️</button>
                        <button type="button" className={`btn btn-danger btn-sm ${armadoKey === `p-${p.id}` ? "btn-danger-armed" : ""}`} onClick={() => void eliminarPerfil(p.id)}>
                          {armadoKey === `p-${p.id}` ? "⚠️" : <AppIcon name="papelera" size={13} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {editPerfil ? (
                <PerfilEdicionForm nombreOriginal={editPerfil.nombre} nombre={editNombre} descripcion={editDesc} moneda={editMoneda} procesando={procesando} onCambiarNombre={setEditNombre} onCambiarDescripcion={setEditDesc} onCambiarMoneda={setEditMoneda} onCancelar={() => setEditPerfil(null)} onSubmit={guardarEdicionPerfil} />
              ) : (
                <form onSubmit={crearPerfil} className="modal-add-footer">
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
          ) : esVacioSub && !creandoPrimerSub ? (
            <div className="modal-subperfil-empty">
              <p>Este perfil aún no tiene subperfiles creados.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreandoPrimerSub(true)}>
                + Agregar subperfil
              </button>
            </div>
          ) : (
            <>
              <div className="modal-perfiles-list">
                {subperfiles.length === 0 ? (
                  <div className="modal-subperfil-empty-hint">
                    Al crear este primer subperfil, se generará automáticamente <strong>Principal</strong> con tus registros actuales de <strong>{perfilActual.nombre}</strong>.
                  </div>
                ) : subperfiles.map((s, idx) => {
                  const esOrig = dragTipo === "subperfil" && dragIdx === idx;
                  const esDest = dragTipo === "subperfil" && hoverIdx === idx && dragIdx !== idx;
                  return (
                    <div
                      key={s.id}
                      draggable
                      onDragStart={() => { setDragTipo("subperfil"); setDragIdx(idx); setHoverIdx(idx); }}
                      onDragOver={(e) => { e.preventDefault(); if (hoverIdx !== idx) setHoverIdx(idx); }}
                      onDrop={(e) => { e.preventDefault(); void soltarReorden("subperfil", idx); }}
                      onDragEnd={limpiarDrag}
                      className={`modal-drag-row ${esOrig ? "is-origin" : ""} ${esDest ? "is-target" : ""}`}
                    >
                      <span className="modal-row-num tabular-nums">{idx + 1}</span>
                      <div className="modal-row-body">
                        <div className="modal-row-top">
                          <span>{s.icono}</span>
                          <strong>{s.nombre}</strong>
                          <code className="modal-sub-code">[{s.atajo}]</code>
                        </div>
                      </div>
                      <div className="modal-row-actions">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditSub(s); setSubNombre(s.nombre); setSubAtajo(s.atajo); setSubIcono(s.icono); }}>✏️</button>
                        <button type="button" className={`btn btn-danger btn-sm ${armadoKey === `s-${s.id}` ? "btn-danger-armed" : ""}`} onClick={() => void eliminarSub(s.id)}>
                          {armadoKey === `s-${s.id}` ? "⚠️" : <AppIcon name="papelera" size={13} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {editSub ? (
                <SubperfilEdicionForm nombreOriginal={editSub.nombre} icono={subIcono} nombre={subNombre} atajo={subAtajo} procesando={procesando} onCambiarIcono={setSubIcono} onCambiarNombre={setSubNombre} onCambiarAtajo={setSubAtajo} onCancelar={() => { setEditSub(null); setSubNombre(""); setSubAtajo(""); setSubIcono("💳"); }} onSubmit={guardarSub} />
              ) : (
                <form onSubmit={guardarSub} className="modal-add-footer">
                  <div className="modal-sub-form-row">
                    <input type="text" value={subIcono} onChange={(e) => setSubIcono(e.target.value)} className="input-control modal-sub-icon-input" placeholder="Icono" maxLength={6} />
                    <input type="text" value={subNombre} onChange={(e) => setSubNombre(e.target.value)} className="input-control" placeholder="Nombre (ej. Yape, Efectivo)..." required maxLength={40} style={{ flex: 2, minWidth: "130px" }} />
                    <input type="text" value={subAtajo} onChange={(e) => setSubAtajo(e.target.value)} className="input-control" placeholder="Atajo (letra/n°)" maxLength={10} style={{ flex: 1, minWidth: "90px" }} />
                    <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">+ Agregar</button>
                    {esVacioSub && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreandoPrimerSub(false)}>Cancelar</button>}
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}