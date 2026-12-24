import fs from "node:fs/promises";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, categorias, presupuestos, transacciones } from "@/db/schema";
import { obtenerAjustesApp } from "@/lib/ajustes";
import type { PerfilDTO } from "@/types";
import { obtenerHoyPeruISO } from "@/lib/format";


export interface RespaldoInfo {
  nombre: string;
  ruta: string;
  bytes: number;
  modificadoEn: string;
}

export function resolverDirectorioBackup(rutaManual?: string | null): string {
  const limpia = String(rutaManual ?? "").trim();
  if (!limpia) {
    throw new Error("No hay carpeta de respaldo seleccionada.");
  }
  return path.resolve(limpia);
}

export async function listarRespaldosLocales(
  rutaManual?: string | null
): Promise<{ directorio: string; archivos: RespaldoInfo[] }> {
  const directorio = resolverDirectorioBackup(rutaManual);
  await fs.mkdir(directorio, { recursive: true });
  const entradas = await fs.readdir(directorio, { withFileTypes: true });
  const archivos: RespaldoInfo[] = [];

  for (const e of entradas) {
    if (!e.isFile() || !e.name.endsWith(".json")) continue;
    const ruta = path.join(directorio, e.name);
    const stat = await fs.stat(ruta);
    archivos.push({
      nombre: e.name,
      ruta,
      bytes: stat.size,
      modificadoEn: stat.mtime.toISOString(),
    });
  }

  archivos.sort((a, b) => b.modificadoEn.localeCompare(a.modificadoEn));
  return { directorio, archivos };
}

export async function crearRespaldoLocal(params: {
  perfilActual: PerfilDTO;
  rutaManual?: string | null;
  maxRetencion?: number;
}) {
  const directorio = resolverDirectorioBackup(params.rutaManual);
  const maxRetencion = Math.max(1, Math.min(100, Number(params.maxRetencion ?? 10) || 10));
  await fs.mkdir(directorio, { recursive: true });

  const { config, textos } = await obtenerAjustesApp();
  const listaBil = await db
    .select()
    .from(billeteras)
    .where(eq(billeteras.perfil_id, params.perfilActual.id))
    .orderBy(asc(billeteras.orden), asc(billeteras.id));
  const mapaBil = new Map(listaBil.map((b) => [b.id, b.nombre]));

  const listaCat = await db
    .select()
    .from(categorias)
    .where(eq(categorias.perfil_id, params.perfilActual.id));
  const listaTx = await db
    .select()
    .from(transacciones)
    .where(eq(transacciones.perfil_id, params.perfilActual.id));
  const listaPres = await db
    .select()
    .from(presupuestos)
    .where(eq(presupuestos.perfil_id, params.perfilActual.id));

  const payload = {
    version: 3,
    exportado_en: new Date().toISOString(),
    perfil: params.perfilActual,
    billeteras: listaBil,
    categorias: listaCat,
    transacciones: listaTx.map((t) => ({
      ...t,
      billetera_nombre: t.billetera_id ? mapaBil.get(t.billetera_id) ?? null : null,
    })),
    presupuestos: listaPres,
    ajustes: config,
    textos,
  };

  const fechaHoy = obtenerHoyPeruISO();
  const slug = params.perfilActual.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "perfil";
  const prefijoDia = `backup_${slug}_${fechaHoy}N`;
  const existentesHoy = await fs.readdir(directorio);
  let maxN = 0;
  for (const archivo of existentesHoy) {
    if (!archivo.startsWith(prefijoDia) || !archivo.endsWith(".json")) continue;
    const num = Number(archivo.slice(prefijoDia.length, -5));
    if (Number.isInteger(num) && num > maxN) maxN = num;
  }
  const nombre = `${prefijoDia}${maxN + 1}.json`;
  const rutaCompleta = path.join(directorio, nombre);
  const json = JSON.stringify(payload, null, 2);

  await fs.writeFile(rutaCompleta, json, "utf8");

  const { archivos } = await listarRespaldosLocales(directorio);
  let eliminadosRotacion = 0;
  if (archivos.length > maxRetencion) {
    const sobrantes = archivos.slice(maxRetencion);
    for (const s of sobrantes) {
      await fs.unlink(s.ruta);
      eliminadosRotacion += 1;
    }
  }

  return {
    nombre,
    directorio,
    rutaCompleta,
    bytes: Buffer.byteLength(json, "utf8"),
    movimientos: listaTx.length,
    billeteras: listaBil.length,
    categorias: listaCat.length,
    eliminadosRotacion,
  };
}