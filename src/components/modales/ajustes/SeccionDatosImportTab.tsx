"use client";

import { useEffect, useState } from "react";
import CustomSelect from "@/components/CustomSelect";
import type { DatosModalExito } from "@/components/modales/ModalExitoDatos";
import type { BilleteraDTO } from "@/types";

type FormatoImport = "csv" | "json" | "excel";
type ModoImport = "nuevo_perfil" | "fusion" | "reemplazo";
type BilleteraModo = "a_perfil" | "propias" | "billetera_a_billetera" | "todas_a_una";

interface BilleteraArchivo {
  nombre: string;
  icono: string;
  atajo: string;
  cantidadMovimientos: number;
}

interface PreviewPendiente {
  formato: FormatoImport;
  archivo: File;
  nombre: string;
  nuevos: number;
  duplicados: number;
  categorias: number;
  billeteras: number;
  nombrePerfil?: string;
  monedaPerfil?: string;
  descripcionPerfil?: string;
  billeterasArchivo: BilleteraArchivo[];
  textoCrudo?: string;
}

interface SeccionDatosImportTabProps {
  procesando: boolean;
  onProcesando: (v: boolean) => void;
  onImportado?: () => Promise<void>;
  onNotificar?: (tipo: "success" | "error", texto: string) => void;
  onExito: (datos: DatosModalExito) => void;
}

function detectarFormato(nombre: string): FormatoImport | null {
  const ext = nombre.toLowerCase().split(".").pop();
  if (ext === "json") return "json";
  if (ext === "xlsx") return "excel";
  if (ext === "csv") return "csv";
  return null;
}

