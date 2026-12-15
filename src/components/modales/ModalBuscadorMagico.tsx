"use client";

import { useEffect, useRef, useState } from "react";
import { MESES_ES, buildIsoDate, esFechaISOValida } from "@/lib/format";

interface ModalBuscadorMagicoProps {
  abierto: boolean;
  anioVista: number;
  mesVista: number;
  limitarAnios: boolean;
  onCerrar: () => void;
  onNavegar: (fechaIso: string, vistaDestino: "mensual" | "dia") => void;
}

type Paso = "dia" | "mes" | "anio";

export default function ModalBuscadorMagico({
  abierto,
  anioVista,
  mesVista,
  limitarAnios,
  onCerrar,
  onNavegar,
}: ModalBuscadorMagicoProps) {
  const [incluirDia, setIncluirDia] = useState(false);
  const [incluirMes, setIncluirMes] = useState(true);
  const [incluirAnio, setIncluirAnio] = useState(true);
  const [paso, setPaso] = useState<Paso>("mes");
  const [diaTexto, setDiaTexto] = useState("");
  const [mesTexto, setMesTexto] = useState("");
  const [anioTexto, setAnioTexto] = useState("");
  const [errorCampo, setErrorCampo] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const primerPasoActivo = (d: boolean, m: boolean, a: boolean): Paso =>
    d ? "dia" : m ? "mes" : a ? "anio" : "dia";

  useEffect(() => {
    if (!abierto) return;
    const savedDia = window.localStorage.getItem("cf_buscador_dia") === "1";
    const savedMes = window.localStorage.getItem("cf_buscador_mes") !== "0";
    const savedAnio = window.localStorage.getItem("cf_buscador_anio") !== "0";

    setIncluirDia(savedDia);
    setIncluirMes(savedMes);
    setIncluirAnio(savedAnio);
    setPaso(primerPasoActivo(savedDia, savedMes, savedAnio));
    setDiaTexto("");
    setMesTexto("");
    setAnioTexto("");
    setErrorCampo(false);
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.code === "Space" || e.key === " ") {
        e.preventDefault();
        onCerrar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const todoDesactivado = !incluirDia && !incluirMes && !incluirAnio;
  const mesNum = Number(mesTexto);
  const nombreMes =
    mesTexto && Number.isInteger(mesNum) && mesNum >= 1 && mesNum <= 12
      ? MESES_ES[mesNum]
      : "";

  const toggleCampo = (campo: Paso) => {
    let nD = incluirDia;
    let nM = incluirMes;
    let nA = incluirAnio;

    if (campo === "dia") {
      nD = !incluirDia;
      setIncluirDia(nD);
      window.localStorage.setItem("cf_buscador_dia", nD ? "1" : "0");
      if (!nD) setDiaTexto("");
    } else if (campo === "mes") {
      nM = !incluirMes;
      setIncluirMes(nM);
      window.localStorage.setItem("cf_buscador_mes", nM ? "1" : "0");
      if (!nM) setMesTexto("");
    } else {
      nA = !incluirAnio;
      setIncluirAnio(nA);
      window.localStorage.setItem("cf_buscador_anio", nA ? "1" : "0");
      if (!nA) setAnioTexto("");
    }

    // Regla estricta izquierda a derecha: el foco siempre va al primer campo activo
    setPaso(primerPasoActivo(nD, nM, nA));
    setErrorCampo(false);
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const dispararError = () => {
    setErrorCampo(true);
    setTimeout(() => setErrorCampo(false), 900);
  };

  const ejecutarSalto = (anioFull: number, m: number, d: number) => {
    if (limitarAnios && (anioFull < 2000 || anioFull > 3000)) {
      dispararError();
      return;
    }
    const fechaIso = buildIsoDate(anioFull, m, d);
    if (!esFechaISOValida(fechaIso)) {
      dispararError();
      return;
    }
    onNavegar(fechaIso, incluirDia ? "dia" : "mensual");
    onCerrar();
  };

  const finalizarConAnioOActual = (mFinal: number, dFinal: number) => {
    if (!incluirAnio) {
      ejecutarSalto(anioVista, mFinal, dFinal);
      return;
    }
    setPaso("anio");
    setTimeout(() => inputRef.current?.focus(), 10);
  };

  const avanzarOSaltar = () => {
    if (todoDesactivado) return;

    if (paso === "dia") {
      const d = Number(diaTexto);
      if (!diaTexto || !Number.isInteger(d) || d < 1 || d > 31) {
        dispararError();
        return;
      }
      setErrorCampo(false);
      if (incluirMes) {
        setPaso("mes");
        setTimeout(() => inputRef.current?.focus(), 10);
      } else {
        finalizarConAnioOActual(mesVista, d);
      }
      return;
    }

    if (paso === "mes") {
      const m = Number(mesTexto);
      if (!mesTexto || !Number.isInteger(m) || m < 1 || m > 12) {
        dispararError();
        return;
      }
      setErrorCampo(false);
      finalizarConAnioOActual(m, incluirDia ? Number(diaTexto) : 1);
      return;
    }

    const largoRequerido = limitarAnios ? 2 : 4;
    if (anioTexto.length !== largoRequerido) {
      dispararError();
      return;
    }

    const anioFull = limitarAnios ? Number(`20${anioTexto}`) : Number(anioTexto);
    const m = incluirMes ? Number(mesTexto) : incluirDia ? mesVista : 1;
    const d = incluirDia ? Number(diaTexto) : 1;
    ejecutarSalto(anioFull, m, d);
  };

  const valorActual =
    paso === "dia" ? diaTexto : paso === "mes" ? mesTexto : anioTexto;

  const handleChange = (raw: string) => {
    const maxLen = paso === "anio" && !limitarAnios ? 4 : 2;
    const soloDigitos = raw.replace(/\D/g, "").slice(0, maxLen);
    setErrorCampo(false);
    if (paso === "dia") setDiaTexto(soloDigitos);
    else if (paso === "mes") setMesTexto(soloDigitos);
    else setAnioTexto(soloDigitos);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      avanzarOSaltar();
    } else if (e.key === "Backspace" && !valorActual) {
      if (paso === "anio") setPaso(incluirMes ? "mes" : incluirDia ? "dia" : "anio");
      else if (paso === "mes" && incluirDia) setPaso("dia");
    }
  };

  const esUltimoPaso =
    paso === "anio" ||
    (paso === "mes" && !incluirAnio) ||
    (paso === "dia" && !incluirMes && !incluirAnio);

  return (
    <>
      <div className="modal-backdrop-blur" onClick={onCerrar} />
      <div className="modal-flotante" style={{ maxWidth: "490px" }} role="dialog" aria-modal="true">
        <div className="magic-modal-box">
          <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", marginBottom: "12px" }}>
            <button
              type="button"
              onClick={onCerrar}
              className="btn btn-secondary btn-sm"
              style={{ padding: "3px 10px", fontSize: "0.75rem" }}
              title="Cancelar (Espacio / Esc)"
            >
              Cancelar
            </button>
          </div>

          <div className="magic-guide-title">
            <button
              type="button"
              onClick={() => toggleCampo("dia")}
              className={`guide-part-btn ${!incluirDia ? "is-off" : paso === "dia" ? "is-current" : ""}`}
              title={incluirDia ? "Clic para desactivar Día" : "Clic para activar Día"}
            >
              {incluirDia && diaTexto ? diaTexto : "Día"}
            </button>
            <span className="guide-sep">·</span>
            <button
              type="button"
              onClick={() => toggleCampo("mes")}
              className={`guide-part-btn ${!incluirMes ? "is-off" : paso === "mes" ? "is-current" : ""}`}
              title={incluirMes ? "Clic para desactivar Mes" : "Clic para activar Mes"}
            >
              {incluirMes && nombreMes ? nombreMes : "Mes"}
            </button>
            <span className="guide-sep">·</span>
            <button
              type="button"
              onClick={() => toggleCampo("anio")}
              className={`guide-part-btn ${!incluirAnio ? "is-off" : paso === "anio" ? "is-current" : ""}`}
              title={incluirAnio ? "Clic para desactivar Año" : "Clic para activar Año"}
            >
              {incluirAnio && anioTexto ? (limitarAnios ? `20${anioTexto}` : anioTexto) : "Año"}
            </button>
          </div>

          <div
            className={`magic-stage-box ${errorCampo ? "is-error" : ""} ${todoDesactivado ? "is-disabled" : ""}`}
            onClick={() => !todoDesactivado && inputRef.current?.focus()}
          >
            {todoDesactivado ? (
              <span className="magic-locked-msg">🔒 Activa Día, Mes o Año arriba</span>
            ) : (
              <>
                {paso === "anio" && limitarAnios && <span className="magic-year-prefix">20</span>}
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  value={valorActual}
                  onChange={(e) => handleChange(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={paso === "dia" ? "DD" : paso === "mes" ? "MM" : limitarAnios ? "__" : "YYYY"}
                  className={`magic-input-field ${paso === "anio" && limitarAnios ? "is-year" : ""}`}
                  aria-label={`Ingresar ${paso}`}
                />
              </>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "32px" }}>
            {errorCampo ? (
              <span style={{ fontSize: "0.8rem", color: "#f87171", fontWeight: 600 }}>
                Fecha o número fuera de rango
              </span>
            ) : todoDesactivado ? (
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                No hay campos activos para buscar
              </span>
            ) : esUltimoPaso && valorActual ? (
              <button type="button" onClick={avanzarOSaltar} className="magic-ir-signal">
                <span>Enter ↵ para Ir</span>
              </button>
            ) : (
              <span style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                {paso === "dia"
                  ? !incluirMes && !incluirAnio
                    ? "Digita el día para ir en este mes · Enter"
                    : "Digita el día (1–31) · Enter"
                  : paso === "mes"
                  ? "Digita el mes (1–12) · Enter"
                  : !incluirMes && !incluirDia
                  ? "Digita el año para ir a Enero · Enter"
                  : "Digita el año · Enter"}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}