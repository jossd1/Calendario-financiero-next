"use client";

import { useCallback, useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import BilleteraEdicionForm from "@/components/modales/BilleteraEdicionForm";
import PerfilEdicionForm from "@/components/modales/PerfilEdicionForm";
import { MONEDAS_DISPONIBLES, obtenerMonedaInfo } from "@/lib/monedas";
import type { BilleteraDTO, PerfilDTO } from "@/types";

interface ModalPerfilesProps {
  abierto: boolean;
  modoInicial: "perfiles" | "billeteras";
  perfiles: PerfilDTO[];
  perfilActual: PerfilDTO;
  billeteras: BilleteraDTO[];
  onCerrar: (modoFinal: "perfiles" | "billeteras") => void;
  onActualizado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function ModalPerfiles({
  abierto,
  modoInicial,
  perfiles,
  perfilActual,
  billeteras,
  onCerrar,
  onActualizado,
  onNotificar,
}: ModalPerfilesProps) {
  const [tab, setTab] = useState<"perfiles" | "billeteras">(modoInicial);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevaDesc, setNuevaDesc] = useState("");
  const [nuevaMoneda, setNuevaMoneda] = useState("PEN");
  const [editPerfil, setEditPerfil] = useState<PerfilDTO | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editMoneda, setEditMoneda] = useState("PEN");
  const [armadoKey, setArmadoKey] = useState<string | null>(null);

  const [bilNombre, setBilNombre] = useState("");
  const [bilAtajo, setBilAtajo] = useState("");
  const [bilIcono, setBilIcono] = useState("💳");
  const [editBil, setEditBil] = useState<BilleteraDTO | null>(null);
  const [creandoPrimeraBil, setCreandoPrimeraBil] = useState(false);
  const [procesando, setProcesando] = useState(false);

  const [dragTipo, setDragTipo] = useState<"perfil" | "billetera" | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const opcionesMoneda: CustomSelectOption[] = MONEDAS_DISPONIBLES.map((m) => ({
    value: m.codigo,
    label: `${m.codigo} · ${m.nombre}`,
    hint: m.simbolo,
  }));

  const cerrarYSincronizar = useCallback(() => {
    onCerrar(tab);
  }, [onCerrar, tab]);

  useEffect(() => {
    if (abierto) {
      setTab(modoInicial);
      setCreandoPrimeraBil(false);
    }
  }, [abierto, modoInicial]);

  useEffect(() => {
    if (billeteras.length > 0) setCreandoPrimeraBil(false);
  }, [billeteras.length]);

  useEffect(() => {
    if (!armadoKey) return;
    const t = setTimeout(() => setArmadoKey(null), 3000);
    return () => clearTimeout(t);
  }, [armadoKey]);

  useEffect(() => {
    if (!abierto) {
      setEditPerfil(null);
      setEditBil(null);
      setArmadoKey(null);
      setDragIdx(null);
      setHoverIdx(null);
      setDragTipo(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrarYSincronizar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, cerrarYSincronizar]);

  if (!abierto) return null;

  const limpiarDrag = () => {
    setDragTipo(null);
    setDragIdx(null);
    setHoverIdx(null);
  };

  const soltarReorden = async (tipo: "perfil" | "billetera", destIdx: number) => {
    if (dragTipo !== tipo || dragIdx === null || dragIdx === destIdx) return limpiarDrag();
    const lista = tipo === "perfil" ? perfiles : billeteras;
    const copia = [...lista];
    const [mov] = copia.splice(dragIdx, 1);
    copia.splice(destIdx, 0, mov);
    limpiarDrag();
    await fetch(tipo === "perfil" ? "/api/perfiles" : "/api/billeteras", {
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
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoNombre.trim(),
          descripcion: nuevaDesc.trim(),
          moneda: nuevaMoneda,
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo crear.");
      setNuevoNombre("");
      setNuevaDesc("");
      setNuevaMoneda("PEN");
      onNotificar("success", data.mensaje ?? "Perfil creado.");
      await onActualizado();
    } finally {
      setProcesando(false);
    }
  };

  const guardarEdicionPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPerfil || !editNombre.trim()) return;
    setProcesando(true);
    try {
      const res = await fetch(`/api/perfiles/${editPerfil.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: editNombre.trim(),
          descripcion: editDesc.trim(),
          moneda: editMoneda,
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "Error.");
      setEditPerfil(null);
      onNotificar("success", "Perfil actualizado.");
      await onActualizado();
    } finally {
      setProcesando(false);
    }
  };

  const eliminarPerfil = async (id: number) => {
    const key = `p-${id}`;
    if (armadoKey !== key) return setArmadoKey(key);
    setArmadoKey(null);
    setProcesando(true);
    try {
      const res = await fetch(`/api/perfiles/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo eliminar.");
      onNotificar("success", "Perfil eliminado.");
      await onActualizado();
    } finally {
      setProcesando(false);
    }
  };

  const guardarBil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bilNombre.trim()) return;
    setProcesando(true);
    try {
      const res = await fetch(editBil ? `/api/billeteras/${editBil.id}` : "/api/billeteras", {
        method: editBil ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: bilNombre.trim(),
          atajo: bilAtajo.trim() || bilNombre.trim().slice(0, 1).toLowerCase(),
          icono: bilIcono.trim() || "💳",
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "Error.");
      setEditBil(null);
      setBilNombre("");
      setBilAtajo("");
      setBilIcono("💳");
      setCreandoPrimeraBil(false);
      onNotificar("success", data.mensaje ?? "Billetera guardada.");
      await onActualizado();
    } finally {
      setProcesando(false);
    }
  };

  const eliminarBil = async (id: number) => {
    const key = `b-${id}`;
    if (armadoKey !== key) return setArmadoKey(key);
    setArmadoKey(null);
    const res = await fetch(`/api/billeteras/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.ok) return onNotificar("error", data.error ?? "No se pudo eliminar.");
    onNotificar("success", "Billetera eliminada.");
    await onActualizado();
  };

  const esVacioBil = tab === "billeteras" && billeteras.length === 0;

  return (
    <>
      <div className="modal-backdrop-blur" onClick={cerrarYSincronizar} />
      <div className="modal-flotante modal-perfiles-flotante" role="dialog" aria-modal="true">
        <div className="modal-content-box modal-perfiles-box">
          <div className="panel-header modal-perfiles-header">
            {tab === "perfiles" ? (
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <AppIcon name="perfilEngranaje" size={18} />
                <span className="modal-switch-label">Perfiles</span>
              </div>
            ) : (
              <button
                type="button"
                className="modal-switch-title"
                onClick={() => setTab("perfiles")}
                title="Volver a lista de perfiles"
              >
                <AppIcon name="billetera" size={18} />
                <span className="modal-switch-label">Billeteras · {perfilActual.nombre}</span>
                <span className="modal-switch-hint">← Volver a Perfiles</span>
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={cerrarYSincronizar}>
              ✕
            </button>
          </div>

          {tab === "perfiles" ? (
            <>
              <div className="modal-perfiles-list">
                {perfiles.map((p, idx) => {
                  const mInfo = obtenerMonedaInfo(p.moneda);
                  const esOrig = dragTipo === "perfil" && dragIdx === idx;
                  const esDest = dragTipo === "perfil" && hoverIdx === idx && dragIdx !== idx;
                  const esActivo = p.id === perfilActual.id;

                  return (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={() => { setDragTipo("perfil"); setDragIdx(idx); setHoverIdx(idx); }}
                      onDragOver={(e) => { e.preventDefault(); if (hoverIdx !== idx) setHoverIdx(idx); }}
                      onDrop={(e) => { e.preventDefault(); void soltarReorden("perfil", idx); }}
                      onDragEnd={limpiarDrag}
                      className={`modal-drag-row ${esActivo ? "is-current-active" : ""} ${esOrig ? "is-origin" : ""} ${esDest ? "is-target" : ""}`}
                    >
                      <span className="modal-row-num tabular-nums">{idx + 1}</span>
                      <div className="modal-row-body">
                        <div className="modal-row-top">
                          <strong>{p.nombre}</strong>
                          <span className="modal-badge-moneda tabular-nums">{mInfo.codigo} ({mInfo.simbolo})</span>
                          {esActivo && <span className="modal-badge-activo">En uso</span>}
                        </div>
                        {p.descripcion && <div className="modal-row-sub">{p.descripcion}</div>}
                      </div>
                      <div className="modal-row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setTab("billeteras")}
                          title={`Gestionar billeteras de ${p.nombre}`}
                        >
                          <AppIcon name="billetera" size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => { setEditPerfil(p); setEditNombre(p.nombre); setEditDesc(p.descripcion); setEditMoneda(mInfo.codigo); }}
                          title="Editar perfil"
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className={`btn btn-danger btn-sm ${armadoKey === `p-${p.id}` ? "btn-danger-armed" : ""}`}
                          onClick={() => void eliminarPerfil(p.id)}
                          title="Eliminar perfil"
                        >
                          {armadoKey === `p-${p.id}` ? "⚠️" : <AppIcon name="papelera" size={13} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {editPerfil ? (
                <PerfilEdicionForm
                  nombreOriginal={editPerfil.nombre}
                  nombre={editNombre}
                  descripcion={editDesc}
                  moneda={editMoneda}
                  procesando={procesando}
                  onCambiarNombre={setEditNombre}
                  onCambiarDescripcion={setEditDesc}
                  onCambiarMoneda={setEditMoneda}
                  onCancelar={() => setEditPerfil(null)}
                  onSubmit={guardarEdicionPerfil}
                />
              ) : (
                <form onSubmit={crearPerfil} className="modal-add-footer">
                  <div className="modal-add-row">
                    <input type="text" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} className="input-control" placeholder="Nombre del perfil..." required maxLength={80} style={{ flex: 1, minWidth: "150px" }} />
                    <input type="text" value={nuevaDesc} onChange={(e) => setNuevaDesc(e.target.value)} className="input-control" placeholder="Descripción..." maxLength={160} style={{ flex: 1, minWidth: "150px" }} />
                  </div>
                  <div className="modal-add-row">
                    <div style={{ flex: 1 }}>
                      <CustomSelect ariaLabel="Moneda" menuDirection="up" value={nuevaMoneda} options={opcionesMoneda} onChange={setNuevaMoneda} />
                    </div>
                    <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">+ Agregar</button>
                  </div>
                </form>
              )}
            </>
          ) : esVacioBil && !creandoPrimeraBil ? (
            <div className="modal-subperfil-empty">
              <p>Este perfil aún no tiene billeteras creadas.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreandoPrimeraBil(true)}>
                + Agregar billetera
              </button>
            </div>
          ) : (
            <>
              <div className="modal-perfiles-list">
                {billeteras.length === 0 ? (
                  <div className="modal-subperfil-empty-hint">
                    Al crear esta primera billetera, se generará automáticamente <strong>Principal</strong> con tus registros actuales de <strong>{perfilActual.nombre}</strong>.
                  </div>
                ) : billeteras.map((b, idx) => {
                  const esOrig = dragTipo === "billetera" && dragIdx === idx;
                  const esDest = dragTipo === "billetera" && hoverIdx === idx && dragIdx !== idx;
                  return (
                    <div
                      key={b.id}
                      draggable
                      onDragStart={() => { setDragTipo("billetera"); setDragIdx(idx); setHoverIdx(idx); }}
                      onDragOver={(e) => { e.preventDefault(); if (hoverIdx !== idx) setHoverIdx(idx); }}
                      onDrop={(e) => { e.preventDefault(); void soltarReorden("billetera", idx); }}
                      onDragEnd={limpiarDrag}
                      className={`modal-drag-row ${esOrig ? "is-origin" : ""} ${esDest ? "is-target" : ""}`}
                    >
                      <span className="modal-row-num tabular-nums">{idx + 1}</span>
                      <div className="modal-row-body">
                        <div className="modal-row-top">
                          <span>{b.icono}</span>
                          <strong>{b.nombre}</strong>
                          <code className="modal-sub-code">[{b.atajo}]</code>
                        </div>
                      </div>
                      <div className="modal-row-actions">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditBil(b); setBilNombre(b.nombre); setBilAtajo(b.atajo); setBilIcono(b.icono); }}>✏️</button>
                        <button type="button" className={`btn btn-danger btn-sm ${armadoKey === `b-${b.id}` ? "btn-danger-armed" : ""}`} onClick={() => void eliminarBil(b.id)}>
                          {armadoKey === `b-${b.id}` ? "⚠️" : <AppIcon name="papelera" size={13} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {editBil ? (
                <BilleteraEdicionForm
                  nombreOriginal={editBil.nombre}
                  icono={bilIcono}
                  nombre={bilNombre}
                  atajo={bilAtajo}
                  procesando={procesando}
                  onCambiarIcono={setBilIcono}
                  onCambiarNombre={setBilNombre}
                  onCambiarAtajo={setBilAtajo}
                  onCancelar={() => { setEditBil(null); setBilNombre(""); setBilAtajo(""); setBilIcono("💳"); }}
                  onSubmit={guardarBil}
                />
              ) : (
                <form onSubmit={guardarBil} className="modal-add-footer">
                  <div className="modal-sub-form-row">
                    <input type="text" value={bilIcono} onChange={(e) => setBilIcono(e.target.value)} className="input-control modal-sub-icon-input" placeholder="Icono" maxLength={6} />
                    <input type="text" value={bilNombre} onChange={(e) => setBilNombre(e.target.value)} className="input-control" placeholder="Nombre (ej. Yape, Efectivo)..." required maxLength={40} style={{ flex: 2, minWidth: "130px" }} />
                    <input type="text" value={bilAtajo} onChange={(e) => setBilAtajo(e.target.value)} className="input-control" placeholder="Atajo (letra/n°)" maxLength={10} style={{ flex: 1, minWidth: "90px" }} />
                    <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">+ Agregar</button>
                    {esVacioBil && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreandoPrimeraBil(false)}>Cancelar</button>}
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