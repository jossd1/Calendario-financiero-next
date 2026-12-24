"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import EditableText from "@/components/EditableText";
import CamposCompletosRegistro from "@/components/registro/CamposCompletosRegistro";
import RegistroAtajoFeedback from "@/components/registro/RegistroAtajoFeedback";
import { analizarEntradaMonto } from "@/lib/atajos";
import { obtenerMonedaInfo } from "@/lib/monedas";
import type { BilleteraDTO, CategoriaDTO, TextosUI, TipoMovimiento } from "@/types";

interface FormularioRegistroProps {
  moneda: string;
  billeteras: BilleteraDTO[];
  billeteraId: number | null;
  enVistaTodos?: boolean;
  categoriasEgreso: CategoriaDTO[];
  categoriasIngreso: CategoriaDTO[];
  categoriaPredeterminada: string;
  barraPreviewRegistro: boolean;
  animacionDescripcion?: boolean;
  limitarAnios: boolean;
  fechaSeleccionada: string;
  hoyIso: string;
  focusPing: number;
  teclaPendiente?: { key: string; id: number } | null;
  textos: TextosUI;
  editModeTextos: boolean;
  onConsumirTeclaPendiente?: () => void;
  onGuardarTexto: (clave: string, valor: string) => void;
  onCambiarFechaSeleccionada: (fecha: string) => void;
  onMoverDiaFlecha: (deltaDias: number) => void;
  onModoSimpleChange: (activo: boolean) => void;
  onRotarBilletera: (delta: number) => void;
  onEstablecerBilleteraDefecto?: (bil: BilleteraDTO) => void;
  onEstablecerCategoriaDefecto?: (cat: CategoriaDTO) => Promise<void>;
  onRegistrarExito: (fechaTx: string, creadoId?: number) => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
  onToastSutil: (texto: string) => void;
}

