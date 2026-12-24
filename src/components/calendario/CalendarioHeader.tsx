"use client";

import { useState } from "react";
import EditableText from "@/components/EditableText";
import type { ModoCalendarioClick, TextosUI, VistaCalendario } from "@/types";

interface CalendarioHeaderProps {
  vista: VistaCalendario;
  tituloPeriodo: string;
  fechaAnterior: string;
  fechaSiguiente: string;
  modoClick: ModoCalendarioClick;
  textos: TextosUI;
  editModeTextos: boolean;
  onNavegarPeriodo: (fecha: string) => void;
  onIrHoy: () => void;
  onGuardarTexto: (clave: string, valor: string) => void;
  onAbrirBuscadorMagico: () => void;
  onVolverAlMes: () => void;
  onCambiarModoClick: (modo: ModoCalendarioClick) => void;
}

export default function CalendarioHeader({
  vista,
  tituloPeriodo,
  fechaAnterior,
  fechaSiguiente,
  modoClick,
  textos,
  onNavegarPeriodo,
  onIrHoy,
  onAbrirBuscadorMagico,
  onVolverAlMes,
  onCambiarModoClick,
}: CalendarioHeaderProps) {
  const [pulsado, setPulsado] = useState(false);

  const claveTitulo =
    vista === "dia"
      ? "tituloDesgloseDia"
      : vista === "semana"
      ? "tituloVistaSemanal"
      : vista === "anual"
      ? "tituloResumenAnual"
      : "tituloCalendarioMensual";

  return (
    <div className="panel-header cal-header-grid">
      <h3 className="panel-title">
        <EditableText clave={claveTitulo} textos={textos} />
      </h3>

      <div className={`period-pill-unified ${pulsado ? "is-clicked" : ""}`}>
        <button
          type="button"
          className="period-pill-arrow"
          onClick={() => onNavegarPeriodo(fechaAnterior)}
          title="Periodo anterior"
          aria-label="Periodo anterior"
        >
          ‹
        </button>
        <div className="period-pill-divider" />
        <button
          type="button"
          className="period-pill-center"
          onClick={() => {
            setPulsado(true);
            setTimeout(() => setPulsado(false), 450);
            onIrHoy();
          }}
          title="Ir a Hoy (Ctrl+I)"
        >
          <span className="period-cal-ico">📅</span>
          <span>{tituloPeriodo}</span>
        </button>
        <div className="period-pill-divider" />
        <button
          type="button"
          className="period-pill-arrow"
          onClick={() => onNavegarPeriodo(fechaSiguiente)}
          title="Periodo siguiente"
          aria-label="Periodo siguiente"
        >
          ›
        </button>
      </div>

      <div className="cal-header-tools">
        <button
          type="button"
          onClick={onAbrirBuscadorMagico}
          className="magic-search-btn"
          title="Buscador rápido de fecha (Ctrl+K)"
          aria-label="Buscador rápido de fecha"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id="magicLens" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
            <circle cx="11" cy="11" r="7" stroke="url(#magicLens)" strokeWidth="2.3" />
            <path d="M16.5 16.5L21 21" stroke="url(#magicLens)" strokeWidth="2.3" strokeLinecap="round" />
          </svg>
        </button>

        {vista === "dia" ? (
          <button
            type="button"
            onClick={onVolverAlMes}
            className="btn btn-sm btn-volver-mes"
          >
            <EditableText clave="btnVolverAlMes" textos={textos} />
          </button>
        ) : (
          <div className="mode-pill-group" role="group" aria-label="Modo de clic">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onCambiarModoClick("precargar")}
              className={`mode-pill-btn ${modoClick === "precargar" ? "active-fecha" : ""}`}
            >
              <EditableText clave="modoFecha" textos={textos} />
            </button>
            <button
              type="button"
              onClick={() => onCambiarModoClick("ver_dia")}
              className={`mode-pill-btn ${
                modoClick === "ver_dia"
                  ? vista === "anual"
                    ? "active-ver-mes"
                    : "active-ver-dia"
                  : ""
              }`}
            >
              <EditableText clave={vista === "anual" ? "modoVerMes" : "modoVerDia"} textos={textos} />
            </button>
            <button
              type="button"
              onClick={() => onCambiarModoClick("analizar_dia")}
              className={`mode-pill-btn ${modoClick === "analizar_dia" ? "active-analizar" : ""}`}
            >
              <EditableText clave="modoAnalizar" textos={textos} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}