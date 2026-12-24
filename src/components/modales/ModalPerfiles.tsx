"use client";

import { useCallback, useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { type CustomSelectOption } from "@/components/CustomSelect";
import BilleterasListaTab from "@/components/modales/BilleterasListaTab";
import PerfilesListaTab from "@/components/modales/PerfilesListaTab";
import { MONEDAS_DISPONIBLES } from "@/lib/monedas";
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
  abierto, modoInicial, perfiles, perfilActual, billeteras, onCerrar, onActualizado, onNotificar,
}: ModalPerfilesProps) {
  const [tab, setTab] = useState<"perfiles" | "billeteras">(modoInicial);
  const [perfilObjetivo, setPerfilObjetivo] = useState<PerfilDTO>(perfilActual);
  const [billeterasObjetivo, setBilleterasObjetivo] = useState<BilleteraDTO[]>(billeteras);
  const [armadoKey, setArmadoKey] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const opcionesMoneda: CustomSelectOption[] = MONEDAS_DISPONIBLES.map((m) => ({
    value: m.codigo, label: `${m.codigo} · ${m.nombre}`, hint: m.simbolo,
  }));

  const cargarBilleterasPerfil = useCallback(async (perfilId: number) => {
    try {
      const res = await fetch(`/api/billeteras?perfil_id=${perfilId}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok && Array.isArray(data.billeteras)) {
        setBilleterasObjetivo(data.billeteras as BilleteraDTO[]);
      }
    } catch {
      onNotificar("error", "No se pudieron cargar las billeteras del perfil.");
    }
  }, [onNotificar]);

  const cerrarYSincronizar = useCallback(() => onCerrar(tab), [onCerrar, tab]);

  useEffect(() => {
    if (abierto) {
      setTab(modoInicial);
      setPerfilObjetivo(perfilActual);
      setBilleterasObjetivo(billeteras);
    }
  }, [abierto, modoInicial, perfilActual, billeteras]);

  useEffect(() => {
    if (perfilObjetivo.id === perfilActual.id) {
      setBilleterasObjetivo(billeteras);
    }
  }, [billeteras, perfilActual.id, perfilObjetivo.id]);

  useEffect(() => {
    if (!armadoKey) return;
    const t = setTimeout(() => setArmadoKey(null), 3000);
    return () => clearTimeout(t);
  }, [armadoKey]);

  useEffect(() => {
    if (!abierto) return setArmadoKey(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") cerrarYSincronizar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, cerrarYSincronizar]);

  if (!abierto) return null;

  const reordenar = async (url: string, ordenIds: number[], perfilId?: number) => {
    await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(perfilId ? { ordenIds, perfil_id: perfilId } : { ordenIds }),
    });
    if (perfilId && perfilId !== perfilActual.id) {
      await cargarBilleterasPerfil(perfilId);
    }
    await onActualizado();
  };

  const abrirBilleterasDePerfil = async (perfil: PerfilDTO) => {
    setPerfilObjetivo(perfil);
    setTab("billeteras");
    if (perfil.id === perfilActual.id) {
      setBilleterasObjetivo(billeteras);
    } else {
      await cargarBilleterasPerfil(perfil.id);
    }
  };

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
              <button type="button" className="modal-switch-title" onClick={() => setTab("perfiles")} title="Volver a lista de perfiles">
                <AppIcon name="billetera" size={18} />
                <span className="modal-switch-label">Billeteras · {perfilObjetivo.nombre}</span>
                <span className="modal-switch-hint">← Volver a Perfiles</span>
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={cerrarYSincronizar}>✕</button>
          </div>

          {tab === "perfiles" ? (
            <PerfilesListaTab
              perfiles={perfiles} perfilActual={perfilActual} opcionesMoneda={opcionesMoneda}
              armadoKey={armadoKey} procesando={procesando} onArmar={setArmadoKey} onProcesando={setProcesando}
              onReordenar={(ids) => reordenar("/api/perfiles", ids)}
              onIrBilleteras={(perfil) => { void abrirBilleterasDePerfil(perfil); }}
              onActualizado={onActualizado} onNotificar={onNotificar}
            />
          ) : (
            <BilleterasListaTab
              perfilId={perfilObjetivo.id}
              billeteras={billeterasObjetivo}
              nombrePerfil={perfilObjetivo.nombre}
              armadoKey={armadoKey} procesando={procesando} onArmar={setArmadoKey} onProcesando={setProcesando}
              onReordenar={(ids) => reordenar("/api/billeteras", ids, perfilObjetivo.id)}
              onActualizado={async () => {
                if (perfilObjetivo.id !== perfilActual.id) {
                  await cargarBilleterasPerfil(perfilObjetivo.id);
                }
                await onActualizado();
              }}
              onNotificar={onNotificar}
            />
          )}
        </div>
      </div>
    </>
  );
}