export default function FormularioRegistro({
  moneda, billeteras, billeteraId, enVistaTodos = false,
  categoriasEgreso, categoriasIngreso, categoriaPredeterminada,
  barraPreviewRegistro, limitarAnios, fechaSeleccionada,
  animacionDescripcion = true, hoyIso, focusPing, teclaPendiente,
  textos, onConsumirTeclaPendiente, onModoSimpleChange,
  onCambiarFechaSeleccionada, onMoverDiaFlecha,
  onEstablecerBilleteraDefecto, onEstablecerCategoriaDefecto,
  onRegistrarExito, onNotificar, onToastSutil,
}: FormularioRegistroProps) {
  const todasCategorias = useMemo(
    () => [...categoriasEgreso, ...categoriasIngreso],
    [categoriasEgreso, categoriasIngreso]
  );

  const catInicial =
    todasCategorias.find((c) => c.nombre === categoriaPredeterminada) ??
    categoriasEgreso[0] ??
    categoriasIngreso[0];

  const [modoSimple, setModoSimple] = useState(true);
  const [tipo, setTipo] = useState<TipoMovimiento>(catInicial?.tipo ?? "egreso");
  const [montoTexto, setMontoTexto] = useState("");
  const [categoria, setCategoria] = useState<string>(catInicial?.nombre ?? "");
  const [descripcion, setDescripcion] = useState("");
  const [enviando, setEnviando] = useState(false);

  const inputMontoRef = useRef<HTMLInputElement | null>(null);
  const inputDescRef = useRef<HTMLInputElement | null>(null);
  const ultimoCampoActivoRef = useRef<"monto" | "descripcion">("monto");
  const modoSimpleRef = useRef(modoSimple);
  modoSimpleRef.current = modoSimple;

  const monedaInfo = obtenerMonedaInfo(moneda);

  useEffect(() => {
    const activo = window.localStorage.getItem("cf_modo_simple") !== "0";
    setModoSimple(activo);
    onModoSimpleChange(activo);
  }, [onModoSimpleChange]);

  const restaurarFoco = () => {
    requestAnimationFrame(() => {
      if (!modoSimpleRef.current && ultimoCampoActivoRef.current === "descripcion") {
        inputDescRef.current?.focus();
      } else {
        inputMontoRef.current?.focus();
      }
    });
  };

  useEffect(() => {
    if (focusPing > 0) restaurarFoco();
  }, [focusPing]);

  useEffect(() => {
    if (!teclaPendiente) return;
    setMontoTexto((prev) => prev + teclaPendiente.key);
    inputMontoRef.current?.focus();
    onConsumirTeclaPendiente?.();
  }, [teclaPendiente, onConsumirTeclaPendiente]);

  useEffect(() => {
    if (!todasCategorias.some((c) => c.nombre === categoria)) {
      const primera = tipo === "ingreso" ? categoriasIngreso[0]?.nombre : categoriasEgreso[0]?.nombre;
      if (primera) setCategoria(primera);
    }
  }, [todasCategorias, categoria, tipo, categoriasEgreso, categoriasIngreso]);

  useEffect(() => {
    if (!categoriaPredeterminada) return;
    const encontrada = todasCategorias.find((c) => c.nombre === categoriaPredeterminada);
    if (encontrada) {
      setCategoria(encontrada.nombre);
      setTipo(encontrada.tipo);
    }
  }, [categoriaPredeterminada, todasCategorias]);

  const analisisEntrada = useMemo(
    () => analizarEntradaMonto(montoTexto, todasCategorias, billeteras),
    [montoTexto, todasCategorias, billeteras]
  );

  const toggleModoSimple = () => {
    const siguiente = !modoSimple;
    setModoSimple(siguiente);
    onModoSimpleChange(siguiente);
    if (siguiente) ultimoCampoActivoRef.current = "monto";
    window.localStorage.setItem("cf_modo_simple", siguiente ? "1" : "0");
    requestAnimationFrame(() => inputMontoRef.current?.focus());
  };

  const handleMontoKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (montoTexto.trim() === "") {
      if (e.key === "ArrowLeft") { e.preventDefault(); onMoverDiaFlecha(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); onMoverDiaFlecha(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); onMoverDiaFlecha(-7); }
      else if (e.key === "ArrowDown") { e.preventDefault(); onMoverDiaFlecha(7); }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!montoTexto.trim()) return onToastSutil("Ingresa un monto válido para registrar.");

    if (analisisEntrada && !analisisEntrada.monto && analisisEntrada.billetera) {
      onEstablecerBilleteraDefecto?.(analisisEntrada.billetera);
      setMontoTexto("");
      inputMontoRef.current?.focus();
      return;
    }

    if (enVistaTodos && analisisEntrada && !analisisEntrada.monto && analisisEntrada.billetera) {
      onEstablecerBilleteraDefecto?.(analisisEntrada.billetera);
      setMontoTexto("");
      inputMontoRef.current?.focus();
      return;
    }

    if (analisisEntrada && !analisisEntrada.monto && analisisEntrada.cat) {
      setTipo(analisisEntrada.cat.tipo);
      setCategoria(analisisEntrada.cat.nombre);
      await onEstablecerCategoriaDefecto?.(analisisEntrada.cat);
      setMontoTexto("");
      inputMontoRef.current?.focus();
      return;
    }

    if (!analisisEntrada || !analisisEntrada.monto || Number(analisisEntrada.monto) <= 0) {
      setMontoTexto("");
      onToastSutil("Entrada inválida. Se limpió el campo.");
      inputMontoRef.current?.focus();
      return;
    }
    if (Number(analisisEntrada.monto) > 999999.99) {
      onToastSutil("El monto máximo permitido por registro es 999,999.99.");
      inputMontoRef.current?.focus();
      return;
    }
    if (analisisEntrada.billeteraInvalida) {
      setMontoTexto("");
      onToastSutil(`Billetera "${analisisEntrada.billeteraInvalida}" no encontrada.`);
      inputMontoRef.current?.focus();
      return;
    }
    if (analisisEntrada.sufijo && !analisisEntrada.cat) {
      setMontoTexto("");
      onToastSutil(`Atajo "${analisisEntrada.sufijo}" no encontrado. Campo limpiado.`);
      inputMontoRef.current?.focus();
      return;
    }

    const tipoFinal = analisisEntrada.cat ? analisisEntrada.cat.tipo : tipo;
    const categoriaFinal = analisisEntrada.cat ? analisisEntrada.cat.nombre : categoria;
    if (analisisEntrada.cat) { setTipo(tipoFinal); setCategoria(categoriaFinal); }

    const bilFinalId = analisisEntrada.billetera?.id ?? billeteraId;
    setEnviando(true);
    try {
      const res = await fetch("/api/transacciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tipoFinal,
          monto: analisisEntrada.monto,
          categoria: categoriaFinal,
          billetera_id: bilFinalId,
          descripcion: analisisEntrada.descripcionExtra || (modoSimple ? "" : descripcion),
          fecha: fechaSeleccionada,
          estado: "pagado",
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo registrar.");
      setMontoTexto("");
      setDescripcion("");
      onNotificar("success", data.mensaje ?? "Registrado con éxito.");
      await onRegistrarExito(data.fecha_tx, data.id);
      inputMontoRef.current?.focus();
    } catch {
      onNotificar("error", "Error de red al guardar la transacción.");
    } finally {
      setEnviando(false);
    }
  };

  const usaBarraPreview = !modoSimple && barraPreviewRegistro;
  const bilActivo = analisisEntrada?.billetera ?? billeteras.find((b) => b.id === billeteraId) ?? billeteras[0] ?? null;
  const mostrarIconoEnInput = !enVistaTodos && Boolean(bilActivo);
  const categoriaDefectoObj =
    todasCategorias.find((c) => c.nombre === (categoriaPredeterminada || categoria)) ??
    catInicial ??
    null;

  return (
    <aside className="panel">
      <div className="panel-header" style={{ flexWrap: "nowrap", gap: "8px" }}>
        <h3 className="panel-title" style={{ whiteSpace: "nowrap" }}>
          <EditableText clave="tituloRegistroRapido" textos={textos} />
        </h3>
        <button type="button" onClick={toggleModoSimple} className={`btn-simple-toggle ${modoSimple ? "active" : ""}`}>
          {modoSimple ? "Simple" : "Completo"}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="form-stack">
        {usaBarraPreview && (
          <RegistroAtajoFeedback
            usaBarraPreview
            modoSimple={modoSimple}
            analisisEntrada={analisisEntrada}
            bilActivo={bilActivo}
            categoriaDefecto={categoriaDefectoObj ? { nombre: categoriaDefectoObj.nombre, color: categoriaDefectoObj.color } : null}
            animacionDescripcion={animacionDescripcion}
            fechaSeleccionada={fechaSeleccionada}
          />
        )}

        <div className={!modoSimple ? "form-row-2col" : undefined}>
          <div className="form-field">
            {!modoSimple && (
              <label htmlFor="monto">
                <EditableText clave="labelMontoAtajo" textos={textos} />{" "}
                <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>
                  ({monedaInfo.simbolo})
                </span>
              </label>
            )}
            <div className="reg-input-wrap">
              {mostrarIconoEnInput && bilActivo && (
                <span className="reg-wallet-prefix" title={`Billetera: ${bilActivo.nombre}`}>
                  {bilActivo.icono}
                </span>
              )}
              <input
                ref={inputMontoRef}
                id="monto"
                name="monto"
                type="text"
                autoComplete="off"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                placeholder={modoSimple ? `0.00 (${monedaInfo.simbolo})` : "0.00"}
                value={montoTexto}
                onFocus={() => {
                  ultimoCampoActivoRef.current = "monto";
                }}
                onKeyDown={handleMontoKeyDown}
                onChange={(e) => setMontoTexto(e.target.value)}
                className="input-control tabular-nums"
                required
              />
            </div>
          </div>

          {!modoSimple && (
            <div className="form-field">
              <label htmlFor="fecha_tx">
                <EditableText clave="labelFechaTx" textos={textos} />
              </label>
              <div className="date-hoy-combo">
                <input
                  id="fecha_tx"
                  name="fecha"
                  type="date"
                  min={limitarAnios ? "2000-01-01" : undefined}
                  max={limitarAnios ? "3000-12-31" : undefined}
                  value={fechaSeleccionada}
                  onChange={(e) => onCambiarFechaSeleccionada(e.target.value)}
                  className="date-hoy-input tabular-nums"
                  required
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onCambiarFechaSeleccionada(hoyIso);
                    restaurarFoco();
                  }}
                  className="date-hoy-btn"
                >
                  Hoy
                </button>
              </div>
            </div>
          )}
        </div>

        {!usaBarraPreview && (
          <RegistroAtajoFeedback
            usaBarraPreview={false}
            modoSimple={modoSimple}
            analisisEntrada={analisisEntrada}
            bilActivo={bilActivo}
            categoriaDefecto={categoriaDefectoObj ? { nombre: categoriaDefectoObj.nombre, color: categoriaDefectoObj.color } : null}
            animacionDescripcion={animacionDescripcion}
            fechaSeleccionada={fechaSeleccionada}
          />
        )}

        {!modoSimple && (
          <CamposCompletosRegistro
            categoria={categoria}
            categoriasEgreso={categoriasEgreso}
            categoriasIngreso={categoriasIngreso}
            descripcion={descripcion}
            inputDescRef={inputDescRef}
            textos={textos}
            editModeTextos={false}
            onGuardarTexto={() => {}}
            onCambiarCategoria={(nombre) => {
              setCategoria(nombre);
              const encontrada = todasCategorias.find((c) => c.nombre === nombre);
              if (encontrada) setTipo(encontrada.tipo);
            }}
            onCambiarDescripcion={setDescripcion}
            onFocusDescripcion={() => { ultimoCampoActivoRef.current = "descripcion"; }}
          />
        )}

        <button type="submit" disabled={enviando} className="btn btn-primary" style={{ width: "100%" }}>
          {enviando ? "Guardando..." : <EditableText clave="btnGuardarMovimiento" textos={textos} />}
        </button>
      </form>
    </aside>
  );
}