import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { subperfiles } from "@/db/schema";
import type { SubperfilDTO } from "@/types";

export const SUBPERFIL_COOKIE_NAME = "subperfil_id";

function mapearSubperfil(row: typeof subperfiles.$inferSelect): SubperfilDTO {
  return {
    id: row.id,
    perfil_id: row.perfil_id,
    nombre: row.nombre,
    atajo: row.atajo,
    icono: row.icono ?? "💳",
    orden: row.orden ?? 0,
  };
}

export async function obtenerSubperfilesPerfil(perfilId: number): Promise<{
  lista: SubperfilDTO[];
  subperfilActivoId: number | null;
}> {
  const filas = await db
    .select()
    .from(subperfiles)
    .where(eq(subperfiles.perfil_id, perfilId))
    .orderBy(asc(subperfiles.orden), asc(subperfiles.id));

  const lista = filas.map(mapearSubperfil);
  if (lista.length === 0) {
    return { lista: [], subperfilActivoId: null };
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(SUBPERFIL_COOKIE_NAME)?.value;
  if (raw === "todos") {
    return { lista, subperfilActivoId: null };
  }

  const parsed = raw ? Number(raw) : NaN;
  const encontrado =
    Number.isInteger(parsed) && parsed > 0
      ? lista.find((s) => s.id === parsed)
      : undefined;

  return {
    lista,
    subperfilActivoId: encontrado ? encontrado.id : lista[0].id,
  };
}