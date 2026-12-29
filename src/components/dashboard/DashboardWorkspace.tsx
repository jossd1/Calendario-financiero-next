"use client";

import FormularioRegistro from "@/components/FormularioRegistro";
import KpiResumen from "@/components/KpiResumen";
import MovimientosDiaCard from "@/components/MovimientosDiaCard";
import TablaTransacciones from "@/components/TablaTransacciones";
import WorkspaceToolbar from "@/components/WorkspaceToolbar";
import PanelAnalisis from "@/components/analisis/PanelAnalisis";
import PanelPresupuestos from "@/components/analisis/PanelPresupuestos";
import CalendarioPanel from "@/components/calendario/CalendarioPanel";
import VistaGeneral from "@/components/calendario/VistaGeneral";
import type { DashboardEstadoDTO, ModoAnalisis, ModoCalendarioClick, TransaccionDTO, VistaCalendario } from "@/types";

interface DashboardWorkspaceProps {
  estado: DashboardEstadoDTO;
  modoEnfoque: boolean;
  enVistaTodos: boolean;
  kpiModoGeneral: boolean;
  notchLeft: number | null;
  calPanelRef: React.RefObject<HTMLDivElement | null>;
  diaSeleccionado: string;
  modoClick: ModoCalendarioClick;
  rangoDesde: string | null;
  rangoHasta: string | null;
  onRefrescarEstado?: () => Promise<void>;
  billeteraRegistroId: number | null;
  modoSimpleForm: boolean;
  vistaAnalisis?: boolean;
  focusPing: number;
  teclaPendiente: { key: string; id: number } | null;
  ultimosCreadosIds: number[];
  modoAnalisis: ModoAnalisis;
  manualDesde: string;
  manualHasta: string;
  manualTipo: "todos" | "ingreso" | "egreso";
  historialMes: string;
  historialAnio: string;
  editModeTextos: boolean;
  onAbrirMetas?: () => void;
  onPagarMeta?: (meta: import("@/types").MetaDeudaDTO) => Promise<void>;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
  onEstablecerBilleteraDefecto: (bil: import("@/types").BilleteraDTO) => void;
  onEstablecerCategoriaDefecto: (cat: import("@/types").CategoriaDTO) => Promise<void>;
  onGuardarTexto: (clave: string, valor: string) => void;
  onCambiarVista: (v: VistaCalendario) => void;
  onToggleKpiModoGeneral: () => void;
  onNavegarPeriodo: (fecha: string) => void;
  onIrHoy: () => void;
  onToggleConsolidado: (consolidado: boolean) => void;
  onCambiarModoClick: (m: ModoCalendarioClick) => void;
  onAbrirBuscador: () => void;
  onClicDia: (f: string) => void;
  onClicMesAnual: (anio: number, mes: number) => void;
  onVolverAlMes: () => void;
  onEditarTx: (tx: TransaccionDTO) => void;
  onEliminarTx: (txId: number) => Promise<void>;
  onConsumirTeclaPendiente: () => void;
  onCambiarFechaSeleccionada: (f: string) => void;
  onMoverDiaFlecha: (delta: number) => void;
  onRotarBilletera: (delta: number) => void;
  onModoSimpleChange: (activo: boolean) => void;
  onRegistrarExito: (fechaTx: string, creadoId?: number) => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
  onToastSutil: (texto: string) => void;
  onCambiarModoAnalisis: (m: ModoAnalisis) => void;
  onAplicarManual: (desde: string, hasta: string, tipo: "todos" | "ingreso" | "egreso") => Promise<void>;
  onResetearAutomatico: () => Promise<void>;
  onRefrescarPresupuestos: () => Promise<void>;
  onCambiarFiltrosHistorial: (f: { mes: string; anio: string }) => Promise<void>;
}

