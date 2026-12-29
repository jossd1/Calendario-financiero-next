import { NextRequest, NextResponse } from "next/server";
import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { metasDeudas } from "@/db/schema";
import { esFechaISOValida } from "@/lib/format";
import { obtenerPerfilActivo } from "@/lib/perfil";

export async function GET() {
  try {
    const { perfilActual } = await obtenerPerfilActivo();
    const lista = await db
      .select()
      .from(metasDeudas)
      .where(eq(metasDeudas.perfil_id, perfilActual.id))
      .orderBy(asc(metasDeudas.orden), asc(metasDeudas.id));

    return NextResponse.json({
      ok: true,
      items: lista.map((m) => ({
        ...m,
        tipo: m.tipo === "deuda" ? "deuda" : "meta",
        monto_objetivo: Number(m.monto_objetivo),
        monto_abonado: Number(m.monto_abonado),
      })),
    });
  } catch (error) {
    console.error("Error en GET /api/metas:", error);
    return NextResponse.json({ ok: false, error: "Error al cargar metas/deudas." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const nombre = String(body.nombre ?? "").trim().slice(0, 100);
    const tipo = body.tipo === "deuda" ? "deuda" : "meta";
    const montoObj = Number(String(body.monto_objetivo ?? "0").replace(",", "."));
    const montoAbo = Math.max(0, Number(String(body.monto_abonado ?? "0").replace(",", ".")) || 0);
    const fechaLimite = esFechaISOValida(body.fecha_limite) ? body.fecha_limite : null;

    if (!nombre || !Number.isFinite(montoObj) || montoObj <= 0 || montoObj > 999999.99) {
      return NextResponse.json(
        { ok: false, error: "Nombre y monto objetivo válido (máx. 999,999.99) son obligatorios." },
        { status: 400 }
      );
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const [{ total }] = await db
      .select({ total: count() })
      .from(metasDeudas)
      .where(eq(metasDeudas.perfil_id, perfilActual.id));

    const [creada] = await db
      .insert(metasDeudas)
      .values({
        perfil_id: perfilActual.id,
        tipo,
        nombre,
        monto_objetivo: montoObj.toFixed(2),
        monto_abonado: montoAbo.toFixed(2),
        fecha_limite: fechaLimite,
        pagada: false,
        orden: Number(total),
      })
      .returning();

    return NextResponse.json({ ok: true, item: creada, mensaje: "Meta/deuda guardada." });
  } catch (error) {
    console.error("Error en POST /api/metas:", error);
    return NextResponse.json({ ok: false, error: "No se pudo guardar." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const ordenIds = Array.isArray(body.ordenIds)
      ? (body.ordenIds as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : [];

    const { perfilActual } = await obtenerPerfilActivo();
    await db.transaction(async (tx) => {
      for (let i = 0; i < ordenIds.length; i++) {
        await tx
          .update(metasDeudas)
          .set({ orden: i })
          .where(and(eq(metasDeudas.id, ordenIds[i]), eq(metasDeudas.perfil_id, perfilActual.id)));
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en PATCH /api/metas:", error);
    return NextResponse.json({ ok: false, error: "No se pudo reordenar." }, { status: 500 });
  }
}