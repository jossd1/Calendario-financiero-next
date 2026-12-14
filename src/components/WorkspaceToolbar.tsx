"use client";

import type { BilleteraDTO, VistaCalendario } from "@/types";

interface WorkspaceToolbarProps {
  vista: VistaCalendario;
  tituloPeriodo: string;
  fechaAnterior: string;
  fechaSiguiente: string;
  etiquetaContextoGeneral?: string;
  vistaSemanalActiva: boolean;
  kpiModoGeneral?: boolean;
  onToggleKpiModoGeneral?: () => void;
  onCambiarVista: (vista: VistaCalendario) => void;
  onNavegarPeriodo: (fecha: string) => void;
  onIrHoy: () => void;
}

export default function WorkspaceToolbar({
  vista,
  tituloPeriodo,
  fechaAnterior,
  fechaSiguiente,
  vistaSemanalActiva,
  etiquetaContextoGeneral,
  onCambiarVista,
  onNavegarPeriodo,
  onIrHoy,
  kpiModoGeneral,
  onToggleKpiModoGeneral, 
}: WorkspaceToolbarProps) {
  return (
    <section className="workspace-toolbar">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <div className="view-tabs" role="tablist">
          <button
            type="button"
            className={`view-tab ${vista === "dia" ? "active" : ""}`}
            onClick={() => onCambiarVista("dia")}
          >
            Día
          </button>
          {vistaSemanalActiva && (
            <button
              type="button"
              className={`view-tab ${vista === "semana" ? "active" : ""}`}
              onClick={() => onCambiarVista("semana")}
            >
              Semana
            </button>
          )}
          <button
            type="button"
            className={`view-tab ${vista === "mensual" ? "active" : ""}`}
            onClick={() => onCambiarVista("mensual")}
          >
            Mensual
          </button>
          <button
            type="button"
            className={`view-tab ${vista === "anual" ? "active" : ""}`}
            onClick={() => onCambiarVista("anual")}
          >
            Anual
          </button>
        </div>

        <button
          type="button"
          className={`view-tab-general ${vista === "general" ? "active" : ""}`}
          onClick={() => onCambiarVista("general")}
          title="Resumen histórico completo de todo tu historial"
        >
          🌐 General
        </button>
      </div>

      {vista !== "general" ? (
        <button
          type="button"
          className={`btn btn-sm ${kpiModoGeneral ? "btn-kpi-general-active" : "btn-secondary"}`}
          onClick={onToggleKpiModoGeneral}
          title={kpiModoGeneral ? "Volver KPIs al periodo actual" : "Ver KPIs en Histórico General"}
        >
          {kpiModoGeneral ? "🌐 KPIs: General" : "Ver General"}
        </button>
      ) : (
        <span className="period-badge-inline">
          {etiquetaContextoGeneral || "🌐 Histórico General"}
        </span>
      )}
    </section>
  );
}
