import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { transacciones } from "@/db/schema";
import { formatoMoneda } from "@/lib/monedas";
import type { CategoriaDTO, KpiGeneralResumenDTO } from "@/types";

export async function compilarKpiGeneralResumen(params: {
  perfilId: number;
  billeteraId: number | null;
  moneda: string;
  categorias: CategoriaDTO[];
  soloPagados: boolean;
  kpiTopEgreso: boolean;
}): Promise<KpiGeneralResumenDTO> {
  const { perfilId, billeteraId, moneda, categorias, soloPagados, kpiTopEgreso } = params;

  const cond = [
    eq(transacciones.perfil_id, perfilId),
    eq(transacciones.eliminado, false),
    gt(transacciones.monto, "0"),
  ];
  if (billeteraId) cond.push(eq(transacciones.billetera_id, billeteraId));
  if (soloPagados) cond.push(eq(transacciones.estado, "pagado"));

  const rows = await db
    .select({
      tipo: transacciones.tipo,
      categoria: transacciones.categoria,
      suma: sql<string>`SUM(${transacciones.monto})`,
      cant: sql<number>`COUNT(*)::int`,
    })
    .from(transacciones)
    .where(and(...cond))
    .groupBy(transacciones.tipo, transacciones.categoria);

  let gIng = 0;
  let gEgr = 0;
  let topCat: { categoria: string; monto: number; cantidad: number } | null = null;
  for (const r of rows) {
    const m = Number(r.suma) || 0;
    if (r.tipo === "ingreso") gIng += m;
    else {
      gEgr += m;
      if (!topCat || m > topCat.monto) topCat = { categoria: r.categoria, monto: m, cantidad: Number(r.cant) || 0 };
    }
  }

  const catMeta = topCat ? categorias.find((c) => c.nombre === topCat.categoria) : undefined;
  return {
    total_ingresos: Number(gIng.toFixed(2)),
    total_egresos: Number(gEgr.toFixed(2)),
    balance_neto: Number((gIng - gEgr).toFixed(2)),
    top_egreso_kpi:
      kpiTopEgreso && topCat && gEgr > 0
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