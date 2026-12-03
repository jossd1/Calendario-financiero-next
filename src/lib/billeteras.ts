import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras } from "@/db/schema";
import type { BilleteraDTO } from "@/types";

export const BILLETERA_COOKIE_NAME = "billetera_id";

function mapearBilletera(row: typeof billeteras.$inferSelect): BilleteraDTO {
  return {
    id: row.id,
    perfil_id: row.perfil_id,
    nombre: row.nombre,
    atajo: row.atajo,
    icono: row.icono ?? "💳",
    orden: row.orden ?? 0,
  };
}

export async function obtenerBilleterasPerfil(perfilId: number): Promise<{
  lista: BilleteraDTO[];
  billeteraActivaId: number | null;
}> {
  const filas = await db
    .select()
    .from(billeteras)
    .where(eq(billeteras.perfil_id, perfilId))
    .orderBy(asc(billeteras.orden), asc(billeteras.id));

  const lista = filas.map(mapearBilletera);
  if (lista.length === 0) {
    return { lista: [], billeteraActivaId: null };
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(BILLETERA_COOKIE_NAME)?.value;
  if (raw === "todos") {
    return { lista, billeteraActivaId: null };
  }

  const parsed = raw ? Number(raw) : NaN;
  const encontrado =
    Number.isInteger(parsed) && parsed > 0
      ? lista.find((b) => b.id === parsed)
      : undefined;

  return {
    lista,
    billeteraActivaId: encontrado ? encontrado.id : lista[0].id,
  };
}