"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FormularioRegistro from "@/components/FormularioRegistro";
import KpiResumen from "@/components/KpiResumen";
import MovimientosDiaCard from "@/components/MovimientosDiaCard";
import TablaTransacciones from "@/components/TablaTransacciones";
import Topbar from "@/components/Topbar";
import WorkspaceToolbar from "@/components/WorkspaceToolbar";
import PanelAnalisis from "@/components/analisis/PanelAnalisis";
import PanelPresupuestos from "@/components/analisis/PanelPresupuestos";
import CalendarioPanel from "@/components/calendario/CalendarioPanel";
import VistaGeneral from "@/components/calendario/VistaGeneral";
import DashboardModales from "@/components/dashboard/DashboardModales";
import EditModeFloatingBar from "@/components/dashboard/EditModeFloatingBar";
import FlashFloatingStack from "@/components/dashboard/FlashFloatingStack";
import ToastContainer from "@/components/dashboard/ToastContainer";
import { useDashboardActions } from "@/hooks/useDashboardActions";
import { useDashboardHotkeys } from "@/hooks/useDashboardHotkeys";
import { useDashboardState } from "@/hooks/useDashboardState";
import { useEditModeTextos } from "@/hooks/useEditModeTextos";
import type { DashboardEstadoDTO, TransaccionDTO } from "@/types";
import { addDaysISO, addMonthsISO } from "@/lib/format";
import { limitarFechaAnios } from "@/lib/dashboard/periodos";

