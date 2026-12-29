import { and, between, desc, eq, gt, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { transacciones } from "@/db/schema";
import {
  buildIsoDate,
  daysInMonth,
  formatearFechaDMY,
  formatearHoraLima,
  obtenerHoyISO,
} from "@/lib/format";
import { formatoMoneda } from "@/lib/monedas";
import type { BilleteraDTO, TransaccionDTO } from "@/types";

export function mapearTransaccion(
  row: typeof transacciones.$inferSelect,
  moneda = "PEN",
  billeteraMap?: Map<number, BilleteraDTO>
): TransaccionDTO {
  const monto = Number(row.monto);
  const fechaIso = String(row.fecha);
  const bil =
    row.billetera_id && billeteraMap
      ? billeteraMap.get(row.billetera_id)
      : undefined;

  return {
    id: row.id,
    perfil_id: row.perfil_id,
    billetera_id: row.billetera_id ?? null,
    billetera_nombre: bil ? `${bil.icono} ${bil.nombre}` : null,
    tipo: row.tipo === "ingreso" ? "ingreso" : "egreso",
    monto,
    monto_fmt: formatoMoneda(monto, moneda),
    categoria: row.categoria,
    descripcion: row.descripcion ?? "",
    fecha_iso: fechaIso,
    creado_en_ms: row.creado_en ? row.creado_en.getTime() : row.id,
    fecha_fmt: formatearFechaDMY(fechaIso),
    hora_fmt: formatearHoraLima(row.creado_en),
    estado:
      row.estado === "pendiente" || row.estado === "programado"
        ? row.estado
        : "pagado",
    eliminado: Boolean(row.eliminado),
  };
}

export async function obtenerHistorialYPapelera(params: {
  perfilId: number;
  billeteraId?: number | null;
  billeteraMap: Map<number, BilleteraDTO>;
  moneda?: string;
  inicio: string;
  fin: string;
  historialMes?: string | null;
  historialAnio?: string | null;
  sinLimiteHistorial?: boolean;
  categoria?: string | null;
  tipo?: string | null;
  busqueda?: string | null;
  incluirPendientes: boolean;
}) {
  const moneda = params.moneda ?? "PEN";

  let rangoInicio = params.inicio;
  let rangoFin = params.fin;
  const hoyIso = obtenerHoyISO();
  const mesActualNum = Number(hoyIso.slice(5, 7));
  const anioActualNum = Number(hoyIso.slice(0, 4));
  const mesNum = Number(params.historialMes);
  const anioNum = Number(params.historialAnio);

  if (
    Number.isInteger(mesNum) &&
    mesNum >= 1 &&
    mesNum <= 12 &&
    Number.isInteger(anioNum) &&
    anioNum >= 1900 &&
    anioNum <= 3999
  ) {
    // Modo "Ver Mes": usa el mes y año seleccionados
    rangoInicio = buildIsoDate(anioNum, mesNum, 1);
    rangoFin = buildIsoDate(anioNum, mesNum, daysInMonth(anioNum, mesNum));
  } else {
    // Modo "Historial": solo movimientos recientes del mes actual en tiempo real
    rangoInicio = buildIsoDate(anioActualNum, mesActualNum, 1);
    rangoFin = buildIsoDate(anioActualNum, mesActualNum, daysInMonth(anioActualNum, mesActualNum));
  }

  const condicionesHistorial = [
    eq(transacciones.perfil_id, params.perfilId),
    eq(transacciones.eliminado, false),
    between(transacciones.fecha, rangoInicio, rangoFin),
    gt(transacciones.monto, "0"),
  ];

  if (params.billeteraId) {
    condicionesHistorial.push(eq(transacciones.billetera_id, params.billeteraId));
  }
  if (params.categoria && params.categoria !== "todas") {
    condicionesHistorial.push(eq(transacciones.categoria, params.categoria));
  }
  if (params.tipo === "ingreso" || params.tipo === "egreso") {
    condicionesHistorial.push(eq(transacciones.tipo, params.tipo));
  }
  const q = (params.busqueda ?? "").trim();
  if (q) {
    const patron = `%${q}%`;
    const filtroTexto = or(
      ilike(transacciones.descripcion, patron),
      ilike(transacciones.categoria, patron)
    );
    if (filtroTexto) condicionesHistorial.push(filtroTexto);
  }

  const limiteBase =
    params.sinLimiteHistorial || (mesNum >= 1 && mesNum <= 12) ? 500 : 30;

  const filasHistorial = await db
    .select()
    .from(transacciones)
    .where(and(...condicionesHistorial))
    .orderBy(desc(transacciones.fecha), desc(transacciones.id))
    .limit(limiteBase + 1);

  const filasPapelera = await db
    .select()
    .from(transacciones)
    .where(
      and(
        eq(transacciones.perfil_id, params.perfilId),
        eq(transacciones.eliminado, true)
      )
    )
    .orderBy(desc(transacciones.creado_en), desc(transacciones.id))
    .limit(20);

  const filasPendientes = params.incluirPendientes
    ? await db
        .select()
        .from(transacciones)
        .where(
          and(
            eq(transacciones.perfil_id, params.perfilId),
            eq(transacciones.eliminado, false),
            inArray(transacciones.estado, ["pendiente", "programado"])
          )
        )
        .orderBy(desc(transacciones.fecha), desc(transacciones.id))
        .limit(30)
    : [];

  return {
    transacciones_historial: filasHistorial
      .slice(0, limiteBase)
      .map((r) => mapearTransaccion(r, moneda, params.billeteraMap)),
    hay_mas_historial: filasHistorial.length > limiteBase,
    papelera: filasPapelera.map((r) =>
      mapearTransaccion(r, moneda, params.billeteraMap)
    ),
    pendientes_programados: filasPendientes.map((r) =>
      mapearTransaccion(r, moneda, params.billeteraMap)
    ),
  };
}
