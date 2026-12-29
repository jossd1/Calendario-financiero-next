"use client";

import { useEffect, useState } from "react";
import CustomSelect from "@/components/CustomSelect";
import { AjustesCard } from "@/components/modales/AjustesControles";
import type { DatosModalExito } from "@/components/modales/ModalExitoDatos";

interface RespaldoLocal {
  nombre: string;
  bytes: number;
  modificadoEn: string;
}

interface SeccionDatosAutoBackupProps {
  procesando: boolean;
  onProcesando: (v: boolean) => void;
  onNotificar?: (tipo: "success" | "error", texto: string) => void;
  onExito: (datos: DatosModalExito) => void;
}

function formatearFechaRespaldo(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return `Último: ${iso}`;
  const hora = fecha.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: true });
  const hoy = new Date();
  const ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  const mismoDia = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  if (mismoDia(fecha, hoy)) return `Último: Hoy a las ${hora}`;
  if (mismoDia(fecha, ayer)) return `Último: Ayer a las ${hora}`;
  return `Último: ${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")} a las ${hora}`;
}

function nombreCarpeta(ruta: string): string {
  const partes = ruta.trim().split(/[\\/]/).filter(Boolean);
  return partes[partes.length - 1] ?? "Carpeta";
}

export default function SeccionDatosAutoBackup({
  procesando, onProcesando, onNotificar, onExito,
}: SeccionDatosAutoBackupProps) {
  const [autoDesplegado, setAutoDesplegado] = useState(false);
  const [rutaBackup, setRutaBackup] = useState("");
  const [maxRetencion, setMaxRetencion] = useState("10");
  const [autoFreq, setAutoFreq] = useState<"off" | "diario" | "semanal">("diario");
  const [respaldos, setRespaldos] = useState<RespaldoLocal[]>([]);

  const cargarRespaldos = async (ruta?: string) => {
    if (!ruta?.trim()) { setRespaldos([]); return; }
    try {
      const res = await fetch(`/api/backups?ruta=${encodeURIComponent(ruta.trim())}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok) setRespaldos(Array.isArray(data.archivos) ? data.archivos : []);
    } catch {
      // Silencioso al abrir
    }
  };

  useEffect(() => {
    const savedRuta = window.localStorage.getItem("cf_backup_ruta") ?? "";
    const savedMax = window.localStorage.getItem("cf_backup_max") ?? "10";
    const rawFreq = window.localStorage.getItem("cf_backup_auto") ?? "diario";
    const freqValida: "off" | "diario" | "semanal" = rawFreq === "semanal" ? "semanal" : "diario";
    if (savedRuta.trim()) {
      setRutaBackup(savedRuta);
      setAutoFreq(freqValida);
      void cargarRespaldos(savedRuta);
    }
    setMaxRetencion(savedMax);
  }, []);

  const elegirCarpetaSO = async () => {
    onProcesando(true);
    try {
      const res = await fetch("/api/backups/seleccionar-carpeta", { method: "POST" });
      const data = await res.json();
      if (data.ok && data.ruta) {
        const freq: "diario" | "semanal" = autoFreq === "semanal" ? "semanal" : "diario";
        setRutaBackup(data.ruta);
        setAutoFreq(freq);
        window.localStorage.setItem("cf_backup_ruta", data.ruta);
        window.localStorage.setItem("cf_backup_auto", freq);
        await cargarRespaldos(data.ruta);
        onNotificar?.("success", `Carpeta seleccionada: ${nombreCarpeta(data.ruta)}`);
      }
    } catch {
      onNotificar?.("error", "No se pudo abrir el selector de carpetas.");
    } finally {
      onProcesando(false);
    }
  };

  const crearRespaldoAhora = async () => {
    if (!rutaBackup.trim()) return;
    onProcesando(true);
    try {
      window.localStorage.setItem("cf_backup_ruta", rutaBackup.trim());
      window.localStorage.setItem("cf_backup_max", maxRetencion);
      const res = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ruta: rutaBackup.trim(), maxRetencion: Number(maxRetencion) || 10 }),
      });
      const data = await res.json();
      if (!data.ok || !data.respaldo) {
        onNotificar?.("error", data.error ?? "No se pudo crear el respaldo.");
        return;
      }
      const r = data.respaldo;
      window.localStorage.setItem("cf_backup_ultimo_ms", String(Date.now()));
      await cargarRespaldos(rutaBackup);
      onExito({
        titulo: "¡Respaldo verificado!",
        subtitulo: "Copia local creada y rotación aplicada.",
        detalle: `Archivo: ${r.nombre}\n${r.movimientos} mov. · ${r.billeteras} billeteras · ${(r.bytes / 1024).toFixed(1)} KB\nRotados (eliminados): ${r.eliminadosRotacion}`,
      });
    } catch {
      onNotificar?.("error", "Error de red al crear el respaldo local.");
    } finally {
      onProcesando(false);
    }
  };

  const compactRowStyle = { paddingTop: "8px", paddingBottom: "8px", minHeight: "unset" } as const;
  const tieneCarpeta = Boolean(rutaBackup.trim());

  return (
    <AjustesCard titulo="Exportar automáticamente">
      <div className="settings-row" style={{ ...compactRowStyle, justifyContent: "space-between", alignItems: "center" }}>
        <span className="settings-row-title">Exportar automáticamente</span>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          {tieneCarpeta && (
            <CustomSelect
              ariaLabel="Programar respaldo automático"
              className="compact"
              menuAlign="right"
              value={autoFreq}
              options={[
                { value: "off", label: "Desactivado" },
                { value: "diario", label: "Diario" },
                { value: "semanal", label: "Semanal" },
                { value: "__RESPALDAR__", label: "💾 Respaldar ahora", variant: "special" },
              ]}
              onChange={(val) => {
                if (val === "__RESPALDAR__") { void crearRespaldoAhora(); return; }
                if (val === "off") {
                  setRutaBackup("");
                  setAutoDesplegado(false);
                  setRespaldos([]);
                  window.localStorage.removeItem("cf_backup_ruta");
                  window.localStorage.setItem("cf_backup_auto", "off");
                  return;
                }
                const next = val as "diario" | "semanal";
                setAutoFreq(next);
                window.localStorage.setItem("cf_backup_auto", next);
              }}
            />
          )}
          <button
            type="button" disabled={procesando} className="btn btn-secondary btn-sm"
            onClick={() => void elegirCarpetaSO()}
            title={tieneCarpeta ? `Carpeta: ${rutaBackup.trim()}` : "Seleccionar carpeta"}
          >
            📁 {tieneCarpeta ? nombreCarpeta(rutaBackup) : "¿Dónde?"}
          </button>
          {tieneCarpeta && (
            <button
              type="button" className="btn btn-secondary btn-sm"
              onClick={() => setAutoDesplegado((v) => !v)}
              style={{ padding: "5px 9px" }}
              aria-expanded={autoDesplegado}
              title={autoDesplegado ? "Ocultar opciones" : "Mostrar opciones"}
            >
              {autoDesplegado ? "▴" : "▾"}
            </button>
          )}
        </div>
      </div>

      {tieneCarpeta && autoDesplegado && (
        <>
          <div className="settings-row" style={{ ...compactRowStyle, justifyContent: "space-between", alignItems: "center" }}>
            <span className="settings-row-title" style={{ fontSize: "0.84rem" }}>Conservar solo los últimos</span>
            <div style={{ display: "inline-flex", gap: "5px", alignItems: "center", justifyContent: "flex-end" }}>
              <input
                type="number" min={1} max={100} value={maxRetencion}
                onChange={(e) => { setMaxRetencion(e.target.value); window.localStorage.setItem("cf_backup_max", e.target.value); }}
                className="input-control tabular-nums"
                style={{ width: "48px", padding: "4px 6px", fontSize: "0.82rem", textAlign: "center" }}
              />
              <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>respaldos</span>
            </div>
          </div>

          {respaldos.length > 0 && (
            <div className="settings-row" style={{ ...compactRowStyle, justifyContent: "space-between", fontSize: "0.76rem", color: "var(--text-secondary)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", color: "var(--text-primary)" }}>
                <span style={{ color: "var(--income-color)" }}>●</span>
                <span className="tabular-nums">{formatearFechaRespaldo(respaldos[0].modificadoEn)}</span>
              </span>
              <span className="tabular-nums">
                {(respaldos[0].bytes / 1024).toFixed(1)} KB · en carpeta {respaldos.length}
              </span>
            </div>
          )}
        </>
      )}
    </AjustesCard>
  );
}