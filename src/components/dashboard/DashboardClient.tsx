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
import { useDashboardBootstrap } from "@/hooks/useDashboardBootstrap";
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
  const [pendientesVistos, setPendientesVistos] = useState(false);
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

  const boot = useDashboardBootstrap({
    estado,
    enVistaTodos,
    setModoCombo,
    setBilleteraRegistroId: ds.setBilleteraRegistroId,
    refrescarEstado: ds.refrescarEstado,
    handleActualizarConfig: ds.handleActualizarConfig,
    notificar: ds.notificar,
  });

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

  const pendientesHoyCount = estado.pendientes_programados.filter(
    (tx) => tx.fecha_iso <= estado.hoy_iso
  ).length;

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
        hayPendientesHoy={pendientesHoyCount > 0 && !pendientesVistos}
        cantidadPapelera={estado.papelera.length} 
        cantidadPendientes={pendientesHoyCount}
        programadosActivos={estado.ajustes.programadosActivos} 
        modoPrivacidad={estado.ajustes.modoPrivacidad}
        paletaSobria={estado.ajustes.paletaSobria} 
        mostrarBotonPaletaTopbar={estado.ajustes.mostrarBotonPaletaTopbar}
        authPinActivo={estado.ajustes.authPinActivo} 
        textos={estado.textos}
        editModeTextos={false} 
        onGuardarTexto={noopTexto}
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
        onAbrirProgramados={() => {
          setPendientesVistos(true);
          setModalProgramadosAbierto(true);
        }}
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
        onRefrescarEstado={async () => { await ds.refrescarEstado(); }}
        rangoDesde={ds.rangoDesde} rangoHasta={ds.rangoHasta}
        billeteraRegistroId={ds.billeteraRegistroId} modoSimpleForm={modoSimpleForm}
        focusPing={ds.focusPing} teclaPendiente={teclaPendiente} ultimosCreadosIds={ultimosCreadosIds}
        modoAnalisis={ds.modoAnalisis} manualDesde={ds.manualDesde} manualHasta={ds.manualHasta} manualTipo={ds.manualTipo}
        historialMes={ds.historialMes} historialAnio={ds.historialAnio}
        editModeTextos={false} onGuardarTexto={noopTexto}
        vistaAnalisis={vistaAnalisis}
        onCambiarVista={(v) => { setVistaAnalisis(false); void ds.refrescarEstado({ vista: v }); }}
        onToggleKpiModoGeneral={() => setKpiModoGeneral((v) => !v)}
        onEstablecerBilleteraDefecto={boot.establecerBilleteraDefecto}
        onEstablecerCategoriaDefecto={boot.establecerCategoriaDefecto}
        onNavegarPeriodo={(fecha) => { if (estado.vista === "dia") ds.setDiaSeleccionado(fecha); void ds.refrescarEstado({ fecha }); }}
        onIrHoy={() => { ds.setDiaSeleccionado(estado.hoy_iso); void ds.refrescarEstado({ fecha: estado.hoy_iso }); }}
        onToggleConsolidado={(consolidado) => { ds.setGeneralConsolidado(consolidado); void ds.refrescarEstado({ generalConsolidado: consolidado }); }}
        onCambiarModoClick={ds.setModoClick} onAbrirBuscador={() => setModalBuscadorAbierto(true)}
        onClicDia={async (f) => {
          const completandoRango =
            ds.modoClick === "analizar_dia" && Boolean(ds.primerToque) && !(ds.rangoDesde && ds.rangoHasta);
          await ds.handleClicDia(f);
          if (completandoRango) {
            setVistaAnalisis(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }}
        onClicMesAnual={async (anio, mes) => {
          const completandoRango =
            ds.modoClick === "analizar_dia" && Boolean(ds.primerToque) && !(ds.rangoDesde && ds.rangoHasta);
          await ds.handleClicMesAnual(anio, mes);
          if (completandoRango) {
            setVistaAnalisis(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }}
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
        onPagarMeta={boot.pagarMeta}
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