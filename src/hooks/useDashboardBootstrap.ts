"use client";

import { useCallback, useEffect } from "react";
import type { AjustesAppConfig, BilleteraDTO, CategoriaDTO, DashboardEstadoDTO, MetaDeudaDTO, VistaCalendario } from "@/types";

interface UseDashboardBootstrapParams {
  estado: DashboardEstadoDTO;
  enVistaTodos: boolean;
  setModoCombo: (m: "perfiles" | "billeteras") => void;
  setBilleteraRegistroId: (id: number | null) => void;
  refrescarEstado: (overrides?: { vista?: VistaCalendario }) => Promise<DashboardEstadoDTO | null>;
  handleActualizarConfig: (parcial: Partial<AjustesAppConfig>) => Promise<void>;
  notificar: (tipo: "success" | "error", texto: string) => void;
}

export function useDashboardBootstrap({
  estado,
  enVistaTodos,
  setModoCombo,
  setBilleteraRegistroId,
  refrescarEstado,
  handleActualizarConfig,
  notificar,
}: UseDashboardBootstrapParams) {
  useEffect(() => {
    if (estado.billeteras.length === 0) setModoCombo("perfiles");
  }, [estado.billeteras.length, setModoCombo]);

  useEffect(() => {
    const savedCombo = window.localStorage.getItem("cf_modo_combo");
    if (savedCombo === "billeteras" && estado.billeteras.length > 0) {
      setModoCombo("billeteras");
    }
    const params = new URLSearchParams(window.location.search);
    if (!params.get("vista")) {
      const savedVista = window.localStorage.getItem("cf_ultima_vista") as VistaCalendario | null;
      if (savedVista && savedVista !== estado.vista) {
        void refrescarEstado({ vista: savedVista });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.localStorage.setItem("cf_ultima_vista", estado.vista);
  }, [estado.vista]);

  useEffect(() => {
    if (!enVistaTodos || estado.billeteras.length === 0) return;
    const savedId = Number(window.localStorage.getItem(`cf_bil_defecto_${estado.perfil_actual.id}`) ?? "0");
    if (savedId && estado.billeteras.some((b) => b.id === savedId)) {
      setBilleteraRegistroId(savedId);
    }
  }, [enVistaTodos, estado.billeteras, estado.perfil_actual.id, setBilleteraRegistroId]);

  useEffect(() => {
    if (!estado.ajustes.programadosActivos) return;
    const porAtender = estado.pendientes_programados.filter((tx) => tx.fecha_iso <= estado.hoy_iso);
    if (porAtender.length === 0) return;
    const vencidos = porAtender.filter((tx) => tx.fecha_iso < estado.hoy_iso).length;
    const texto =
      vencidos > 0
        ? `⏳ Tienes ${porAtender.length} pago(s) pendiente(s) (${vencidos} vencido(s)).`
        : `⏳ Tienes ${porAtender.length} pago(s) pendiente(s) para hoy.`;
    notificar(vencidos > 0 ? "error" : "success", texto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const freq = window.localStorage.getItem("cf_backup_auto");
    const ruta = window.localStorage.getItem("cf_backup_ruta")?.trim();
    if (!ruta || (freq !== "diario" && freq !== "semanal")) return;
    const ultimoMs = Number(window.localStorage.getItem("cf_backup_ultimo_ms") ?? "0");
    const intervalo = freq === "semanal" ? 7 * 86400000 : 86400000;
    if (Date.now() - ultimoMs < intervalo) return;

    window.localStorage.setItem("cf_backup_ultimo_ms", String(Date.now()));
    const maxRetencion = Number(window.localStorage.getItem("cf_backup_max") ?? "10") || 10;

    void fetch("/api/backups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ruta, maxRetencion }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.respaldo) {
          notificar("success", `💾 Respaldo automático guardado (${data.respaldo.nombre}).`);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const establecerBilleteraDefecto = useCallback(
    (bil: BilleteraDTO) => {
      window.localStorage.setItem(`cf_bil_defecto_${estado.perfil_actual.id}`, String(bil.id));
      setBilleteraRegistroId(bil.id);
      notificar("success", `Billetera por defecto: ${bil.icono} ${bil.nombre}`);
    },
    [estado.perfil_actual.id, notificar, setBilleteraRegistroId]
  );

  const establecerCategoriaDefecto = useCallback(
    async (cat: CategoriaDTO) => {
      await handleActualizarConfig({
        categoriasPredeterminadasPorPerfil: {
          ...(estado.ajustes.categoriasPredeterminadasPorPerfil ?? {}),
          [estado.perfil_actual.id]: cat.nombre,
        },
      });
      notificar("success", `Categoría por defecto: ${cat.nombre}`);
    },
    [estado.ajustes.categoriasPredeterminadasPorPerfil, estado.perfil_actual.id, handleActualizarConfig, notificar]
  );

  const pagarMeta = useCallback(
    async (meta: MetaDeudaDTO) => {
      const res = await fetch(`/api/metas/${meta.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "pagar" }),
      });
      const data = await res.json();
      if (data.ok) {
        notificar("success", data.mensaje ?? "Meta/deuda completada.");
      } else {
        notificar("error", data.error ?? "No se pudo completar.");
      }
    },
    [notificar]
  );

  return { establecerBilleteraDefecto, establecerCategoriaDefecto, pagarMeta };
}