export default function DashboardWorkspace(p: DashboardWorkspaceProps) {
  const { estado, modoEnfoque, enVistaTodos, kpiModoGeneral } = p;
  const moneda = estado.perfil_actual.moneda;

  const etiquetaContextoGeneral = enVistaTodos ? (
    <div className="period-badge-todos-special">
      <span className="todos-icon">🌐</span>
      <span className="todos-title">Todos</span>
      <span className="todos-meta">{estado.perfil_actual.nombre}</span>
    </div>
  ) : (() => {
    const bil = estado.billeteras.find((b) => b.id === estado.billetera_activa_id);
    return (
      <div className="period-badge-inline">
        {bil ? `${bil.icono} ${bil.nombre} | ${estado.perfil_actual.nombre}` : `👤 ${estado.perfil_actual.nombre}`}
      </div>
    );
  })();

  return (
    <main className="page-container">
      {!modoEnfoque && (
        <>
          {!p.vistaAnalisis && (
            <WorkspaceToolbar
              vista={estado.vista}
              tituloPeriodo={estado.titulo_periodo}
              fechaAnterior={estado.fecha_anterior}
              fechaSiguiente={estado.fecha_siguiente}
              kpiModoGeneral={kpiModoGeneral}
              vistaSemanalActiva={estado.ajustes.vistaSemanal}
              onCambiarVista={p.onCambiarVista}
              onToggleKpiModoGeneral={p.onToggleKpiModoGeneral}
              onNavegarPeriodo={p.onNavegarPeriodo}
              onIrHoy={p.onIrHoy}
              etiquetaContextoGeneral={etiquetaContextoGeneral}
            />
          )}
          <KpiResumen
            tituloPeriodo={kpiModoGeneral && estado.kpi_general ? "Histórico General" : estado.titulo_periodo}
            moneda={moneda}
            esMesActual={estado.vista === "mensual" && estado.fecha_ref.slice(0, 7) === estado.hoy_iso.slice(0, 7)}
            balanceNetoGeneral={estado.balance_neto_general ?? estado.balance_neto}
            metasDeudas={estado.metas_deudas ?? []}
            onAbrirMetas={p.onAbrirMetas}
            onRefrescarEstado={p.onRefrescarEstado}
            onPagarMeta={p.onPagarMeta}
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
            editModeTextos={p.editModeTextos}
            onGuardarTexto={p.onGuardarTexto}
          />
        </>
      )}

      {p.vistaAnalisis && !modoEnfoque ? (
        <PanelAnalisis
          analisis={estado.analisis}
          moneda={moneda}
          categorias={estado.categorias}
          modoAnalisis={p.modoAnalisis}
          manualDesde={p.manualDesde}
          manualHasta={p.manualHasta}
          manualTipo={p.manualTipo}
          mostrarComparativa={true}
          modoPrivacidad={estado.ajustes.modoPrivacidad}
          paletaSobria={estado.ajustes.paletaSobria}
          textos={estado.textos}
          editModeTextos={p.editModeTextos}
          onGuardarTexto={p.onGuardarTexto}
          onCambiarModoAnalisis={p.onCambiarModoAnalisis}
          onAplicarManual={p.onAplicarManual}
          onResetearAutomatico={p.onResetearAutomatico}
        />
      ) : (
        <>
          {estado.vista === "general" && estado.datos_general ? (
            <VistaGeneral
              datos={estado.datos_general}
              ajustes={estado.ajustes}
              textos={estado.textos}
              editModeTextos={p.editModeTextos}
              onGuardarTexto={p.onGuardarTexto}
              onToggleConsolidado={p.onToggleConsolidado}
            />
          ) : (
            <section className="main-grid" id="calendario">
              <CalendarioPanel
                vista={estado.vista}
                fechaRef={estado.fecha_ref}
                tituloPeriodo={estado.titulo_periodo}
                moneda={moneda}
                onIrHoy={p.onIrHoy}
                diaSeleccionado={p.diaSeleccionado}
                modoClick={p.modoClick}
                modoEnfoque={modoEnfoque}
                notchLeft={p.notchLeft}
                panelRef={p.calPanelRef}
                rangoDesde={p.rangoDesde}
                rangoHasta={p.rangoHasta}
                onMarcarPagado={p.onMarcarPagado}
                semanasCalendario={estado.semanas_calendario}
                diasSemanaVista={estado.dias_semana_vista}
                mesesAnual={estado.meses_anual}
                transaccionesDia={estado.transacciones_dia}
                categorias={estado.categorias}
                alertaTopeDiario={estado.ajustes.alertaTopeDiario}
                modoPrivacidad={estado.ajustes.modoPrivacidad}
                textos={estado.textos}
                editModeTextos={p.editModeTextos}
                fechaAnterior={estado.fecha_anterior}
                fechaSiguiente={estado.fecha_siguiente}
                onNavegarPeriodo={p.onNavegarPeriodo}
                onGuardarTexto={p.onGuardarTexto}
                onCambiarModoClick={p.onCambiarModoClick}
                onAbrirBuscadorMagico={p.onAbrirBuscador}
                onClicDia={p.onClicDia}
                onClicMesAnual={p.onClicMesAnual}
                onVolverAlMes={p.onVolverAlMes}
                onEditarTx={p.onEditarTx}
                onEliminarTx={p.onEliminarTx}
              />

              <div className="sidebar-stack">
                <FormularioRegistro
                  moneda={moneda}
                  billeteras={estado.billeteras}
                  billeteraId={p.billeteraRegistroId}
                  enVistaTodos={enVistaTodos}
                  categoriasEgreso={estado.categorias_egreso}
                  categoriasIngreso={estado.categorias_ingreso}
                  categoriaPredeterminada={
                    estado.ajustes.categoriasPredeterminadasPorPerfil?.[estado.perfil_actual.id] ??
                    estado.ajustes.categoriaPredeterminada
                  }
                  onEstablecerBilleteraDefecto={p.onEstablecerBilleteraDefecto}
                  onEstablecerCategoriaDefecto={p.onEstablecerCategoriaDefecto}
                  barraPreviewRegistro={estado.ajustes.barraPreviewRegistro}
                  limitarAnios={estado.ajustes.limitarAniosCalendario}
                  fechaSeleccionada={p.diaSeleccionado}
                  hoyIso={estado.hoy_iso}
                  animacionDescripcion={estado.ajustes.animacionDescripcionAtajo}
                  focusPing={p.focusPing}
                  teclaPendiente={p.teclaPendiente}
                  textos={estado.textos}
                  editModeTextos={p.editModeTextos}
                  onConsumirTeclaPendiente={p.onConsumirTeclaPendiente}
                  onGuardarTexto={p.onGuardarTexto}
                  onCambiarFechaSeleccionada={p.onCambiarFechaSeleccionada}
                  onMoverDiaFlecha={p.onMoverDiaFlecha}
                  onRotarBilletera={p.onRotarBilletera}
                  onModoSimpleChange={p.onModoSimpleChange}
                  onRegistrarExito={p.onRegistrarExito}
                  onNotificar={p.onNotificar}
                  onToastSutil={p.onToastSutil}
                />

                {estado.ajustes.mostrarMovimientosDia && (
                  <MovimientosDiaCard
                    fechaDia={p.diaSeleccionado}
                    ultimosCreadosIds={p.ultimosCreadosIds}
                    movimientosPeriodo={estado.movimientos_periodo}
                    categorias={estado.categorias}
                    moneda={moneda}
                    onMarcarPagado={p.onMarcarPagado}
                    alturaCompleta={false}
                    expandido={p.modoSimpleForm}
                    modoPrivacidad={estado.ajustes.modoPrivacidad}
                    onEditarTx={p.onEditarTx}
                    onEliminarTx={p.onEliminarTx}
                  />
                )}
              </div>
            </section>
          )}

          {!modoEnfoque && estado.ajustes.presupuestosActivos && (
            <PanelPresupuestos
              presupuestos={estado.presupuestos}
              categoriasEgreso={estado.categorias_egreso}
              moneda={moneda}
              fechaRef={estado.fecha_ref}
              modoPresupuesto={estado.ajustes.modoPresupuesto}
              modoPrivacidad={estado.ajustes.modoPrivacidad}
              onActualizado={p.onRefrescarPresupuestos}
              onNotificar={p.onNotificar}
            />
          )}

          {!modoEnfoque && estado.vista !== "general" && (
            <TablaTransacciones
              initialItems={estado.transacciones_historial}
              tituloPeriodo={estado.titulo_periodo}
              hoyAnio={estado.hoy_iso.slice(0, 4)}
              mesPeriodoActivo={estado.fecha_ref.slice(5, 7)}
              anioPeriodoActivo={estado.fecha_ref.slice(0, 4)}
              moneda={moneda}
              onMarcarPagado={p.onMarcarPagado}
              todasCategorias={estado.categorias}
              billeteras={estado.billeteras}
              filtroMes={p.historialMes}
              filtroAnio={p.historialAnio}
              sinLimiteHistorial={estado.ajustes.sinLimiteHistorial}
              modoPrivacidad={estado.ajustes.modoPrivacidad}
              textos={estado.textos}
              editModeTextos={p.editModeTextos}
              onGuardarTexto={p.onGuardarTexto}
              onCambiarFiltros={p.onCambiarFiltrosHistorial}
              onEditarTx={p.onEditarTx}
              onEliminarTx={p.onEliminarTx}
            />
          )}
        </>
      )}
    </main>
  );
}