export default function SeccionDatosImportTab({
  procesando, onProcesando, onImportado, onNotificar, onExito,
}: SeccionDatosImportTabProps) {
  const [billeterasActuales, setBilleterasActuales] = useState<BilleteraDTO[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [preview, setPreview] = useState<PreviewPendiente | null>(null);
  const [modo, setModo] = useState<ModoImport>("fusion");
  const [fusionarCategorias, setFusionarCategorias] = useState(true);
  const [billeteraModo, setBilleteraModo] = useState<BilleteraModo>("propias");
  const [billeteraDestinoId, setBilleteraDestinoId] = useState<number | null>(null);
  const [mapeoBilleteras, setMapeoBilleteras] = useState<Record<string, number>>({});

  useEffect(() => {
    void fetch("/api/billeteras", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && Array.isArray(data.billeteras)) {
          const lista = data.billeteras as BilleteraDTO[];
          setBilleterasActuales(lista);
          if (lista.length > 0) setBilleteraDestinoId(lista[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const analizarArchivo = async (file: File) => {
    const formato = detectarFormato(file.name);
    if (!formato) {
      onNotificar?.("error", "Formato no soportado. Usa .JSON, .XLSX o .CSV.");
      return;
    }

    const modoInicial: ModoImport = formato === "json" ? "nuevo_perfil" : "fusion";
    setModo(modoInicial);
    setFusionarCategorias(true);
    setBilleteraModo(billeterasActuales.length === 0 ? "a_perfil" : "propias");

    onProcesando(true);
    try {
      let data;
      let textoCrudo: string | undefined;

      if (formato === "excel") {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("dryRun", "1");
        fd.append("modo", "fusion");
        const res = await fetch("/api/importar/excel", { method: "POST", body: fd });
        data = await res.json();
      } else {
        textoCrudo = await file.text();
        const body =
          formato === "json"
            ? { ...JSON.parse(textoCrudo), dryRun: true, modo: modoInicial }
            : { csv: textoCrudo, dryRun: true, modo: "fusion" };
        const res = await fetch(`/api/importar/${formato}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        data = await res.json();
      }

      if (!data.ok || !data.preview) {
        onNotificar?.("error", data.error ?? "No se pudo leer el archivo.");
        return;
      }

      const bilsArchivo = (data.preview.billeterasArchivo ?? []) as BilleteraArchivo[];
      const mapaInicial: Record<string, number> = {};
      if (billeterasActuales.length > 0) {
        for (const ba of bilsArchivo) {
          const igual = billeterasActuales.find((b) => b.nombre.toLowerCase() === ba.nombre.toLowerCase());
          mapaInicial[ba.nombre] = igual?.id ?? billeterasActuales[0].id;
        }
      }
      setMapeoBilleteras(mapaInicial);

      setPreview({
        formato,
        archivo: file,
        nombre: file.name,
        nuevos: data.preview.nuevos ?? 0,
        duplicados: data.preview.duplicados ?? 0,
        categorias: data.preview.categorias ?? 0,
        billeteras: data.preview.billeteras ?? bilsArchivo.length,
        nombrePerfil: data.preview.nombrePerfil,
        monedaPerfil: data.preview.monedaPerfil,
        descripcionPerfil: data.preview.descripcionPerfil,
        billeterasArchivo: bilsArchivo,
        textoCrudo,
      });
    } catch {
      onNotificar?.("error", `El archivo ${file.name} no es válido.`);
    } finally {
      onProcesando(false);
    }
  };

  const confirmar = async () => {
    if (!preview) return;
    onProcesando(true);
    try {
      let data;
      const modoBilFinal: BilleteraModo =
        billeterasActuales.length === 0 && modo === "fusion" ? "a_perfil" : billeteraModo;

      if (preview.formato === "excel") {
        const fd = new FormData();
        fd.append("file", preview.archivo);
        fd.append("modo", modo === "reemplazo" ? "reemplazo" : "fusion");
        fd.append("billeteraModo", modoBilFinal);
        if (billeteraDestinoId) fd.append("billeteraDestinoId", String(billeteraDestinoId));
        const res = await fetch("/api/importar/excel", { method: "POST", body: fd });
        data = await res.json();
      } else {
        const body =
          preview.formato === "json"
            ? {
                ...JSON.parse(preview.textoCrudo ?? "{}"),
                modo,
                incluir: {
                  categorias: modo === "fusion" ? fusionarCategorias : true,
                  billeteras: modo === "fusion" ? modoBilFinal !== "a_perfil" : true,
                  transacciones: true,
                  presupuestos: modo !== "fusion",
                },
                billeteraModo: modoBilFinal,
                billeteraDestinoId,
                mapeoBilleteras,
              }
            : { csv: preview.textoCrudo, modo: modo === "reemplazo" ? "reemplazo" : "fusion" };

        const res = await fetch(`/api/importar/${preview.formato}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        data = await res.json();
      }

      if (!data.ok) {
        onNotificar?.("error", data.error ?? "No se pudo importar.");
        return;
      }

      const info = preview;
      setPreview(null);
      if (onImportado) await onImportado();

      const etiquetaModo =
        modo === "nuevo_perfil"
          ? `Perfil nuevo (${info.nombrePerfil ?? "Importado"})`
          : modo === "fusion"
          ? "Fusión con perfil actual"
          : "Reemplazo total";

      onExito({
        titulo: "¡Terminado con éxito!",
        subtitulo: `Importación ${info.formato.toUpperCase()} completada.`,
        detalle: `Archivo: ${info.nombre}\nModo: ${etiquetaModo}\nNuevos: ${data.stats?.nuevos ?? info.nuevos} · Omitidos: ${data.stats?.duplicados ?? info.duplicados}`,
      });
    } catch {
      onNotificar?.("error", "Error de red al confirmar la importación.");
    } finally {
      onProcesando(false);
    }
  };

  const opcionesDestino = billeterasActuales.map((b) => ({
    value: String(b.id),
    label: `${b.icono} ${b.nombre}`,
    hint: `[${b.atajo}]`,
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)", fontWeight: 600 }}>
        Importa para proceder
      </div>

      {!preview ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void analizarArchivo(f);
          }}
          style={{
            padding: "56px 20px",
            borderRadius: "14px",
            textAlign: "center",
            border: arrastrando ? "1.5px dashed #38bdf8" : "1.5px dashed rgba(56, 189, 248, 0.35)",
            background: arrastrando ? "rgba(56, 189, 248, 0.09)" : "rgba(56, 189, 248, 0.03)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px",
            transition: "border-color 0.15s ease, background-color 0.15s ease",
          }}
        >
          <label className="btn btn-primary" style={{ cursor: "pointer", padding: "10px 22px" }}>
            {procesando ? "Analizando..." : "⬆ Elegir archivo"}
            <input
              type="file"
              accept=".json,.xlsx,.csv"
              style={{ display: "none" }}
              disabled={procesando}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void analizarArchivo(f);
                e.target.value = "";
              }}
            />
          </label>
          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", letterSpacing: "0.06em" }}>
            Arrastra aquí o elige · .JSON · .XLSX · .CSV
          </span>
        </div>
      ) : (
        <div
          style={{
            padding: "18px",
            borderRadius: "12px",
            background: "rgba(6, 9, 17, 0.72)",
            border: "1px solid rgba(56, 189, 248, 0.35)",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <strong style={{ fontSize: "0.9rem" }}>{preview.nombre}</strong>
            <span className="tabular-nums" style={{ fontSize: "0.76rem", color: "var(--neutral-color)" }}>
              {preview.nuevos} mov. · {preview.categorias} cat. · {preview.billeteras} billeteras
            </span>
          </div>

          <div className="mode-pill-group">
            {preview.formato === "json" && (
              <button type="button" className={`mode-pill-btn ${modo === "nuevo_perfil" ? "active-fecha" : ""}`} onClick={() => setModo("nuevo_perfil")}>
                Añadir perfil
              </button>
            )}
            <button type="button" className={`mode-pill-btn ${modo === "fusion" ? "active-fecha" : ""}`} onClick={() => setModo("fusion")}>
              Fusionar con el perfil actual
            </button>
            <button type="button" className={`mode-pill-btn ${modo === "reemplazo" ? "active-analizar" : ""}`} onClick={() => setModo("reemplazo")}>
              Reemplazar
            </button>
          </div>

          {modo === "nuevo_perfil" && preview.formato === "json" && (
            <div style={{ padding: "10px 12px", borderRadius: "9px", background: "var(--bg-surface)", border: "1px solid var(--border-hairline)", fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Se creará el perfil <strong style={{ color: "var(--text-primary)" }}>{preview.nombrePerfil}</strong>{" "}
              (<span style={{ color: "var(--neutral-color)" }}>{preview.monedaPerfil || "PEN"}</span>)
              {preview.descripcionPerfil ? ` — ${preview.descripcionPerfil}` : ""} con {preview.billeteras} billetera(s), {preview.categorias} categoría(s) y {preview.nuevos} movimiento(s).
            </div>
          )}

          {modo === "fusion" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", borderRadius: "10px", background: "var(--bg-surface)", border: "1px solid var(--border-hairline)" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "0.8rem", cursor: "pointer" }}>
                <input type="checkbox" checked={fusionarCategorias} onChange={(e) => setFusionarCategorias(e.target.checked)} />
                <span>Fusionar categorías del archivo</span>
              </label>

              {billeterasActuales.length === 0 ? (
                <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                  Tu perfil actual no usa billeteras: los movimientos se fusionarán directo al perfil (sin billetera).
                </div>
              ) : (
                <>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>Billeteras y registros:</div>
                  <div className="mode-pill-group">
                    <button type="button" className={`mode-pill-btn ${billeteraModo === "propias" ? "active-fecha" : ""}`} onClick={() => setBilleteraModo("propias")}>
                      Añadir billeteras y registros
                    </button>
                    {preview.billeterasArchivo.length > 0 && (
                      <button type="button" className={`mode-pill-btn ${billeteraModo === "billetera_a_billetera" ? "active-fecha" : ""}`} onClick={() => setBilleteraModo("billetera_a_billetera")}>
                        Billetera a billetera
                      </button>
                    )}
                    <button type="button" className={`mode-pill-btn ${billeteraModo === "todas_a_una" ? "active-fecha" : ""}`} onClick={() => setBilleteraModo("todas_a_una")}>
                      Todos a una billetera
                    </button>
                  </div>

                  {billeteraModo === "billetera_a_billetera" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
                      {preview.billeterasArchivo.map((ba) => (
                        <div key={ba.nombre} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "0.8rem" }}>
                          <span>{ba.icono} <strong>{ba.nombre}</strong> ({ba.cantidadMovimientos} mov.) →</span>
                          <CustomSelect
                            ariaLabel={`Destino para ${ba.nombre}`}
                            className="compact"
                            menuAlign="right"
                            value={String(mapeoBilleteras[ba.nombre] ?? billeterasActuales[0].id)}
                            options={opcionesDestino}
                            onChange={(val) => setMapeoBilleteras((prev) => ({ ...prev, [ba.nombre]: Number(val) }))}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {billeteraModo === "todas_a_una" && (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "0.8rem" }}>
                      <span>Billetera destino:</span>
                      <CustomSelect
                        ariaLabel="Billetera destino"
                        className="compact"
                        menuAlign="right"
                        value={String(billeteraDestinoId ?? billeterasActuales[0].id)}
                        options={opcionesDestino}
                        onChange={(val) => setBilleteraDestinoId(Number(val))}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreview(null)}>Cancelar</button>
            <button type="button" disabled={procesando} className="btn btn-primary btn-sm" onClick={() => void confirmar()}>
              {procesando ? "Importando..." : "✓ Confirmar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}