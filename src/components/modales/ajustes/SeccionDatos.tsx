"use client";

import { useState } from "react";
import { AjustesActionRow, AjustesCard } from "@/components/modales/AjustesControles";
import ModalExitoDatos, { type DatosModalExito } from "@/components/modales/ModalExitoDatos";
import SeccionDatosAutoBackup from "@/components/modales/ajustes/SeccionDatosAutoBackup";
import SeccionDatosImportTab from "@/components/modales/ajustes/SeccionDatosImportTab";

interface SeccionDatosProps {
  onImportado?: () => Promise<void>;
  onNotificar?: (tipo: "success" | "error", texto: string) => void;
}

export default function SeccionDatos({ onImportado, onNotificar }: SeccionDatosProps) {
  const [subTab, setSubTab] = useState<"exportar" | "importar">("exportar");
  const [procesando, setProcesando] = useState(false);
  const [exito, setExito] = useState<DatosModalExito | null>(null);

  const exportarArchivo = async (url: string, etiqueta: string, fallbackName: string) => {
    setProcesando(true);
    try {
      const res = await fetch(url);
      if (!res.ok) { onNotificar?.("error", `No se pudo exportar ${etiqueta}.`); return; }
      const blob = await res.blob();
      const disp = res.headers.get("Content-Disposition") ?? "";
      const match = disp.match(/filename="([^"]+)"/);
      const nombreArchivo = match ? match[1] : fallbackName;
      const total = res.headers.get("X-Export-Count") ?? "0";

      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = nombreArchivo;
      a.click();
      URL.revokeObjectURL(objUrl);

      setExito({
        titulo: "¡Terminado con éxito!",
        subtitulo: `Exportación ${etiqueta} completada y descargada.`,
        detalle: `Archivo: ${nombreArchivo}\nRegistros exportados: ${total}\nTamaño: ${(blob.size / 1024).toFixed(1)} KB`,
      });
    } catch {
      onNotificar?.("error", `Error de red al exportar ${etiqueta}.`);
    } finally {
      setProcesando(false);
    }
  };

  return (
    <>
      <div className="mode-pill-group" style={{ marginBottom: "14px" }}>
        <button type="button" className={`mode-pill-btn ${subTab === "exportar" ? "active-fecha" : ""}`} onClick={() => setSubTab("exportar")}>
          Exportar
        </button>
        <button type="button" className={`mode-pill-btn ${subTab === "importar" ? "active-fecha" : ""}`} onClick={() => setSubTab("importar")}>
          Importar
        </button>
      </div>

      {subTab === "exportar" ? (
        <>
          <AjustesCard titulo="Exportación de Datos">
            <AjustesActionRow titulo="Exportar perfil completo" descripcion="Descarga perfil, billeteras, categorías y movimientos.">
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" disabled={procesando} className="btn btn-celeste btn-sm" onClick={() => void exportarArchivo("/api/exportar/json", "JSON v3", "backup.json")}>.JSON</button>
                <button type="button" disabled={procesando} className="btn btn-celeste btn-sm" onClick={() => void exportarArchivo("/api/exportar/excel", "Excel (.xlsx)", "finanzas.xlsx")}>.XLSX</button>
                <button type="button" disabled={procesando} className="btn btn-celeste btn-sm" onClick={() => void exportarArchivo("/api/exportar/csv", "CSV", "historial.csv")}>.CSV</button>
              </div>
            </AjustesActionRow>
          </AjustesCard>

          <SeccionDatosAutoBackup
            procesando={procesando}
            onProcesando={setProcesando}
            onNotificar={onNotificar}
            onExito={setExito}
          />
        </>
      ) : (
        <SeccionDatosImportTab
          procesando={procesando}
          onProcesando={setProcesando}
          onImportado={onImportado}
          onNotificar={onNotificar}
          onExito={setExito}
        />
      )}

      <ModalExitoDatos datos={exito} onCerrar={() => setExito(null)} />
    </>
  );
}