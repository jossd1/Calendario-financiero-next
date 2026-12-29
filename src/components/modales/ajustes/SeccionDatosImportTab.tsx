"use client";

import { useEffect, useState } from "react";
import ImportPreviewPanel, {
  type BilleteraArchivo,
  type BilleteraModo,
  type FormatoImport,
  type ModoImport,
  type PreviewPendiente,
} from "@/components/modales/ajustes/ImportPreviewPanel";
import type { DatosModalExito } from "@/components/modales/ModalExitoDatos";
import type { BilleteraDTO } from "@/types";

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
            padding: "56px 20px", borderRadius: "14px", textAlign: "center",
            border: arrastrando ? "1.5px dashed #38bdf8" : "1.5px dashed rgba(56, 189, 248, 0.35)",
            background: arrastrando ? "rgba(56, 189, 248, 0.09)" : "rgba(56, 189, 248, 0.03)",
            display: "flex", flexDirection: "column", alignItems: "center", gap: "12px",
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
        <ImportPreviewPanel
          preview={preview}
          modo={modo}
          fusionarCategorias={fusionarCategorias}
          billeterasActuales={billeterasActuales}
          billeteraModo={billeteraModo}
          billeteraDestinoId={billeteraDestinoId}
          mapeoBilleteras={mapeoBilleteras}
          procesando={procesando}
          onCambiarModo={setModo}
          onCambiarFusionarCategorias={setFusionarCategorias}
          onCambiarBilleteraModo={setBilleteraModo}
          onCambiarBilleteraDestino={setBilleteraDestinoId}
          onCambiarMapeo={(orig, dest) => setMapeoBilleteras((prev) => ({ ...prev, [orig]: dest }))}
          onCancelar={() => setPreview(null)}
          onConfirmar={confirmar}
        />
      )}
    </div>
  );
}