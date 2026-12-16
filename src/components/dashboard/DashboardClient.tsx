"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Topbar from "@/components/Topbar";
import DashboardModales from "@/components/dashboard/DashboardModales";
import DashboardWorkspace from "@/components/dashboard/DashboardWorkspace";
import EditModeFloatingBar from "@/components/dashboard/EditModeFloatingBar";
import FlashFloatingStack from "@/components/dashboard/FlashFloatingStack";
import ToastContainer from "@/components/dashboard/ToastContainer";
import { useDashboardActions } from "@/hooks/useDashboardActions";
import { useDashboardHotkeys } from "@/hooks/useDashboardHotkeys";
import { useDashboardState } from "@/hooks/useDashboardState";
import { useEditModeTextos } from "@/hooks/useEditModeTextos";
import { useModoEnfoque } from "@/hooks/useModoEnfoque";
import { limitarFechaAnios } from "@/lib/dashboard/periodos";
import { addDaysISO, addMonthsISO } from "@/lib/format";
import type { DashboardEstadoDTO, TransaccionDTO } from "@/types";

export default function DashboardClient({ initialEstado }: { initialEstado: DashboardEstadoDTO }) {
  const router = useRouter();
  const ds = useDashboardState(initialEstado);
  const ed = useEditModeTextos({
    textos: ds.estado.textos,
    onActualizarTextosEnEstado: ds.actualizarTextosLocal,
    onNotificar: ds.notificar,
    onToastSutil: ds.lanzarToastSutil,
  });

  const [modalCategoriasAbierto, setModalCategoriasAbierto] = useState(false);
  const [modalPerfilesAbierto, setModalPerfilesAbierto] = useState(false);
  const [modalPapeleraAbierto, setModalPapeleraAbierto] = useState(false);
  const [modalProgramadosAbierto, setModalProgramadosAbierto] = useState(false);
  const [modalAjustesAbierto, setModalAjustesAbierto] = useState(false);
  const [modalBuscadorAbierto, setModalBuscadorAbierto] = useState(false);
  const [txEditando, setTxEditando] = useState<TransaccionDTO | null>(null);
  const [modoCombo, setModoCombo] = useState<"perfiles" | "billeteras">("perfiles");
  const [modoSimpleForm, setModoSimpleForm] = useState(true);
  const [ultimosCreadosIds, setUltimosCreadosIds] = useState<number[]>([]);
  const [kpiModoGeneral, setKpiModoGeneral] = useState(false);
  const [teclaPendiente, setTeclaPendiente] = useState<{ key: string; id: number } | null>(null);

  const consumirTeclaPendiente = useCallback(() => setTeclaPendiente(null), []);
  const { estado } = ds;
  const enVistaTodos = Boolean(estado.billeteras && estado.billeteras.length > 0) && !estado.billetera_activa_id;

  useEffect(() => {
    if (estado.billeteras.length === 0) setModoCombo("perfiles");
  }, [estado.billeteras.length]);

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
    Boolean(txEditando) || ed.editModeTextos;

  const zen = useModoEnfoque({
    algunModalAbierto,
    vista: estado.vista,
    onSalirVistaGeneral: useCallback(() => { void ds.refrescarEstado({ vista: "mensual" }); }, [ds]),
  });

  useDashboardHotkeys({
    algunModalAbierto, vista: estado.vista, enVistaTodos,
    onToggleBuscador: useCallback(() => setModalBuscadorAbierto((v) => !v), []),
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
        ed.editModeTextos ? "app-edit-mode-frame" : "",
        estado.ajustes.densidad === "compacta" ? "density-compact" : "",
        estado.ajustes.paletaSobria ? "theme-sobrio" : "",
        enVistaTodos ? "is-billetera-todos" : "",
        zen.modoEnfoque ? "is-zen-mode" : "",
      ].filter(Boolean).join(" ") || undefined}
    >
      <Topbar
        perfiles={estado.perfiles} perfilActual={estado.perfil_actual}
        billeteras={estado.billeteras} billeteraActivaId={estado.billetera_activa_id}
        modoCombo={modoCombo} modoEnfoque={zen.modoEnfoque} zenBtnRef={zen.zenBtnRef}
        vistaActual={estado.vista} vistaSemanalActiva={estado.ajustes.vistaSemanal}
        onCambiarVista={(v) => void ds.refrescarEstado({ vista: v })}
        modalPerfilesAbierto={modalPerfilesAbierto}
        cantidadPapelera={estado.papelera.length} cantidadPendientes={estado.pendientes_programados.length}
        programadosActivos={estado.ajustes.programadosActivos} modoPrivacidad={estado.ajustes.modoPrivacidad}
        paletaSobria={estado.ajustes.paletaSobria} mostrarBotonPaletaTopbar={estado.ajustes.mostrarBotonPaletaTopbar}
        authPinActivo={estado.ajustes.authPinActivo} textos={estado.textos}
        editModeTextos={ed.editModeTextos} onGuardarTexto={ed.handleGuardarTexto}
        onTogglePrivacidad={() => void ds.handleActualizarConfig({ modoPrivacidad: !estado.ajustes.modoPrivacidad })}
        onTogglePaletaSobria={() => void ds.handleActualizarConfig({ paletaSobria: !estado.ajustes.paletaSobria })}
        onBloquearPin={async () => { await fetch("/api/auth/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bloquear" }) }); router.refresh(); }}
        onCambiarPerfil={(id) => void actions.handleCambiarPerfil(id)}
        onCambiarBilletera={(bilId) => void actions.handleCambiarBilletera(bilId)}
        onClicIconoCombo={() => setModalPerfilesAbierto((v) => !v)}
        onContextMenuIconoCombo={(e) => {
          e.preventDefault();
          if (estado.billeteras.length === 0) { setModoCombo("billeteras"); setModalPerfilesAbierto(true); }
          else setModoCombo((m) => (m === "billeteras" ? "perfiles" : "billeteras"));
        }}
        onAbrirCategorias={() => setModalCategoriasAbierto(true)}
        onAbrirPapelera={() => setModalPapeleraAbierto(true)}
        onAbrirProgramados={() => setModalProgramadosAbierto(true)}
        onAbrirAjustes={() => setModalAjustesAbierto(true)}
        onResetInicio={() => void actions.handleResetInicio()}
        onToggleModoEnfoque={zen.toggleModoEnfoque}
      />

      <FlashFloatingStack flashes={ds.flashes} onCerrar={ds.cerrarFlash} />

      <DashboardWorkspace
        estado={estado} modoEnfoque={zen.modoEnfoque} enVistaTodos={enVistaTodos}
        kpiModoGeneral={kpiModoGeneral} notchLeft={zen.notchLeft} calPanelRef={zen.calPanelRef}
        diaSeleccionado={ds.diaSeleccionado} modoClick={ds.modoClick}
        rangoDesde={ds.rangoDesde} rangoHasta={ds.rangoHasta}
        billeteraRegistroId={ds.billeteraRegistroId} modoSimpleForm={modoSimpleForm}
        focusPing={ds.focusPing} teclaPendiente={teclaPendiente} ultimosCreadosIds={ultimosCreadosIds}
        modoAnalisis={ds.modoAnalisis} manualDesde={ds.manualDesde} manualHasta={ds.manualHasta} manualTipo={ds.manualTipo}
        historialMes={ds.historialMes} historialAnio={ds.historialAnio}
        editModeTextos={ed.editModeTextos} onGuardarTexto={ed.handleGuardarTexto}
        onCambiarVista={(v) => void ds.refrescarEstado({ vista: v })}
        onToggleKpiModoGeneral={() => setKpiModoGeneral((v) => !v)}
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
      />

      <EditModeFloatingBar visible={ed.editModeTextos} puedeDeshacer={ed.puedeDeshacer} puedeRehacer={ed.puedeRehacer} onDeshacer={ed.handleDeshacerTexto} onRehacer={ed.handleRehacerTexto} onRestablecer={ed.handleRestablecerTextos} onSalir={() => ed.setEditModeTextos(false)} />
      <ToastContainer toasts={ds.bottomToasts} />

      <DashboardModales
        estado={estado} modalCategoriasAbierto={modalCategoriasAbierto} modalPerfilesAbierto={modalPerfilesAbierto}
        modalPapeleraAbierto={modalPapeleraAbierto} modalProgramadosAbierto={modalProgramadosAbierto}
        modalAjustesAbierto={modalAjustesAbierto} modalBuscadorAbierto={modalBuscadorAbierto}
        txEditando={txEditando} modoComboModal={modoCombo} editModeTextos={ed.editModeTextos}
        onCerrarCategorias={() => setModalCategoriasAbierto(false)}
        onCerrarPerfiles={(modoFinal) => { setModalPerfilesAbierto(false); setModoCombo(modoFinal === "billeteras" && estado.billeteras.length > 0 ? "billeteras" : "perfiles"); }}
        onCerrarPapelera={() => setModalPapeleraAbierto(false)} onCerrarProgramados={() => setModalProgramadosAbierto(false)}
        onCerrarAjustes={() => setModalAjustesAbierto(false)} onCerrarBuscador={() => setModalBuscadorAbierto(false)}
        onCerrarEditarTx={() => setTxEditando(null)} onEditarTx={(tx) => setTxEditando(tx)}
        onToggleEditModeTextos={() => ed.setEditModeTextos((v) => !v)} onRestablecerTextos={ed.handleRestablecerTextos}
        onActualizarConfig={ds.handleActualizarConfig} onRefrescar={async () => { await ds.refrescarEstado(); }}
        onSaltoMagico={(fechaIso, vistaDestino) => void ds.handleSaltoMagico(fechaIso, vistaDestino)}
        onNotificar={ds.notificar} onToastSutil={ds.lanzarToastSutil}
      />
    </div>
  );
}