import { and, asc, between, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { metasDeudas, transacciones } from "@/db/schema";
import { calcularRangoPeriodoAnterior } from "@/lib/dashboard/periodos";
import type { ComparativaKpiDTO, MetaDeudaDTO, VistaCalendario } from "@/types";

function calcularDeltaPct(actual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return Number((((actual - anterior) / anterior) * 100).toFixed(1));
}

export async function calcularComparativaKpiPeriodo(params: {
  perfilId: number;
  billeteraId: number | null;
  vista: VistaCalendario;
  fechaRef: string;
  inicio: string;
  fin: string;
  totalIngresos: number;
  totalEgresos: number;
  balanceNeto: number;
}): Promise<ComparativaKpiDTO | null> {
  const { prevInicio, prevFin } = calcularRangoPeriodoAnterior(
    params.vista,
    params.fechaRef,
    params.inicio,
    params.fin
  );
  const condPrev = [
    eq(transacciones.perfil_id, params.perfilId),
    eq(transacciones.eliminado, false),
    between(transacciones.fecha, prevInicio, prevFin),
    gt(transacciones.monto, "0"),
  ];
  if (params.billeteraId) {
    condPrev.push(eq(transacciones.billetera_id, params.billeteraId));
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
  return {
    ingresos_anterior: Number(ingPrev.toFixed(2)),
    egresos_anterior: Number(egrPrev.toFixed(2)),
    balance_anterior: Number(balPrev.toFixed(2)),
    ingresos_pct_delta: calcularDeltaPct(params.totalIngresos, ingPrev),
    egresos_pct_delta: calcularDeltaPct(params.totalEgresos, egrPrev),
    balance_diff: Number((params.balanceNeto - balPrev).toFixed(2)),
  };
}

export async function obtenerMetasPerfil(perfilId: number): Promise<MetaDeudaDTO[]> {
  const filasMetas = await db
    .select()
    .from(metasDeudas)
    .where(eq(metasDeudas.perfil_id, perfilId))
    .orderBy(asc(metasDeudas.orden), asc(metasDeudas.id));

  return filasMetas.map((m) => ({
    id: m.id,
    perfil_id: m.perfil_id,
    tipo: (m.tipo === "deuda" ? "deuda" : "meta") as "meta" | "deuda",
    nombre: m.nombre,
    monto_objetivo: Number(m.monto_objetivo),
    monto_abonado: Number(m.monto_abonado),
    fecha_limite: m.fecha_limite ?? null,
    pagada: Boolean(m.pagada),
    orden: m.orden,
  }));
}