"use client";

import type { ResultadoAtajo } from "@/lib/atajos";
import { formatearFechaDMY } from "@/lib/format";
import type { BilleteraDTO } from "@/types";

interface RegistroAtajoFeedbackProps {
  usaBarraPreview: boolean;
  modoSimple: boolean;
  analisisEntrada: ResultadoAtajo | null;
  bilActivo: BilleteraDTO | null;
  fechaSeleccionada: string;
  animacionDescripcion?: boolean;
}

export default function RegistroAtajoFeedback({
  usaBarraPreview,
  modoSimple,
  analisisEntrada,
  bilActivo,
  fechaSeleccionada,
  animacionDescripcion = true,
}: RegistroAtajoFeedbackProps) {
  const atajoDetectado = analisisEntrada?.cat ?? null;
  const descripcionExtra = analisisEntrada?.descripcionExtra ?? "";

  if (usaBarraPreview) {
    const claseBarra = atajoDetectado
      ? atajoDetectado.tipo === "ingreso"
        ? "reg-preview-bar is-in"
        : "reg-preview-bar is-out"
      : "reg-preview-bar";

    const codigoBarra = atajoDetectado
      ? `[${atajoDetectado.atajo.padEnd(2, " ")}]`
      : "[  ]";

    return (
      <>
        <div className={claseBarra}>
          <div className="reg-preview-left">
            <span
              className="cat-color-dot"
              style={{ backgroundColor: atajoDetectado ? atajoDetectado.color : "#64748b" }}
            />
            <span className="reg-preview-text">
              {atajoDetectado ? `  ${atajoDetectado.nombre}` : "  Atajo"}
            </span>
          </div>
          <div className="reg-preview-right">
            {atajoDetectado && (
              <span style={{ fontSize: "0.74rem", fontWeight: 600 }}>
                {atajoDetectado.tipo === "ingreso" ? "Ingreso (+)" : "Egreso (-)"}
              </span>
            )}
            <code className="reg-preview-code">{codigoBarra}</code>
          </div>
        </div>

        {descripcionExtra && (
          <div className={`reg-desc-chip ${animacionDescripcion ? "is-animated" : ""}`}>
            <span>📝</span>
            <span>{descripcionExtra}</span>
          </div>
        )}
      </>
    );
  }

  const mostrarHint =
    Boolean(analisisEntrada?.cat) ||
    Boolean(analisisEntrada?.sufijo) ||
    Boolean(analisisEntrada?.billeteraInvalida) ||
    Boolean(descripcionExtra) ||
    modoSimple;

  if (!mostrarHint) return null;

  const colorHint = analisisEntrada?.billeteraInvalida
    ? "var(--range-end-color)"
    : analisisEntrada?.cat
    ? analisisEntrada.cat.tipo === "ingreso"
      ? "var(--income-color)"
      : "var(--expense-color)"
    : analisisEntrada?.sufijo
    ? "var(--range-end-color)"
    : "var(--text-secondary)";

  return (
    <>
      <small style={{ fontSize: "0.72rem", marginTop: "-6px", color: colorHint }}>
        {analisisEntrada?.billeteraInvalida
          ? `Billetera "${analisisEntrada.billeteraInvalida}" no encontrada`
          : analisisEntrada?.cat
          ? `⚡ [${analisisEntrada.cat.atajo}] → ${analisisEntrada.cat.nombre}${
              bilActivo ? ` · ${bilActivo.icono} ${bilActivo.nombre}` : ""
            }`
          : analisisEntrada?.sufijo
          ? `Sin coincidencia literal para "${analisisEntrada.sufijo}"`
          : `📅 ${formatearFechaDMY(fechaSeleccionada)}${
              bilActivo ? ` · ${bilActivo.icono} ${bilActivo.nombre}` : ""
            }`}
      </small>

      {descripcionExtra && (
        <div className={`reg-desc-chip ${animacionDescripcion ? "is-animated" : ""}`}>
          <span>📝</span>
          <span>{descripcionExtra}</span>
        </div>
      )}
    </>
  );
}