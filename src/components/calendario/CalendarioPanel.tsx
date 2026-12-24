"use client";

import { useMemo } from "react";
import CalendarioHeader from "@/components/calendario/CalendarioHeader";
import VistaAnual from "@/components/calendario/VistaAnual";
import VistaDia from "@/components/calendario/VistaDia";
import VistaMensual from "@/components/calendario/VistaMensual";
import VistaSemanal from "@/components/calendario/VistaSemanal";
import type {
  CategoriaDTO,
  CeldaCalendario,
  DiaSemanaDetalle,
  MesAnual,
  ModoCalendarioClick,
  TextosUI,
  TransaccionDTO,
  VistaCalendario,
} from "@/types";

interface CalendarioPanelProps {
  vista: VistaCalendario;
  fechaRef: string;
  tituloPeriodo: string;
  moneda: string;
  diaSeleccionado: string;
  modoClick: ModoCalendarioClick;
  rangoDesde: string | null;
  rangoHasta: string | null;
  semanasCalendario: CeldaCalendario[][] | null;
  diasSemanaVista: DiaSemanaDetalle[] | null;
  mesesAnual: MesAnual[] | null;
  modoEnfoque?: boolean;
  notchLeft?: number | null;
  panelRef?: React.RefObject<HTMLDivElement | null>;
  transaccionesDia: TransaccionDTO[];
  categorias: CategoriaDTO[];
  alertaTopeDiario: number;
  modoPrivacidad: boolean;
  textos: TextosUI;
  editModeTextos: boolean;
  fechaAnterior: string;
  fechaSiguiente: string;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
  onNavegarPeriodo: (fecha: string) => void;
  onGuardarTexto: (clave: string, valor: string) => void;
  onCambiarModoClick: (modo: ModoCalendarioClick) => void;
  onAbrirBuscadorMagico: () => void;
  onClicDia: (fechaIso: string) => void;
  onClicMesAnual: (anio: number, mes: number) => void;
  onVolverAlMes: () => void;
  onEditarTx: (tx: TransaccionDTO) => void;
  onEliminarTx: (txId: number) => Promise<void>;
  onIrHoy: () => void;
}

export default function CalendarioPanel({
  vista,
  fechaRef,
  tituloPeriodo,
  moneda,
  diaSeleccionado,
  modoClick,
  rangoDesde,
  rangoHasta,
  semanasCalendario,
  diasSemanaVista,
  mesesAnual,
  transaccionesDia,
  categorias,
  alertaTopeDiario,
  modoPrivacidad,
  textos,
  editModeTextos,
  modoEnfoque,
  notchLeft,
  panelRef,
  fechaAnterior,
  fechaSiguiente,
  onMarcarPagado,
  onIrHoy,
  onNavegarPeriodo,
  onGuardarTexto,
  onCambiarModoClick,
  onAbrirBuscadorMagico,
  onClicDia,
  onClicMesAnual,
  onVolverAlMes,
  onEditarTx,
  onEliminarTx,
}: CalendarioPanelProps) {
  const colorPorCategoria = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of categorias) {
      mapa.set(c.nombre, c.color || "#3b82f6");
    }
    return mapa;
  }, [categorias]);

  const anioActual = Number(fechaRef.slice(0, 4));
  let rangoMin: string | null = null;
  let rangoMax: string | null = null;
  if (rangoDesde && rangoHasta) {
    rangoMin = rangoDesde <= rangoHasta ? rangoDesde : rangoHasta;
    rangoMax = rangoDesde <= rangoHasta ? rangoHasta : rangoDesde;
  }

  return (
    <div ref={panelRef} className={`panel ${modoEnfoque ? "panel-calendar-zen" : ""}`.trim()}>
      {modoEnfoque && (
        <div
          className="calendar-zen-notch"
          style={{ left: `${notchLeft ?? 240}px` }}
          aria-hidden="true"
        />
      )}

      <CalendarioHeader
        vista={vista}
        tituloPeriodo={tituloPeriodo}
        fechaAnterior={fechaAnterior}
        fechaSiguiente={fechaSiguiente}
        modoClick={modoClick}
        textos={textos}
        editModeTextos={editModeTextos}
        onNavegarPeriodo={onNavegarPeriodo}
        onIrHoy={onIrHoy}
        onGuardarTexto={onGuardarTexto}
        onAbrirBuscadorMagico={onAbrirBuscadorMagico}
        onVolverAlMes={onVolverAlMes}
        onCambiarModoClick={onCambiarModoClick}
      />

      {(vista === "mensual" || vista === "semana" || vista === "anual") &&
        modoClick === "analizar_dia" && (
          <div
            style={{
              marginBottom: "12px", padding: "8px 12px", borderRadius: "6px",
              background: "rgba(59, 130, 246, 0.08)", border: "1px solid rgba(59, 130, 246, 0.25)",
              fontSize: "0.78rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px",
            }}
          >
            <span>
              {!rangoDesde
                ? "1er toque: selecciona Desde (Cian). Puedes alternar entre Mensual y Anual."
                : !rangoHasta
                ? `Desde: ${rangoDesde} — Toca Hasta (Ámbar) en Mensual o Anual.`
                : `Rango: ${rangoMin} al ${rangoMax}. Toca otro punto para un nuevo rango.`}
            </span>
            <div style={{ display: "flex", gap: "12px", fontWeight: 600 }}>
              <span style={{ color: "var(--neutral-color)" }}>● Desde</span>
              <span style={{ color: "var(--range-end-color)" }}>● Hasta</span>
            </div>
          </div>
        )}

      {vista === "mensual" && semanasCalendario && (
        <VistaMensual
          semanasCalendario={semanasCalendario} moneda={moneda} diaSeleccionado={diaSeleccionado}
          modoClick={modoClick} rangoMin={rangoMin} rangoMax={rangoMax} rangoDesde={rangoDesde} rangoHasta={rangoHasta}
          alertaTopeDiario={alertaTopeDiario} colorPorCategoria={colorPorCategoria} modoPrivacidad={modoPrivacidad} onClicDia={onClicDia}
        />
      )}

      {vista === "semana" && diasSemanaVista && (
        <VistaSemanal
          diasSemanaVista={diasSemanaVista} moneda={moneda} diaSeleccionado={diaSeleccionado}
          modoClick={modoClick} rangoMin={rangoMin} rangoMax={rangoMax} rangoDesde={rangoDesde} rangoHasta={rangoHasta}
          colorPorCategoria={colorPorCategoria} modoPrivacidad={modoPrivacidad} onClicDia={onClicDia} onEditarTx={onEditarTx}
        />
      )}

      {vista === "dia" && (
        <VistaDia
          onMarcarPagado={onMarcarPagado}
          transaccionesDia={transaccionesDia} moneda={moneda} colorPorCategoria={colorPorCategoria}
          modoPrivacidad={modoPrivacidad} onEditarTx={onEditarTx} onEliminarTx={onEliminarTx}
        />
      )}

      {vista === "anual" && mesesAnual && (
        <VistaAnual
          anioActual={anioActual} moneda={moneda} mesesAnual={mesesAnual} modoClick={modoClick}
          rangoMin={rangoMin} rangoMax={rangoMax} rangoDesde={rangoDesde} rangoHasta={rangoHasta}
          modoPrivacidad={modoPrivacidad} onClicMesAnual={onClicMesAnual}
        />
      )}
    </div>
  );
}