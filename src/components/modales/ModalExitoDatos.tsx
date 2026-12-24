"use client";

import { useEffect } from "react";

export interface DatosModalExito {
  titulo: string;
  subtitulo: string;
  detalle?: string;
}

interface ModalExitoDatosProps {
  datos: DatosModalExito | null;
  onCerrar: () => void;
}

export default function ModalExitoDatos({ datos, onCerrar }: ModalExitoDatosProps) {
  useEffect(() => {
    if (!datos) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") onCerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [datos, onCerrar]);

  if (!datos) return null;

  const filas = (datos.detalle ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <>
      <div className="modal-backdrop-blur" style={{ zIndex: 190 }} onClick={onCerrar} />
      <div
        className="modal-flotante modal-success-pop"
        style={{ zIndex: 200 }}
        role="dialog"
        aria-modal="true"
      >
        <div className="success-confetti-layer" aria-hidden="true">
          <span /><span /><span /><span /><span /><span />
        </div>
        <div className="success-badge-ring" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h3 className="panel-title" style={{ fontSize: "1.22rem", letterSpacing: "-0.01em" }}>
          {datos.titulo}
        </h3>
        <p style={{ fontSize: "0.84rem", color: "var(--text-secondary)", marginTop: "6px" }}>
          {datos.subtitulo}
        </p>

        {filas.length > 0 && (
          <div className="success-detail-list">
            {filas.map((linea, idx) => {
              const sep = linea.indexOf(": ");
              if (sep > 0) {
                const clave = linea.slice(0, sep);
                const valor = linea.slice(sep + 2);
                return (
                  <div key={idx} className="success-detail-row">
                    <span className="success-detail-key">{clave}</span>
                    <strong className="success-detail-val tabular-nums">{valor}</strong>
                  </div>
                );
              }
              return (
                <div key={idx} className="success-detail-row is-full">
                  <strong className="success-detail-val tabular-nums">{linea}</strong>
                </div>
              );
            })}
          </div>
        )}

        <button type="button" onClick={onCerrar} className="btn btn-primary" style={{ width: "100%", marginTop: "16px" }}>
          Listo
        </button>
      </div>
    </>
  );
}