export default function DashboardClient({
  initialEstado,
}: {
  initialEstado: DashboardEstadoDTO;
}) {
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
  const [ultimoCreadoId, setUltimoCreadoId] = useState<number | null>(null);
  const [kpiModoGeneral, setKpiModoGeneral] = useState(false);
  const [modoEnfoque, setModoEnfoque] = useState(false);
  const [notchLeft, setNotchLeft] = useState<number | null>(null);
  const zenBtnRef = useRef<HTMLButtonElement | null>(null);
  const calPanelRef = useRef<HTMLDivElement | null>(null);
  const [teclaPendiente, setTeclaPendiente] = useState<{ key: string; id: number } | null>(null);

  const consumirTeclaPendiente = useCallback(() => setTeclaPendiente(null), []);
  const { estado } = ds;
  const moneda = estado.perfil_actual.moneda;
  const enVistaTodos = estado.billeteras.length > 0 && estado.billetera_activa_id === null;

  useEffect(() => {
    if (estado.billeteras.length === 0) setModoCombo("perfiles");
  }, [estado.billeteras.length]);

  const actions = useDashboardActions({
    estado,
    notificar: ds.notificar,
    lanzarToastSutil: ds.lanzarToastSutil,
    setDiaSeleccionado: ds.setDiaSeleccionado,
    setModoClick: ds.setModoClick,
    setPrimerToque: ds.setPrimerToque,
    setRangoDesde: ds.setRangoDesde,
    setRangoHasta: ds.setRangoHasta,
    setModoAnalisis: ds.setModoAnalisis,
    setHistorialMes: ds.setHistorialMes,
    setHistorialAnio: ds.setHistorialAnio,
    refrescarEstado: ds.refrescarEstado,
  });

  const algunModalAbierto =
    modalCategoriasAbierto || modalPerfilesAbierto || modalPapeleraAbierto ||
    modalProgramadosAbierto || modalAjustesAbierto || modalBuscadorAbierto ||
    Boolean(txEditando) || ed.editModeTextos;

  useDashboardHotkeys({
    algunModalAbierto,
    vista: estado.vista,
    enVistaTodos,
    onToggleBuscador: useCallback(() => setModalBuscadorAbierto((v) => !v), []),
    onMoverDiaFlecha: ds.handleMoverDiaFlecha,
    onSaltoPeriodo: useCallback(
      (dir) => {
        const base = ds.diaSeleccionado;
        const rawDestino =
          estado.vista === "anual"
            ? addMonthsISO(base, dir * 12)
            : estado.vista === "semana"
            ? addDaysISO(base, dir * 7)
            : estado.vista === "dia"
            ? addDaysISO(base, dir)
            : addMonthsISO(base, dir);
        const destino = limitarFechaAnios(rawDestino, estado.ajustes.limitarAniosCalendario);
        ds.setDiaSeleccionado(destino);
        ds.setFocusPing((p) => p + 1);
        void ds.refrescarEstado({ fecha: destino });
      },
      [ds, estado.ajustes.limitarAniosCalendario, estado.vista]
    ),
    onIrHoy: useCallback(() => {
      ds.setDiaSeleccionado(estado.hoy_iso);
      void ds.refrescarEstado({ fecha: estado.hoy_iso });
    }, [ds, estado.hoy_iso]),
    onTeclaDirecta: useCallback((key: string) => setTeclaPendiente({ key, id: Date.now() }), []),
  });

  useEffect(() => {
    if (!modoEnfoque) return;
    const recalcular = () => {
      if (zenBtnRef.current && calPanelRef.current) {
        const b = zenBtnRef.current.getBoundingClientRect();
        const c = calPanelRef.current.getBoundingClientRect();
        setNotchLeft(Math.round(b.left - c.left - 7));
      }
    };
    recalcular();
    window.addEventListener("resize", recalcular);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !algunModalAbierto) setModoEnfoque(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", recalcular);
      window.removeEventListener("keydown", onEsc);
    };
  }, [modoEnfoque, algunModalAbierto]);

  return (
    <div
      className={
        [
          ed.editModeTextos ? "app-edit-mode-frame" : "",
          estado.ajustes.densidad === "compacta" ? "density-compact" : "",
          estado.ajustes.densidad === "compacta" || modoEnfoque ? "density-compact" : "",
          estado.ajustes.paletaSobria ? "theme-sobrio" : "",
          enVistaTodos ? "is-billetera-todos" : "",
          modoEnfoque ? "is-zen-mode" : "",
          estado.ajustes.paletaSobria ? "theme-sobrio" : "",
          enVistaTodos ? "is-billetera-todos" : "",
        ].filter(Boolean).join(" ") || undefined
      }
    >
      <Topbar
        perfiles={estado.perfiles}
        perfilActual={estado.perfil_actual}
        billeteras={estado.billeteras}
        billeteraActivaId={estado.billetera_activa_id}
        modoCombo={modoCombo}
        modoEnfoque={modoEnfoque}
        zenBtnRef={zenBtnRef}
        modalPerfilesAbierto={modalPerfilesAbierto}
        cantidadPapelera={estado.papelera.length}
        cantidadPendientes={estado.pendientes_programados.length}
        programadosActivos={estado.ajustes.programadosActivos}
        modoPrivacidad={estado.ajustes.modoPrivacidad}
        paletaSobria={estado.ajustes.paletaSobria}
        mostrarBotonPaletaTopbar={estado.ajustes.mostrarBotonPaletaTopbar}
        authPinActivo={estado.ajustes.authPinActivo}
        textos={estado.textos}
        editModeTextos={ed.editModeTextos}
        onGuardarTexto={ed.handleGuardarTexto}
        onTogglePrivacidad={() => void ds.handleActualizarConfig({ modoPrivacidad: !estado.ajustes.modoPrivacidad })}
        onTogglePaletaSobria={() => void ds.handleActualizarConfig({ paletaSobria: !estado.ajustes.paletaSobria })}
        onBloquearPin={async () => {
          await fetch("/api/auth/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bloquear" }) });
          router.refresh();
        }}
        onCambiarPerfil={(id) => void actions.handleCambiarPerfil(id)}
        onCambiarBilletera={(bilId) => void actions.handleCambiarBilletera(bilId)}
        onClicIconoCombo={() => setModalPerfilesAbierto((v) => !v)}
        onContextMenuIconoCombo={(e) => {
          e.preventDefault();
          if (estado.billeteras.length === 0) {
            setModoCombo("billeteras");
            setModalPerfilesAbierto(true);
          } else {
            setModoCombo((m) => (m === "billeteras" ? "perfiles" : "billeteras"));
          }
        }}
        onAbrirCategorias={() => setModalCategoriasAbierto(true)}
        onAbrirPapelera={() => setModalPapeleraAbierto(true)}
        onAbrirProgramados={() => setModalProgramadosAbierto(true)}
        onAbrirAjustes={() => setModalAjustesAbierto(true)}
        onResetInicio={() => void actions.handleResetInicio()}
        onToggleModoEnfoque={() => { if (estado.vista === "general") void ds.refrescarEstado({ vista: "mensual" }); setModoEnfoque((v) => !v); }}
      />

      <FlashFloatingStack flashes={ds.flashes} onCerrar={ds.cerrarFlash} />

      <main className="page-container">

        {!modoEnfoque && (

        <WorkspaceToolbar
          vista={estado.vista}
          tituloPeriodo={estado.titulo_periodo}
          fechaAnterior={estado.fecha_anterior}
          fechaSiguiente={estado.fecha_siguiente}
          kpiModoGeneral={kpiModoGeneral}
          vistaSemanalActiva={estado.ajustes.vistaSemanal}
          onCambiarVista={(v) => void ds.refrescarEstado({ vista: v })}
          onToggleKpiModoGeneral={() => setKpiModoGeneral((v) => !v)}
          onNavegarPeriodo={(fecha) => {
            if (estado.vista === "dia") ds.setDiaSeleccionado(fecha);
            void ds.refrescarEstado({ fecha });
          }}
          onIrHoy={() => {
            ds.setDiaSeleccionado(estado.hoy_iso);
            void ds.refrescarEstado({ fecha: estado.hoy_iso });
          }}
        />
        )}

        {!modoEnfoque && (
        <KpiResumen
          tituloPeriodo={kpiModoGeneral && estado.kpi_general ? "Histórico General" : estado.titulo_periodo}
          moneda={moneda}
          totalIngresos={kpiModoGeneral && estado.kpi_general ? estado.kpi_general.total_ingresos : estado.total_ingresos}
          totalEgresos={kpiModoGeneral && estado.kpi_general ? estado.kpi_general.total_egresos : estado.total_egresos}
          balanceNeto={kpiModoGeneral && estado.kpi_general ? estado.kpi_general.balance_neto : estado.balance_neto}
          comparativaKpi={estado.comparativa_kpi}
          topEgresoKpi={kpiModoGeneral && estado.kpi_general ? estado.kpi_general.top_egreso_kpi : estado.top_egreso_kpi}
          mostrarComparativa={estado.ajustes.comparativasKpi}
          mostrarTopEgreso={estado.ajustes.kpiTopEgreso}
          vista={estado.vista}
          resplandorActivo={estado.ajustes.kpiResplandorVistas}
          kpiModoGeneral={kpiModoGeneral}
          modoPrivacidad={estado.ajustes.modoPrivacidad}
          textos={estado.textos}
          editModeTextos={ed.editModeTextos}
          onGuardarTexto={ed.handleGuardarTexto}
        />
        )}

        {estado.vista === "general" && estado.datos_general ? (
          <VistaGeneral
            datos={estado.datos_general}
            ajustes={estado.ajustes}
            textos={estado.textos}
            editModeTextos={ed.editModeTextos}
            onGuardarTexto={ed.handleGuardarTexto}
            onToggleConsolidado={(consolidado) => {
              ds.setGeneralConsolidado(consolidado);
              void ds.refrescarEstado({ generalConsolidado: consolidado });
            }}
          />
        ) : (
          <section className="main-grid" id="calendario">
            <CalendarioPanel
              vista={estado.vista}
              fechaRef={estado.fecha_ref}
              tituloPeriodo={estado.titulo_periodo}
              moneda={moneda}
              onIrHoy={() => {
                ds.setDiaSeleccionado(estado.hoy_iso);
                void ds.refrescarEstado({ fecha: estado.hoy_iso });
              }}
              diaSeleccionado={ds.diaSeleccionado}
              modoClick={ds.modoClick}
              modoEnfoque={modoEnfoque}
              notchLeft={notchLeft}
              panelRef={calPanelRef}
              rangoDesde={ds.rangoDesde}
              rangoHasta={ds.rangoHasta}
              semanasCalendario={estado.semanas_calendario}
              diasSemanaVista={estado.dias_semana_vista}
              mesesAnual={estado.meses_anual}
              transaccionesDia={estado.transacciones_dia}
              categorias={estado.categorias}
              alertaTopeDiario={estado.ajustes.alertaTopeDiario}
              modoPrivacidad={estado.ajustes.modoPrivacidad}
              textos={estado.textos}
              editModeTextos={ed.editModeTextos}
              fechaAnterior={estado.fecha_anterior}
              fechaSiguiente={estado.fecha_siguiente}
              onNavegarPeriodo={(fecha) => {
                if (estado.vista === "dia") ds.setDiaSeleccionado(fecha);
                void ds.refrescarEstado({ fecha });
              }}
              onGuardarTexto={ed.handleGuardarTexto}
              onCambiarModoClick={ds.setModoClick}
              onAbrirBuscadorMagico={() => setModalBuscadorAbierto(true)}
              onClicDia={(f) => void ds.handleClicDia(f)}
              onClicMesAnual={(anio, mes) => void ds.handleClicMesAnual(anio, mes)}
              onVolverAlMes={() => { ds.setModoAnalisis("auto"); void ds.refrescarEstado({ vista: "mensual", analisisModo: "auto" }); }}
              onEditarTx={(tx) => setTxEditando(tx)}
              onEliminarTx={actions.handleEliminarTx}
            />

            <div className="sidebar-stack">
              {!enVistaTodos && (
                <FormularioRegistro
                  moneda={moneda}
                  billeteras={estado.billeteras}
                  billeteraId={ds.billeteraRegistroId}
                  categoriasEgreso={estado.categorias_egreso}
                  categoriasIngreso={estado.categorias_ingreso}
                  categoriaPredeterminada={estado.ajustes.categoriaPredeterminada}
                  barraPreviewRegistro={estado.ajustes.barraPreviewRegistro}
                  limitarAnios={estado.ajustes.limitarAniosCalendario}
                  fechaSeleccionada={ds.diaSeleccionado}
                  hoyIso={estado.hoy_iso}
                  animacionDescripcion={estado.ajustes.animacionDescripcionAtajo}
                  focusPing={ds.focusPing}
                  teclaPendiente={teclaPendiente}
                  textos={estado.textos}
                  editModeTextos={ed.editModeTextos}
                  onConsumirTeclaPendiente={consumirTeclaPendiente}
                  onGuardarTexto={ed.handleGuardarTexto}
                  onCambiarFechaSeleccionada={ds.setDiaSeleccionado}
                  onMoverDiaFlecha={ds.handleMoverDiaFlecha}
                  onRotarBilletera={(delta) => {
                    if (estado.billeteras.length === 0) return;
                    const idx = estado.billeteras.findIndex((b) => b.id === ds.billeteraRegistroId);
                    const next = estado.billeteras[(Math.max(0, idx) + delta + estado.billeteras.length) % estado.billeteras.length];
                    ds.setBilleteraRegistroId(next.id);
                    setModoCombo("billeteras");
                    void actions.handleCambiarBilletera(next.id);
                    ds.lanzarToastSutil(`${next.icono} ${next.nombre} · Perfil: ${estado.perfil_actual.nombre}`);
                  }}
                  onModoSimpleChange={setModoSimpleForm}                  
                  onRegistrarExito={async (fechaTx, creadoId) => {
                    ds.setDiaSeleccionado(fechaTx);
                    if (creadoId) {
                      setUltimoCreadoId(creadoId);
                      setTimeout(() => setUltimoCreadoId((prev) => (prev === creadoId ? null : prev)), 4500);
                    }
                    const nuevoEstado = await ds.refrescarEstado({ vista: estado.vista, fecha: fechaTx });
                    actions.verificarAlertaTope(nuevoEstado, fechaTx);
                  }}
                  onNotificar={ds.notificar}
                  onToastSutil={ds.lanzarToastSutil}
                />
              )}

              {estado.ajustes.mostrarMovimientosDia && (
                <MovimientosDiaCard
                  fechaDia={ds.diaSeleccionado}
                  ultimoCreadoId={ultimoCreadoId}
                  movimientosPeriodo={estado.movimientos_periodo}
                  categorias={estado.categorias}
                  moneda={moneda}
                  alturaCompleta={enVistaTodos}
                  expandido={modoSimpleForm || enVistaTodos}
                  modoPrivacidad={estado.ajustes.modoPrivacidad}
                  onEditarTx={(tx) => setTxEditando(tx)}
                  onEliminarTx={actions.handleEliminarTx}
                />
              )}
            </div>
          </section>
        )}

        {!modoEnfoque && (
        <PanelAnalisis
          analisis={estado.analisis}
          moneda={moneda}
          categorias={estado.categorias}
          modoAnalisis={ds.modoAnalisis}
          mostrarComparativa={estado.ajustes.analisisMostrarComparativa}
          manualDesde={ds.manualDesde}
          manualHasta={ds.manualHasta}
          manualTipo={ds.manualTipo}
          modoPrivacidad={estado.ajustes.modoPrivacidad}
          paletaSobria={estado.ajustes.paletaSobria}
          textos={estado.textos}
          editModeTextos={ed.editModeTextos}
          onGuardarTexto={ed.handleGuardarTexto}
          onCambiarModoAnalisis={ds.setModoAnalisis}
          onAplicarManual={async (desde, hasta, tipo) => {
            const dMin = desde <= hasta ? desde : hasta;
            const dMax = desde <= hasta ? hasta : desde;
            ds.setPrimerToque(null); ds.setModoAnalisis("manual"); ds.setManualDesde(dMin); ds.setManualHasta(dMax); ds.setManualTipo(tipo); ds.setRangoDesde(dMin); ds.setRangoHasta(dMax);
            await ds.refrescarEstado({ analisisModo: "manual", analisisDesde: dMin, analisisHasta: dMax, analisisTipo: tipo });
          }}
          onResetearAutomatico={async () => {
            ds.setPrimerToque(null); ds.setModoAnalisis("auto"); ds.setRangoDesde(null); ds.setRangoHasta(null);
            await ds.refrescarEstado({ analisisModo: "auto" });
          }}
        />
        )}

        {estado.ajustes.presupuestosActivos && (
          <>
            {!modoEnfoque && (
            <PanelPresupuestos
              presupuestos={estado.presupuestos}
              categoriasEgreso={estado.categorias_egreso}
              moneda={moneda}
              fechaRef={estado.fecha_ref}
              modoPresupuesto={estado.ajustes.modoPresupuesto}
              modoPrivacidad={estado.ajustes.modoPrivacidad}
              onActualizado={async () => { await ds.refrescarEstado(); }}
              onNotificar={ds.notificar}
            />
            )}
          </>
        )}
        {!modoEnfoque && (
        <TablaTransacciones
          initialItems={estado.transacciones_historial}
          tituloPeriodo={estado.titulo_periodo}
          hoyAnio={estado.hoy_iso.slice(0, 4)}
          mesPeriodoActivo={estado.fecha_ref.slice(5, 7)}
          anioPeriodoActivo={estado.fecha_ref.slice(0, 4)}
          moneda={moneda}
          todasCategorias={estado.categorias}
          billeteras={estado.billeteras}
          filtroMes={ds.historialMes}
          filtroAnio={ds.historialAnio}
          sinLimiteHistorial={estado.ajustes.sinLimiteHistorial}
          modoPrivacidad={estado.ajustes.modoPrivacidad}
          textos={estado.textos}
          editModeTextos={ed.editModeTextos}
          onGuardarTexto={ed.handleGuardarTexto}
          onCambiarFiltros={ds.handleCambiarFiltrosHistorial}
          onEditarTx={(tx) => setTxEditando(tx)}
          onEliminarTx={actions.handleEliminarTx}
        />
        )}
      </main>

      <EditModeFloatingBar visible={ed.editModeTextos} puedeDeshacer={ed.puedeDeshacer} puedeRehacer={ed.puedeRehacer} onDeshacer={ed.handleDeshacerTexto} onRehacer={ed.handleRehacerTexto} onRestablecer={ed.handleRestablecerTextos} onSalir={() => ed.setEditModeTextos(false)} />
      <ToastContainer toasts={ds.bottomToasts} />

      <DashboardModales
        estado={estado}
        modalCategoriasAbierto={modalCategoriasAbierto}
        modalPerfilesAbierto={modalPerfilesAbierto}
        modalPapeleraAbierto={modalPapeleraAbierto}
        modalProgramadosAbierto={modalProgramadosAbierto}
        modalAjustesAbierto={modalAjustesAbierto}
        modalBuscadorAbierto={modalBuscadorAbierto}
        txEditando={txEditando}
        modoComboModal={modoCombo}
        editModeTextos={ed.editModeTextos}
        onCerrarCategorias={() => setModalCategoriasAbierto(false)}
        onCerrarPerfiles={(modoFinal) => {
          setModalPerfilesAbierto(false);
          setModoCombo(modoFinal === "billeteras" && estado.billeteras.length > 0 ? "billeteras" : "perfiles");
        }}
        onCerrarPapelera={() => setModalPapeleraAbierto(false)}
        onCerrarProgramados={() => setModalProgramadosAbierto(false)}
        onCerrarAjustes={() => setModalAjustesAbierto(false)}
        onCerrarBuscador={() => setModalBuscadorAbierto(false)}
        onCerrarEditarTx={() => setTxEditando(null)}
        onEditarTx={(tx) => setTxEditando(tx)}
        onToggleEditModeTextos={() => ed.setEditModeTextos((v) => !v)}
        onRestablecerTextos={ed.handleRestablecerTextos}
        onActualizarConfig={ds.handleActualizarConfig}
        onRefrescar={async () => { await ds.refrescarEstado(); }}
        onSaltoMagico={(fechaIso, vistaDestino) => void ds.handleSaltoMagico(fechaIso, vistaDestino)}
        onNotificar={ds.notificar}
        onToastSutil={ds.lanzarToastSutil}
      />
    </div>
  );
}