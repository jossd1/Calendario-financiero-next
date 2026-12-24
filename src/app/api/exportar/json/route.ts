import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, categorias, presupuestos, transacciones } from "@/db/schema";
import { obtenerAjustesApp } from "@/lib/ajustes";
import { obtenerHoyPeruISO } from "@/lib/format";
import { obtenerPerfilActivo } from "@/lib/perfil";
import { estaAppBloqueada } from "@/lib/pin";

export async function GET() {
  try {
    if (await estaAppBloqueada()) {
      return NextResponse.json(
        { ok: false, error: "Sesión bloqueada por PIN." },
        { status: 401 }
      );
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const { config, textos } = await obtenerAjustesApp();

    const listaBilleteras = await db
      .select()
      .from(billeteras)
      .where(eq(billeteras.perfil_id, perfilActual.id))
      .orderBy(asc(billeteras.orden), asc(billeteras.id));
    const mapaBil = new Map(listaBilleteras.map((b) => [b.id, b.nombre]));

    const listaCategorias = await db
      .select()
      .from(categorias)
      .where(eq(categorias.perfil_id, perfilActual.id));

    const listaTransacciones = await db
      .select()
      .from(transacciones)
      .where(eq(transacciones.perfil_id, perfilActual.id));

    const listaPresupuestos = await db
      .select()
      .from(presupuestos)
      .where(eq(presupuestos.perfil_id, perfilActual.id));

    const payload = {
      version: 3,
      exportado_en: new Date().toISOString(),
      perfil: perfilActual,
      billeteras: listaBilleteras,
      categorias: listaCategorias,
      transacciones: listaTransacciones.map((t) => ({
        ...t,
        billetera_nombre: t.billetera_id ? mapaBil.get(t.billetera_id) ?? null : null,
      })),
      presupuestos: listaPresupuestos,
      ajustes: config,
      textos,
    };

    const slug = perfilActual.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const nombreArchivo = `backup_${slug || "perfil"}_${obtenerHoyPeruISO()}.json`;

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
        "X-Export-Count": String(listaTransacciones.length),
      },
    });
  } catch (error) {
    console.error("Error en GET /api/exportar/json:", error);
    return NextResponse.json(
      { ok: false, error: "Error al generar respaldo JSON." },
      { status: 500 }
    );
  }
}