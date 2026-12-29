"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Topbar from "@/components/Topbar";
import DashboardModales from "@/components/dashboard/DashboardModales";
import DashboardWorkspace from "@/components/dashboard/DashboardWorkspace";
import FlashFloatingStack from "@/components/dashboard/FlashFloatingStack";
import ToastContainer from "@/components/dashboard/ToastContainer";
import { useDashboardActions } from "@/hooks/useDashboardActions";
import { useDashboardHotkeys } from "@/hooks/useDashboardHotkeys";
import { useDashboardState } from "@/hooks/useDashboardState";
import { useModoEnfoque } from "@/hooks/useModoEnfoque";
import { limitarFechaAnios } from "@/lib/dashboard/periodos";
import { addDaysISO, addMonthsISO } from "@/lib/format";
import type { DashboardEstadoDTO, TransaccionDTO } from "@/types";

const noopTexto = () => {};
const noopAsync = async () => {};

export default function DashboardClient({ initialEstado }: { initialEstado: DashboardEstadoDTO }) {
  const router = useRouter();
  const ds = useDashboardState(initialEstado);

  const [modalCategoriasAbierto, setModalCategoriasAbierto] = useState(false);
  const [modalPerfilesAbierto, setModalPerfilesAbierto] = useState(false);
  const [modalPapeleraAbierto, setModalPapeleraAbierto] = useState(false);
  const [modalProgramadosAbierto, setModalProgramadosAbierto] = useState(false);
  const [modalAjustesAbierto, setModalAjustesAbierto] = useState(false);
  const [modalBuscadorAbierto, setModalBuscadorAbierto] = useState(false);
  const [modalMetasAbierto, setModalMetasAbierto] = useState(false);
  const [txEditando, setTxEditando] = useState<TransaccionDTO | null>(null);
  const [modoCombo, setModoCombo] = useState<"perfiles" | "billeteras">("perfiles");
  const [modoSimpleForm, setModoSimpleForm] = useState(true);
  const [ultimosCreadosIds, setUltimosCreadosIds] = useState<number[]>([]);
  const [kpiModoGeneral, setKpiModoGeneral] = useState(false);
  const [vistaAnalisis, setVistaAnalisis] = useState(false);
  const [teclaPendiente, setTeclaPendiente] = useState<{ key: string; id: number } | null>(null);

  const consumirTeclaPendiente = useCallback(() => setTeclaPendiente(null), []);
  const { estado } = ds;
  const enVistaTodos = Boolean(estado.billeteras && estado.billeteras.length > 0) && !estado.billetera_activa_id;

  useEffect(() => {
    if (estado.billeteras.length === 0) setModoCombo("perfiles");
  }, [estado.billeteras.length]);

  useEffect(() => {
    const savedCombo = window.localStorage.getItem("cf_modo_combo");
    if (savedCombo === "billeteras" && estado.billeteras.length > 0) {
      setModoCombo("billeteras");
    }
    const params = new URLSearchParams(window.location.search);
    if (!params.get("vista")) {
      const savedVista = window.localStorage.getItem("cf_ultima_vista") as typeof estado.vista | null;
      if (savedVista && savedVista !== estado.vista) {
        void ds.refrescarEstado({ vista: savedVista });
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
      ds.setBilleteraRegistroId(savedId);
    }
  }, [enVistaTodos, estado.billeteras, estado.perfil_actual.id, ds]);

  useEffect(() => {
    if (!estado.ajustes.programadosActivos) return;
    const porAtender = estado.pendientes_programados.filter(
      (tx) => tx.fecha_iso <= estado.hoy_iso
    );
    if (porAtender.length === 0) return;
    const vencidos = porAtender.filter((tx) => tx.fecha_iso < estado.hoy_iso).length;
    const texto =
      vencidos > 0
        ? `⏳ Tienes ${porAtender.length} pago(s) pendiente(s) (${vencidos} vencido(s)).`
        : `⏳ Tienes ${porAtender.length} pago(s) pendiente(s) para hoy.`;
    ds.notificar(vencidos > 0 ? "error" : "success", texto);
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
          ds.notificar("success", `💾 Respaldo automático guardado (${data.respaldo.nombre}).`);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actions = useDashboardActions({
    estado, notificar: ds.notificar, lanzarToastSutil: ds.lanzarToastSutil,
    setDiaSeleccionado: ds.setDiaSeleccionado, setModoClick: ds.setModoClick,
    setPrimerToque: ds.setPrimerToque, setRangoDesde: ds.setRangoDesde, setRangoHasta: ds.setRangoHasta,
    setModoAnalisis: ds.setModoAnalisis, setHistorialMes: ds.setHistorialMes, setHistorialAnio: ds.setHistorialAnio,
    refrescarEstado: ds.refrescarEstado,
  });

  const algunModalAbierto =
    modalCategoriasAbierto || modalPerfilesAbierto || modalPapeleraAbierto ||
    modalProgramadosAbierto || modalAjustesAbierto || modalBuscadorAbierto ||
    modalMetasAbierto ||
    Boolean(txEditando);

  const zen = useModoEnfoque({
    algunModalAbierto,
    vista: estado.vista,
    onSalirVistaGeneral: useCallback(() => { void ds.refrescarEstado({ vista: "mensual" }); }, [ds]),
  });

  useDashboardHotkeys({
    algunModalAbierto, vista: estado.vista, enVistaTodos,
    onToggleBuscador: useCallback(() => setModalBuscadorAbierto((v) => !v), []),
    onToggleTodosBilleteras: useCallback(() => {
      if (estado.billeteras.length === 0) return;
      setModoCombo("billeteras");
      if (enVistaTodos) {
        const targetId = ds.billeteraRegistroId ?? estado.billeteras[0].id;
        const bil = estado.billeteras.find((b) => b.id === targetId) ?? estado.billeteras[0];
        ds.setBilleteraRegistroId(bil.id);
        void actions.handleCambiarBilletera(bil.id);
        ds.lanzarToastSutil(`${bil.icono} ${bil.nombre} | ${estado.perfil_actual.nombre}`);
      } else {
        void actions.handleCambiarBilletera(null);
        ds.lanzarToastSutil(`🌐 ${estado.perfil_actual.nombre}`);
      }
    }, [actions, ds, enVistaTodos, estado.billeteras, estado.perfil_actual.nombre]),
    onRotarBilletera: useCallback((delta: number) => {
      if (estado.billeteras.length === 0) return;
      setModoCombo("billeteras");
      if (enVistaTodos) {
        const bil = delta > 0 ? estado.billeteras[0] : estado.billeteras[estado.billeteras.length - 1];
        ds.setBilleteraRegistroId(bil.id);
        void actions.handleCambiarBilletera(bil.id);
        ds.lanzarToastSutil(`${bil.icono} ${bil.nombre} | ${estado.perfil_actual.nombre}`);
        return;
      }
      const idx = estado.billeteras.findIndex((b) => b.id === ds.billeteraRegistroId);
      const next = estado.billeteras[(Math.max(0, idx) + delta + estado.billeteras.length) % estado.billeteras.length];
      ds.setBilleteraRegistroId(next.id);
      void actions.handleCambiarBilletera(next.id);
      ds.lanzarToastSutil(`${next.icono} ${next.nombre} | ${estado.perfil_actual.nombre}`);
    }, [actions, ds, enVistaTodos, estado.billeteras, estado.perfil_actual.nombre]),
    onMoverDiaFlecha: ds.handleMoverDiaFlecha,
    onSaltoPeriodo: useCallback((dir) => {
      const base = ds.diaSeleccionado;
      const raw = estado.vista === "anual" ? addMonthsISO(base, dir * 12)
        : estado.vista === "semana" ? addDaysISO(base, dir * 7)
        : estado.vista === "dia" ? addDaysISO(base, dir) : addMonthsISO(base, dir);
      const destino = limitarFechaAnios(raw, estado.ajustes.limitarAniosCalendario);
      ds.setDiaSeleccionado(destino);
      ds.setFocusPing((p) => p + 1);
      void ds.refrescarEstado({ fecha: destino });
    }, [ds, estado.ajustes.limitarAniosCalendario, estado.vista]),
    onIrHoy: useCallback(() => { ds.setDiaSeleccionado(estado.hoy_iso); void ds.refrescarEstado({ fecha: estado.hoy_iso }); }, [ds, estado.hoy_iso]),
    onTeclaDirecta: useCallback((key: string) => setTeclaPendiente({ key, id: Date.now() }), []),
  });

  return (
    <div
      className={[
        estado.ajustes.densidad === "compacta" ? "density-compact" : "",
        estado.ajustes.paletaSobria ? "theme-sobrio" : "",
        enVistaTodos && modoCombo === "billeteras" ? "is-billetera-todos" : "",
        zen.modoEnfoque ? "is-zen-mode" : "",
      ].filter(Boolean).join(" ") || undefined}
    >
      <Topbar
        perfiles={estado.perfiles} perfilActual={estado.perfil_actual}
        billeteras={estado.billeteras} billeteraActivaId={estado.billetera_activa_id}
        modoCombo={modoCombo} modoEnfoque={zen.modoEnfoque} zenBtnRef={zen.zenBtnRef}
        vistaActual={estado.vista} vistaSemanalActiva={estado.ajustes.vistaSemanal}
        onCambiarVista={(v) => { setVistaAnalisis(false); void ds.refrescarEstado({ vista: v }); }}
        modalPerfilesAbierto={modalPerfilesAbierto}
        hayPendientesHoy={estado.pendientes_programados.some((tx) => tx.fecha_iso <= estado.hoy_iso)}
        cantidadPapelera={estado.papelera.length} cantidadPendientes={estado.pendientes_programados.length}
        programadosActivos={estado.ajustes.programadosActivos} modoPrivacidad={estado.ajustes.modoPrivacidad}
        paletaSobria={estado.ajustes.paletaSobria} mostrarBotonPaletaTopbar={estado.ajustes.mostrarBotonPaletaTopbar}
        authPinActivo={estado.ajustes.authPinActivo} textos={estado.textos}
        editModeTextos={false} onGuardarTexto={noopTexto}
        onTogglePrivacidad={() => void ds.handleActualizarConfig({ modoPrivacidad: !estado.ajustes.modoPrivacidad })}
        onTogglePaletaSobria={() => void ds.handleActualizarConfig({ paletaSobria: !estado.ajustes.paletaSobria })}
        onBloquearPin={async () => { await fetch("/api/auth/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bloquear" }) }); router.refresh(); }}
        onCambiarPerfil={(id) => void actions.handleCambiarPerfil(id)}
        onCambiarBilletera={(bilId) => void actions.handleCambiarBilletera(bilId)}
        onClicIconoCombo={() => setModalPerfilesAbierto((v) => !v)}
        onContextMenuIconoCombo={(e) => {
          e.preventDefault();
          if (estado.billeteras.length === 0) {
            setModoCombo("billeteras");
            setModalPerfilesAbierto(true);
            return;
          }
          const siguiente = modoCombo === "billeteras" ? "perfiles" : "billeteras";
          setModoCombo(siguiente);
          window.localStorage.setItem("cf_modo_combo", siguiente);
          if (siguiente === "perfiles" && !enVistaTodos) {
            void actions.handleCambiarBilletera(null);
          }
        }}
        onAbrirCategorias={() => setModalCategoriasAbierto(true)}
        onAbrirPapelera={() => setModalPapeleraAbierto(true)}
        onAbrirProgramados={() => setModalProgramadosAbierto(true)}
        onAbrirAjustes={() => setModalAjustesAbierto(true)}
        onResetInicio={() => { setVistaAnalisis(false); void actions.handleResetInicio(); }}
        onToggleModoEnfoque={zen.toggleModoEnfoque}
      />
      {!zen.modoEnfoque && (
        <button
          type="button"
          onClick={() => setVistaAnalisis((v) => !v)}
          className={`floating-analysis-btn ${vistaAnalisis ? "is-active" : ""}`}
          title={vistaAnalisis ? "Volver al Calendario" : "Análisis y Gráficos Financieros"}
          aria-label="Alternar Análisis y Gráficos Financieros"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18" />
            <path d="M7 14l4-4 4 3 5-6" />
          </svg>
        </button>
      )}
      <FlashFloatingStack flashes={ds.flashes} onCerrar={ds.cerrarFlash} />

      <DashboardWorkspace
        estado={estado} modoEnfoque={zen.modoEnfoque} enVistaTodos={enVistaTodos}
        kpiModoGeneral={kpiModoGeneral} notchLeft={zen.notchLeft} calPanelRef={zen.calPanelRef}
        diaSeleccionado={ds.diaSeleccionado} modoClick={ds.modoClick}
        onMarcarPagado={actions.handleMarcarPagado}
        rangoDesde={ds.rangoDesde} rangoHasta={ds.rangoHasta}
        billeteraRegistroId={ds.billeteraRegistroId} modoSimpleForm={modoSimpleForm}
        focusPing={ds.focusPing} teclaPendiente={teclaPendiente} ultimosCreadosIds={ultimosCreadosIds}
        modoAnalisis={ds.modoAnalisis} manualDesde={ds.manualDesde} manualHasta={ds.manualHasta} manualTipo={ds.manualTipo}
        historialMes={ds.historialMes} historialAnio={ds.historialAnio}
        editModeTextos={false} onGuardarTexto={noopTexto}
        vistaAnalisis={vistaAnalisis}
        onCambiarVista={(v) => { setVistaAnalisis(false); void ds.refrescarEstado({ vista: v }); }}
        onToggleKpiModoGeneral={() => setKpiModoGeneral((v) => !v)}
        onEstablecerBilleteraDefecto={(bil) => {
          window.localStorage.setItem(`cf_bil_defecto_${estado.perfil_actual.id}`, String(bil.id));
          ds.setBilleteraRegistroId(bil.id);
          ds.notificar("success", `Billetera por defecto: ${bil.icono} ${bil.nombre}`);
        }}
        onEstablecerCategoriaDefecto={async (cat) => {
          await ds.handleActualizarConfig({
            categoriasPredeterminadasPorPerfil: {
              ...(estado.ajustes.categoriasPredeterminadasPorPerfil ?? {}),
              [estado.perfil_actual.id]: cat.nombre,
            },
          });
          ds.notificar("success", `Categoría por defecto: ${cat.nombre}`);
        }}
        onNavegarPeriodo={(fecha) => { if (estado.vista === "dia") ds.setDiaSeleccionado(fecha); void ds.refrescarEstado({ fecha }); }}
        onIrHoy={() => { ds.setDiaSeleccionado(estado.hoy_iso); void ds.refrescarEstado({ fecha: estado.hoy_iso }); }}
        onToggleConsolidado={(consolidado) => { ds.setGeneralConsolidado(consolidado); void ds.refrescarEstado({ generalConsolidado: consolidado }); }}
        onCambiarModoClick={ds.setModoClick} onAbrirBuscador={() => setModalBuscadorAbierto(true)}
        onClicDia={(f) => void ds.handleClicDia(f)}
        onClicMesAnual={(anio, mes) => void ds.handleClicMesAnual(anio, mes)}
        onVolverAlMes={() => { ds.setModoAnalisis("auto"); void ds.refrescarEstado({ vista: "mensual", analisisModo: "auto" }); }}
        onEditarTx={(tx) => setTxEditando(tx)} onEliminarTx={actions.handleEliminarTx}
        onConsumirTeclaPendiente={consumirTeclaPendiente}
        onCambiarFechaSeleccionada={ds.setDiaSeleccionado} onMoverDiaFlecha={ds.handleMoverDiaFlecha}
        onRotarBilletera={(delta) => {
          if (estado.billeteras.length === 0) return;
          const idx = estado.billeteras.findIndex((b) => b.id === ds.billeteraRegistroId);
          const next = estado.billeteras[(Math.max(0, idx) + delta + estado.billeteras.length) % estado.billeteras.length];
          ds.setBilleteraRegistroId(next.id); setModoCombo("billeteras");
          void actions.handleCambiarBilletera(next.id);
          ds.lanzarToastSutil(`${next.icono} ${next.nombre} · Perfil: ${estado.perfil_actual.nombre}`);
        }}
        onModoSimpleChange={setModoSimpleForm}
        onRegistrarExito={async (fechaTx, creadoId) => {
          ds.setDiaSeleccionado(fechaTx);
          if (creadoId) {
            setUltimosCreadosIds((prev) => {
              const anterior = prev[0];
              if (anterior) setTimeout(() => setUltimosCreadosIds((curr) => curr.filter((id) => id !== anterior)), 1800);
              return [creadoId, ...prev].slice(0, 2);
            });
            setTimeout(() => setUltimosCreadosIds((prev) => prev.filter((id) => id !== creadoId)), 4500);
          }
          const nuevoEstado = await ds.refrescarEstado({ vista: estado.vista, fecha: fechaTx });
          actions.verificarAlertaTope(nuevoEstado, fechaTx);
        }}
        onNotificar={ds.notificar} onToastSutil={ds.lanzarToastSutil}
        onCambiarModoAnalisis={ds.setModoAnalisis}
        onAplicarManual={async (desde, hasta, tipo) => {
          const dMin = desde <= hasta ? desde : hasta;
          const dMax = desde <= hasta ? hasta : desde;
          ds.setPrimerToque(null); ds.setModoAnalisis("manual"); ds.setManualDesde(dMin); ds.setManualHasta(dMax); ds.setManualTipo(tipo); ds.setRangoDesde(dMin); ds.setRangoHasta(dMax);
          await ds.refrescarEstado({ analisisModo: "manual", analisisDesde: dMin, analisisHasta: dMax, analisisTipo: tipo });
        }}
        onResetearAutomatico={async () => { ds.setPrimerToque(null); ds.setModoAnalisis("auto"); ds.setRangoDesde(null); ds.setRangoHasta(null); await ds.refrescarEstado({ analisisModo: "auto" }); }}
        onRefrescarPresupuestos={async () => { await ds.refrescarEstado(); }}
        onCambiarFiltrosHistorial={ds.handleCambiarFiltrosHistorial}
        onAbrirMetas={() => setModalMetasAbierto(true)}
        onPagarMeta={async (meta) => {
          const res = await fetch(`/api/metas/${meta.id}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accion: "pagar" }),
          });
          const data = await res.json();
          if (data.ok) {
            ds.notificar("success", data.mensaje ?? "Meta/deuda completada.");
          } else {
            ds.notificar("error", data.error ?? "No se pudo completar.");
          }
        }}
      />

      <ToastContainer toasts={ds.bottomToasts} />

      <DashboardModales
        estado={estado} modalCategoriasAbierto={modalCategoriasAbierto} modalPerfilesAbierto={modalPerfilesAbierto}
        modalPapeleraAbierto={modalPapeleraAbierto} modalProgramadosAbierto={modalProgramadosAbierto}
        modalAjustesAbierto={modalAjustesAbierto} modalBuscadorAbierto={modalBuscadorAbierto}
        txEditando={txEditando} modoComboModal={modoCombo} editModeTextos={false}
        onCerrarCategorias={() => setModalCategoriasAbierto(false)}
        modalMetasAbierto={modalMetasAbierto}
        onCerrarMetas={() => setModalMetasAbierto(false)}
        onCerrarPerfiles={(modoFinal) => { setModalPerfilesAbierto(false); setModoCombo(modoFinal === "billeteras" && estado.billeteras.length > 0 ? "billeteras" : "perfiles"); }}
        onCerrarPapelera={() => setModalPapeleraAbierto(false)} onCerrarProgramados={() => setModalProgramadosAbierto(false)}
        onCerrarAjustes={() => setModalAjustesAbierto(false)} onCerrarBuscador={() => setModalBuscadorAbierto(false)}
        onCerrarEditarTx={() => setTxEditando(null)} onEditarTx={(tx) => setTxEditando(tx)}
        onToggleEditModeTextos={noopTexto} onRestablecerTextos={noopAsync}
        onActualizarConfig={ds.handleActualizarConfig} onRefrescar={async () => { await ds.refrescarEstado(); }}
        onSaltoMagico={(fechaIso, vistaDestino) => void ds.handleSaltoMagico(fechaIso, vistaDestino)}
        onNotificar={ds.notificar} onToastSutil={ds.lanzarToastSutil}
      />
    </div>
  );
}