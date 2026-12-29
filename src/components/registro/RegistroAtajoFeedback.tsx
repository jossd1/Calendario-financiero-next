"use client";

import type { ResultadoAtajo } from "@/lib/atajos";
import { formatearFechaDMY } from "@/lib/format";
import type { BilleteraDTO } from "@/types";

interface RegistroAtajoFeedbackProps {
  usaBarraPreview: boolean;
  modoSimple: boolean;
  analisisEntrada: ResultadoAtajo | null;
  bilActivo: BilleteraDTO | null;
  categoriaDefecto?: { nombre: string; color: string } | null;
  fechaSeleccionada: string;
  animacionDescripcion?: boolean;
}

export default function RegistroAtajoFeedback({
  usaBarraPreview,
  modoSimple,
  analisisEntrada,
  bilActivo,
  categoriaDefecto,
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
    Boolean(analisisEntrada?.billetera) ||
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

  const textoIzquierda = analisisEntrada?.billeteraInvalida
    ? `Billetera "${analisisEntrada.billeteraInvalida}" no encontrada`
    : analisisEntrada?.cat && analisisEntrada.monto
    ? `⚡ [${analisisEntrada.cat.atajo}] → ${analisisEntrada.cat.nombre}${
        bilActivo ? ` · ${bilActivo.icono} ${bilActivo.nombre}` : ""
      }`
    : analisisEntrada?.cat && !analisisEntrada.monto
    ? `Enter: fijar "${analisisEntrada.cat.nombre}" por defecto`
    : analisisEntrada?.billetera && !analisisEntrada.monto
    ? `Enter: fijar ${analisisEntrada.billetera.icono} ${analisisEntrada.billetera.nombre} por defecto`
    : analisisEntrada?.sufijo
    ? `Sin coincidencia literal para "${analisisEntrada.sufijo}"`
    : `📅 ${formatearFechaDMY(fechaSeleccionada)}${
        bilActivo ? ` · ${bilActivo.icono} ${bilActivo.nombre}` : ""
      }`;

  return (
    <>
      <div className="reg-meta-footer">
        <small
          style={{
            fontSize: "0.72rem",
            color: colorHint,
            minWidth: 0,
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={textoIzquierda}
        >
          {textoIzquierda}
        </small>

        {categoriaDefecto && (
          <small className="reg-meta-cat" title={`Categoría por defecto: ${categoriaDefecto.nombre}`}>
            <span
              className="cat-color-dot"
              style={{ width: "7px", height: "7px", backgroundColor: categoriaDefecto.color }}
            />
            <span>{categoriaDefecto.nombre}</span>
          </small>
        )}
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