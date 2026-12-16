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
  const [armadoKey, setArmadoKey] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const opcionesMoneda: CustomSelectOption[] = MONEDAS_DISPONIBLES.map((m) => ({
    value: m.codigo, label: `${m.codigo} · ${m.nombre}`, hint: m.simbolo,
  }));

  const cerrarYSincronizar = useCallback(() => onCerrar(tab), [onCerrar, tab]);

  useEffect(() => { if (abierto) setTab(modoInicial); }, [abierto, modoInicial]);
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

  const reordenar = async (url: string, ordenIds: number[]) => {
    await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ordenIds }) });
    await onActualizado();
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
                <span className="modal-switch-label">Billeteras · {perfilActual.nombre}</span>
                <span className="modal-switch-hint">← Volver a Perfiles</span>
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={cerrarYSincronizar}>✕</button>
          </div>

          {tab === "perfiles" ? (
            <PerfilesListaTab
              perfiles={perfiles} perfilActual={perfilActual} opcionesMoneda={opcionesMoneda}
              armadoKey={armadoKey} procesando={procesando} onArmar={setArmadoKey} onProcesando={setProcesando}
              onReordenar={(ids) => reordenar("/api/perfiles", ids)} onIrBilleteras={() => setTab("billeteras")}
              onActualizado={onActualizado} onNotificar={onNotificar}
            />
          ) : (
            <BilleterasListaTab
              billeteras={billeteras} nombrePerfil={perfilActual.nombre}
              armadoKey={armadoKey} procesando={procesando} onArmar={setArmadoKey} onProcesando={setProcesando}
              onReordenar={(ids) => reordenar("/api/billeteras", ids)}
              onActualizado={onActualizado} onNotificar={onNotificar}
            />
          )}
        </div>
      </div>
    </>
  );
}