import { and, sql, between, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { transacciones } from "@/db/schema";
import { obtenerAjustesApp } from "@/lib/ajustes";
import {
  calcularTopEgresoKpi,
  compilarAnalisis,
} from "@/lib/dashboard/analisis";
import {
  construirCalendarioMensual,
  construirVistaAnual,
  construirVistaSemanal,
} from "@/lib/dashboard/calendario";
import { compilarDatosGenerales } from "@/lib/dashboard/general";
import {
  mapearTransaccion,
  obtenerHistorialYPapelera,
} from "@/lib/dashboard/historial";
import {
  calcularNavegacionPeriodo,
  calcularRangoPeriodo,
  calcularRangoPeriodoAnterior,
  limitarFechaAnios,
} from "@/lib/dashboard/periodos";
import { compilarPresupuestos } from "@/lib/dashboard/presupuestos";
import {
  addDaysISO,
  daysInMonth,
  esFechaISOValida,
  formatearFechaDMY,
  obtenerHoyPeruISO,
  parseIsoDateParts,
} from "@/lib/format";
import { formatoMoneda, obtenerMonedaInfo } from "@/lib/monedas";
import { obtenerCategoriasPerfil, obtenerPerfilActivo } from "@/lib/perfil";
import { obtenerBilleterasPerfil } from "@/lib/billeteras";
import type {
  ComparativaKpiDTO,
  DashboardEstadoDTO,
  VistaCalendario,
} from "@/types";

function calcularDeltaPct(actual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return Number((((actual - anterior) / anterior) * 100).toFixed(1));
}

export interface CompilarDashboardParams {
  vista?: string | null;
  fecha?: string | null;
  analisisModo?: string | null;
  analisisDesde?: string | null;
  analisisHasta?: string | null;
  analisisTipo?: string | null;
  historialCategoria?: string | null;
  historialTipo?: string | null;
  historialBusqueda?: string | null;
  historialMes?: string | null;
  historialAnio?: string | null;
  generalConsolidado?: string | null;
}

export async function compilarEstadoDashboard(
  params: CompilarDashboardParams = {}
): Promise<DashboardEstadoDTO> {
  const hoyIso = obtenerHoyPeruISO();
  const { config: ajustes, textos } = await obtenerAjustesApp();

  let vista: VistaCalendario = "mensual";
  if (params.vista === "dia" || params.vista === "anual" || params.vista === "general") {
    vista = params.vista;
  } else if (params.vista === "semana" && ajustes.vistaSemanal) {
    vista = "semana";
  }

  const rawFechaRef = esFechaISOValida(params.fecha) ? params.fecha : hoyIso;
  const fechaRef = limitarFechaAnios(rawFechaRef, ajustes.limitarAniosCalendario);
  const { perfiles, perfilActual } = await obtenerPerfilActivo();
  const { lista: billeterasLista, billeteraActivaId } =
    await obtenerBilleterasPerfil(perfilActual.id);
  const billeteraMap = new Map(billeterasLista.map((s) => [s.id, s]));
  const moneda = obtenerMonedaInfo(perfilActual.moneda).codigo;
  const { todas, egresos, ingresos } = await obtenerCategoriasPerfil(
    perfilActual.id
  );

  const { inicio, fin, tituloPeriodo } = calcularRangoPeriodo(vista, fechaRef);
  const { fechaAnterior, fechaSiguiente } = calcularNavegacionPeriodo(
    vista,
    fechaRef,
    ajustes.limitarAniosCalendario
  );

  const partsRef = parseIsoDateParts(fechaRef);
  let inicioConsultaGrid = inicio;
  let finConsultaGrid = fin;
  if (vista === "mensual") {
    const primerDiaSemana =
      (new Date(Date.UTC(partsRef.year, partsRef.month - 1, 1)).getUTCDay() + 6) %
      7;
    const ultimoDiaNum = daysInMonth(partsRef.year, partsRef.month);
    const ultimoDiaSemana =
      (new Date(Date.UTC(partsRef.year, partsRef.month - 1, ultimoDiaNum)).getUTCDay() +
        6) %
      7;
    inicioConsultaGrid = addDaysISO(inicio, -primerDiaSemana);
    finConsultaGrid = addDaysISO(fin, 6 - ultimoDiaSemana);
  }

  const condGrid = [
    eq(transacciones.perfil_id, perfilActual.id),
    eq(transacciones.eliminado, false),
    between(transacciones.fecha, inicioConsultaGrid, finConsultaGrid),
    gt(transacciones.monto, "0"),
  ];
  if (billeteraActivaId) {
    condGrid.push(eq(transacciones.billetera_id, billeteraActivaId));
  }

  const filasGrid = await db
    .select()
    .from(transacciones)
    .where(and(...condGrid))
    .orderBy(desc(transacciones.fecha), desc(transacciones.id));

  const txGrid = filasGrid.map((r) =>
    mapearTransaccion(r, moneda, billeteraMap)
  );
  const txPeriodoTodos = txGrid.filter(
    (tx) => tx.fecha_iso >= inicio && tx.fecha_iso <= fin
  );
  const txPeriodo =
    ajustes.programadosActivos && !ajustes.sumarProgramadosEnKpi
      ? txPeriodoTodos.filter((tx) => tx.estado === "pagado")
      : txPeriodoTodos;

  const totalIngresos = txPeriodo
    .filter((tx) => tx.tipo === "ingreso")
    .reduce((acc, tx) => acc + tx.monto, 0);
  const totalEgresos = txPeriodo
    .filter((tx) => tx.tipo === "egreso")
    .reduce((acc, tx) => acc + tx.monto, 0);
  const balanceNeto = totalIngresos - totalEgresos;

  const topEgresoKpi = ajustes.kpiTopEgreso
    ? calcularTopEgresoKpi(txPeriodo, totalEgresos, todas, moneda)
    : null;

  let comparativaKpi: ComparativaKpiDTO | null = null;
  if (ajustes.comparativasKpi && vista !== "general") {
    const { prevInicio, prevFin } = calcularRangoPeriodoAnterior(
      vista,
      fechaRef,
      inicio,
      fin
    );
    const condPrev = [
      eq(transacciones.perfil_id, perfilActual.id),
      eq(transacciones.eliminado, false),
      between(transacciones.fecha, prevInicio, prevFin),
      gt(transacciones.monto, "0"),
    ];
    if (billeteraActivaId) {
      condPrev.push(eq(transacciones.billetera_id, billeteraActivaId));
    }
    const filasPrev = await db
      .select({ tipo: transacciones.tipo, monto: transacciones.monto })
      .from(transacciones)
      .where(and(...condPrev));

    let ingPrev = 0;
    let egrPrev = 0;
    for (const r of filasPrev) {
      const m = Number(r.monto);
      if (r.tipo === "ingreso") ingPrev += m;
      else egrPrev += m;
    }
    const balPrev = ingPrev - egrPrev;
    comparativaKpi = {
      ingresos_anterior: Number(ingPrev.toFixed(2)),
      egresos_anterior: Number(egrPrev.toFixed(2)),
      balance_anterior: Number(balPrev.toFixed(2)),
      ingresos_pct_delta: calcularDeltaPct(totalIngresos, ingPrev),
      egresos_pct_delta: calcularDeltaPct(totalEgresos, egrPrev),
      balance_diff: Number((balanceNeto - balPrev).toFixed(2)),
    };
  }

  const semanasCalendario =
    vista === "mensual"
      ? construirCalendarioMensual(partsRef.year, partsRef.month, txGrid, hoyIso)
      : null;
  const diasSemanaVista =
    vista === "semana" ? construirVistaSemanal(inicio, txPeriodo, hoyIso) : null;
  const mesesAnual = vista === "anual" ? construirVistaAnual(txPeriodo) : null;

  const datosGeneral =
    vista === "general"
      ? await compilarDatosGenerales(
          perfilActual.id,
          moneda,
          params.generalConsolidado === "1" &&
            ajustes.generalPermitirConsolidado,
          billeteraActivaId
        )
      : null;

  const modoManualActivo =
    params.analisisModo === "manual" &&
    esFechaISOValida(params.analisisDesde) &&
    esFechaISOValida(params.analisisHasta);

  let analisisDesde = inicio;
  let analisisHasta = fin;
  let tituloRangoAnalisis = `${tituloPeriodo} (${formatearFechaDMY(inicio)} – ${formatearFechaDMY(fin)})`;
  let txParaAnalisis = txPeriodo;
  let esAnualCompleta = vista === "anual";

  if (vista === "general") {
    analisisDesde = txPeriodo.length
      ? txPeriodo[txPeriodo.length - 1].fecha_iso
      : hoyIso;
    analisisHasta = hoyIso;
    tituloRangoAnalisis = "Histórico Completo";
    esAnualCompleta = false;
  }

  if (modoManualActivo) {
    const rawDesde = limitarFechaAnios(
      params.analisisDesde!,
      ajustes.limitarAniosCalendario
    );
    const rawHasta = limitarFechaAnios(
      params.analisisHasta!,
      ajustes.limitarAniosCalendario
    );
    analisisDesde = rawDesde <= rawHasta ? rawDesde : rawHasta;
    analisisHasta = rawDesde <= rawHasta ? rawHasta : rawDesde;
    tituloRangoAnalisis = `Manual: ${formatearFechaDMY(analisisDesde)} al ${formatearFechaDMY(analisisHasta)}`;
    esAnualCompleta = false;

    const condicionesAnalisis = [
      eq(transacciones.perfil_id, perfilActual.id),
      eq(transacciones.eliminado, false),
      between(transacciones.fecha, analisisDesde, analisisHasta),
      gt(transacciones.monto, "0"),
    ];
    if (billeteraActivaId) {
      condicionesAnalisis.push(eq(transacciones.billetera_id, billeteraActivaId));
    }
    if (params.analisisTipo === "ingreso" || params.analisisTipo === "egreso") {
      condicionesAnalisis.push(eq(transacciones.tipo, params.analisisTipo));
    }

    const filasAnalisis = await db
      .select()
      .from(transacciones)
      .where(and(...condicionesAnalisis))
      .orderBy(desc(transacciones.fecha), desc(transacciones.id));
    txParaAnalisis = filasAnalisis.map((r) =>
      mapearTransaccion(r, moneda, billeteraMap)
    );
  }

  const analisis = compilarAnalisis(
    analisisDesde,
    analisisHasta,
    txParaAnalisis,
    esAnualCompleta,
    tituloRangoAnalisis,
    moneda
  );

  const presupuestosLista = ajustes.presupuestosActivos
    ? await compilarPresupuestos({
        perfilId: perfilActual.id,
        fechaRef,
        modoPresupuesto: ajustes.modoPresupuesto,
        transaccionesPagadas: txPeriodo,
        categorias: todas,
      })
    : [];

  const historial = await obtenerHistorialYPapelera({
    perfilId: perfilActual.id,
    billeteraId: billeteraActivaId,
    billeteraMap,
    moneda,
    inicio,
    fin,
    historialMes: params.historialMes,
    historialAnio: params.historialAnio,
    sinLimiteHistorial: ajustes.sinLimiteHistorial,
    categoria: params.historialCategoria,
    tipo: params.historialTipo,
    busqueda: params.historialBusqueda,
    incluirPendientes: ajustes.programadosActivos,
  });

  let kpiGeneral: DashboardEstadoDTO["kpi_general"] = null;
  if (vista !== "general") {
    const condGen = [
      eq(transacciones.perfil_id, perfilActual.id),
      eq(transacciones.eliminado, false),
      gt(transacciones.monto, "0"),
    ];
    if (billeteraActivaId) {
      condGen.push(eq(transacciones.billetera_id, billeteraActivaId));
    }
    if (ajustes.programadosActivos && !ajustes.sumarProgramadosEnKpi) {
      condGen.push(eq(transacciones.estado, "pagado"));
    }
    const resumenRows = await db
      .select({
        tipo: transacciones.tipo,
        categoria: transacciones.categoria,
        suma: sql<string>`SUM(${transacciones.monto})`,
        cant: sql<number>`COUNT(*)::int`,
      })
      .from(transacciones)
      .where(and(...condGen))
      .groupBy(transacciones.tipo, transacciones.categoria);

    let gIng = 0;
    let gEgr = 0;
    let topCat: { categoria: string; monto: number; cantidad: number } | null = null;
    for (const r of resumenRows) {
      const m = Number(r.suma) || 0;
      if (r.tipo === "ingreso") gIng += m;
      else {
        gEgr += m;
        if (!topCat || m > topCat.monto) {
          topCat = { categoria: r.categoria, monto: m, cantidad: Number(r.cant) || 0 };
        }
      }
    }
    const catMeta = topCat ? todas.find((c) => c.nombre === topCat.categoria) : undefined;
    kpiGeneral = {
      total_ingresos: Number(gIng.toFixed(2)),
      total_egresos: Number(gEgr.toFixed(2)),
      balance_neto: Number((gIng - gEgr).toFixed(2)),
      top_egreso_kpi:
        ajustes.kpiTopEgreso && topCat && gEgr > 0
          ? {
              categoria: topCat.categoria,
              color: catMeta?.color ?? "#f59e0b",
              monto: Number(topCat.monto.toFixed(2)),
              monto_fmt: formatoMoneda(topCat.monto, moneda),
              porcentaje: Number(((topCat.monto / gEgr) * 100).toFixed(1)),
              cantidad: topCat.cantidad,
            }
          : null,
    };
  }

  return {
    perfiles,
    perfil_actual: perfilActual,
    billeteras: billeterasLista,
    billetera_activa_id: billeteraActivaId,
    vista,
    fecha_ref: fechaRef,
    kpi_general: kpiGeneral,
    fecha_anterior: fechaAnterior,
    fecha_siguiente: fechaSiguiente,
    hoy_iso: hoyIso,
    inicio_periodo: inicio,
    fin_periodo: fin,
    titulo_periodo: tituloPeriodo,
    total_ingresos: Number(totalIngresos.toFixed(2)),
    total_egresos: Number(totalEgresos.toFixed(2)),
    balance_neto: Number(balanceNeto.toFixed(2)),
    comparativa_kpi: comparativaKpi,
    top_egreso_kpi: topEgresoKpi,
    categorias: todas,
    categorias_egreso: egresos,
    categorias_ingreso: ingresos,
    semanas_calendario: semanasCalendario,
    dias_semana_vista: diasSemanaVista,
    meses_anual: mesesAnual,
    datos_general: datosGeneral,
    transacciones_dia: vista === "dia" ? txPeriodo : [],
    movimientos_periodo: txPeriodo,
    transacciones_historial: historial.transacciones_historial,
    hay_mas_historial: historial.hay_mas_historial,
    analisis,
    presupuestos: presupuestosLista,
    pendientes_programados: historial.pendientes_programados,
    papelera: historial.papelera,
    ajustes,
    textos,
  };
}
