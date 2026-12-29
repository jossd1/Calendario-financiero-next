"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import EditableText from "@/components/EditableText";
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
  barraPreviewRegistro?: boolean;
  animacionDescripcion?: boolean;
  limitarAnios?: boolean;
  fechaSeleccionada: string;
  hoyIso?: string;
  focusPing: number;
  teclaPendiente?: { key: string; id: number } | null;
  textos: TextosUI;
  editModeTextos?: boolean;
  onConsumirTeclaPendiente?: () => void;
  onGuardarTexto?: (clave: string, valor: string) => void;
  onCambiarFechaSeleccionada?: (fecha: string) => void;
  onMoverDiaFlecha: (deltaDias: number) => void;
  onModoSimpleChange?: (activo: boolean) => void;
  onRotarBilletera?: (delta: number) => void;
  onEstablecerBilleteraDefecto?: (bil: BilleteraDTO) => void;
  onEstablecerCategoriaDefecto?: (cat: CategoriaDTO) => Promise<void>;
  onRegistrarExito: (fechaTx: string, creadoId?: number) => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
  onToastSutil: (texto: string) => void;
}

export default function FormularioRegistro({
  moneda, billeteras, billeteraId, enVistaTodos = false,
  categoriasEgreso, categoriasIngreso, categoriaPredeterminada,
  animacionDescripcion = true, fechaSeleccionada, focusPing, teclaPendiente,
  textos, onConsumirTeclaPendiente, onMoverDiaFlecha,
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

  const [tipo, setTipo] = useState<TipoMovimiento>(catInicial?.tipo ?? "egreso");
  const [montoTexto, setMontoTexto] = useState("");
  const [categoria, setCategoria] = useState<string>(catInicial?.nombre ?? "");
  const [enviando, setEnviando] = useState(false);
  const [verGuia, setVerGuia] = useState(false);

  const inputMontoRef = useRef<HTMLInputElement | null>(null);
  const monedaInfo = obtenerMonedaInfo(moneda);

  useEffect(() => {
    if (focusPing > 0) requestAnimationFrame(() => inputMontoRef.current?.focus());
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
          descripcion: analisisEntrada.descripcionExtra || "",
          fecha: fechaSeleccionada,
          estado: "pagado",
        }),
      });
      const data = await res.json();
      if (!data.ok) return onNotificar("error", data.error ?? "No se pudo registrar.");
      setMontoTexto("");
      onNotificar("success", data.mensaje ?? "Registrado con éxito.");
      await onRegistrarExito(data.fecha_tx, data.id);
      inputMontoRef.current?.focus();
    } catch {
      onNotificar("error", "Error de red al guardar la transacción.");
    } finally {
      setEnviando(false);
    }
  };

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
        <button
          type="button"
          onClick={() => setVerGuia((v) => !v)}
          className={`btn-simple-toggle ${verGuia ? "active" : ""}`}
          title="Guía rápida de atajos"
          style={{ minWidth: "28px", padding: "4px 9px" }}
        >
          ?
        </button>
      </div>

      {verGuia && (
        <div
          style={{
            marginBottom: "12px",
            padding: "9px 11px",
            borderRadius: "9px",
            background: "rgba(56, 189, 248, 0.06)",
            border: "1px solid rgba(56, 189, 248, 0.24)",
            fontSize: "0.75rem",
            color: "var(--text-secondary)",
            lineHeight: 1.55,
          }}
        >
          <div><code>12al cena</code> → Monto + categoría + nota</div>
          <div><code>d12al cena</code> → Billetera + monto + cat. + nota</div>
          <div><code>al</code> + Enter → Fijar categoría por defecto</div>
          <div><code>p</code> + Enter (en Todos) → Fijar billetera por defecto</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-stack">
        <div className="form-field">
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
              placeholder={`0.00 (${monedaInfo.simbolo})`}
              value={montoTexto}
              onKeyDown={handleMontoKeyDown}
              onChange={(e) => setMontoTexto(e.target.value)}
              className="input-control tabular-nums"
              required
            />
          </div>
        </div>

        <RegistroAtajoFeedback
          usaBarraPreview={false}
          modoSimple
          analisisEntrada={analisisEntrada}
          bilActivo={bilActivo}
          categoriaDefecto={categoriaDefectoObj ? { nombre: categoriaDefectoObj.nombre, color: categoriaDefectoObj.color } : null}
          animacionDescripcion={animacionDescripcion}
          fechaSeleccionada={fechaSeleccionada}
        />

        <button type="submit" disabled={enviando} className="btn btn-primary" style={{ width: "100%" }}>
          {enviando ? "Guardando..." : <EditableText clave="btnGuardarMovimiento" textos={textos} />}
        </button>
      </form>
    </aside>
  );
}