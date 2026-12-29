"use client";

import ModalAjustes from "@/components/modales/ModalAjustes";
import ModalBuscadorMagico from "@/components/modales/ModalBuscadorMagico";
import ModalCategorias from "@/components/modales/ModalCategorias";
import ModalEditarTx from "@/components/modales/ModalEditarTx";
import ModalPapelera from "@/components/modales/ModalPapelera";
import ModalPerfiles from "@/components/modales/ModalPerfiles";
import ModalProgramados from "@/components/modales/ModalProgramados";
import ModalMetasDeudas from "@/components/modales/ModalMetasDeudas";
import type {
  AjustesAppConfig,
  DashboardEstadoDTO,
  TransaccionDTO,
} from "@/types";

interface DashboardModalesProps {
  estado: DashboardEstadoDTO;
  modalCategoriasAbierto: boolean;
  modalMetasAbierto: boolean;
  modalPerfilesAbierto: boolean;
  modalPapeleraAbierto: boolean;
  modalProgramadosAbierto: boolean;
  modalAjustesAbierto: boolean;
  modalBuscadorAbierto: boolean;
  txEditando: TransaccionDTO | null;
  editModeTextos: boolean;
  modoComboModal: "perfiles" | "billeteras";
  onCerrarCategorias: () => void;
  onCerrarPerfiles: (modoFinal: "perfiles" | "billeteras") => void;
  onCerrarPapelera: () => void;
  onCerrarProgramados: () => void;
  onCerrarMetas: () => void;
  onCerrarAjustes: () => void;
  onCerrarBuscador: () => void;
  onCerrarEditarTx: () => void;
  onEditarTx: (tx: TransaccionDTO) => void;
  onToggleEditModeTextos: () => void;
  onRestablecerTextos: () => Promise<void>;
  onActualizarConfig: (parcial: Partial<AjustesAppConfig>) => Promise<void>;
  onRefrescar: () => Promise<void>;
  onSaltoMagico: (fechaIso: string, vistaDestino: "mensual" | "dia") => void;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
  onToastSutil: (texto: string) => void;
}

export default function DashboardModales({
  estado,
  modalCategoriasAbierto,
  modalPerfilesAbierto,
  modalPapeleraAbierto,
  modalProgramadosAbierto,
  modalAjustesAbierto,
  modalBuscadorAbierto,
  txEditando,
  editModeTextos,
  modoComboModal,
  modalMetasAbierto,
  onCerrarMetas,
  onCerrarCategorias,
  onCerrarPerfiles,
  onCerrarPapelera,
  onCerrarProgramados,
  onCerrarAjustes,
  onCerrarBuscador,
  onCerrarEditarTx,
  onEditarTx,
  onToggleEditModeTextos,
  onRestablecerTextos,
  onActualizarConfig,
  onRefrescar,
  onSaltoMagico,
  onNotificar,
  onToastSutil,
}: DashboardModalesProps) {
  const anioVista = Number(estado.fecha_ref.slice(0, 4)) || new Date().getFullYear();
  const mesVista = Number(estado.fecha_ref.slice(5, 7)) || new Date().getMonth() + 1;
  const moneda = estado.perfil_actual.moneda;

  return (
    <>
      <ModalBuscadorMagico
        abierto={modalBuscadorAbierto}
        anioVista={anioVista}
        mesVista={mesVista}
        limitarAnios={estado.ajustes.limitarAniosCalendario}
        onCerrar={onCerrarBuscador}
        onNavegar={onSaltoMagico}
      />

      <ModalEditarTx
        tx={txEditando}
        moneda={moneda}
        billeteras={estado.billeteras}
        categoriasEgreso={estado.categorias_egreso}
        categoriasIngreso={estado.categorias_ingreso}
        programadosActivos={estado.ajustes.programadosActivos}
        onCerrar={onCerrarEditarTx}
        onGuardado={async () => {
          await onRefrescar();
        }}
        onNotificar={onNotificar}
      />

      <ModalCategorias
        abierto={modalCategoriasAbierto}
        categoriasEgreso={estado.categorias_egreso}
        categoriasIngreso={estado.categorias_ingreso}
        onCerrar={onCerrarCategorias}
        onActualizado={onRefrescar}
        onNotificar={onNotificar}
      />

      <ModalPerfiles
        abierto={modalPerfilesAbierto}
        modoInicial={modoComboModal}
        perfiles={estado.perfiles}
        perfilActual={estado.perfil_actual}
        billeteras={estado.billeteras}
        onCerrar={onCerrarPerfiles}
        onActualizado={onRefrescar}
        onNotificar={onNotificar}
      />

      <ModalPapelera
        abierto={modalPapeleraAbierto}
        items={estado.papelera}
        moneda={moneda}
        modoPrivacidad={estado.ajustes.modoPrivacidad}
        onCerrar={onCerrarPapelera}
        onActualizado={onRefrescar}
        onNotificar={onNotificar}
      />

      <ModalProgramados
        abierto={modalProgramadosAbierto}
        items={estado.pendientes_programados}
        moneda={moneda}
        categoriasEgreso={estado.categorias_egreso}
        categoriasIngreso={estado.categorias_ingreso}
        hoyIso={estado.hoy_iso}
        limitarAnios={estado.ajustes.limitarAniosCalendario}
        sumarEnKpi={estado.ajustes.sumarProgramadosEnKpi}
        modoPrivacidad={estado.ajustes.modoPrivacidad}
        onCerrar={onCerrarProgramados}
        onToggleSumarEnKpi={async (val) => {
          await onActualizarConfig({ sumarProgramadosEnKpi: val });
        }}
        onActualizado={onRefrescar}
        onEditarTx={onEditarTx}
        onNotificar={onNotificar}
      />

      <ModalAjustes
        abierto={modalAjustesAbierto}
        ajustes={estado.ajustes}
        categorias={estado.categorias}
        moneda={moneda}
        editModeTextos={editModeTextos}
        onCerrar={onCerrarAjustes}
        onToggleEditModeTextos={onToggleEditModeTextos}
        onRestablecerTextos={onRestablecerTextos}
        onActualizarConfig={onActualizarConfig}
        onActivarPin={async (pin) => {
          const res = await fetch("/api/auth/pin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "activar", pin }),
          });
          const data = await res.json();
          if (!data.ok) return false;
          onToastSutil(data.mensaje ?? "PIN activado.");
          await onRefrescar();
          return true;
        }}
        onDesactivarPin={async () => {
          const res = await fetch("/api/auth/pin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "desactivar" }),
          });
          const data = await res.json();
          if (data.ok) {
            onToastSutil(data.mensaje ?? "PIN desactivado.");
            await onRefrescar();
          }
        }}
        onImportado={onRefrescar}
        onNotificar={onNotificar}
      />
      
      <ModalMetasDeudas
        abierto={modalMetasAbierto}
        items={estado.metas_deudas ?? []}
        balanceNetoGeneral={estado.balance_neto_general ?? estado.balance_neto}
        moneda={moneda}
        modoPrivacidad={estado.ajustes.modoPrivacidad}
        onCerrar={onCerrarMetas}
        onActualizado={onRefrescar}
        onNotificar={onNotificar}
      />
    </>
  );
}