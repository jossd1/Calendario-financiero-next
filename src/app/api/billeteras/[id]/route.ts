import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras } from "@/db/schema";
import { obtenerPerfilActivo } from "@/lib/perfil";
import { BILLETERA_COOKIE_NAME } from "@/lib/billeteras";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const bilId = Number(id);
    if (!Number.isInteger(bilId) || bilId <= 0) {
      return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
    }

    const body = await request.json();
    const nombre = String(body.nombre ?? "").trim().slice(0, 40);
    const atajo = String(body.atajo ?? "").trim().toLowerCase().slice(0, 10);
    const icono = String(body.icono ?? "💳").trim().slice(0, 10) || "💳";

    if (!nombre || !atajo) {
      return NextResponse.json(
        { ok: false, error: "Nombre y atajo son obligatorios." },
        { status: 400 }
      );
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const rawTarget = Number(body.perfil_id ?? 0);
    const targetPerfilId =
      Number.isInteger(rawTarget) && rawTarget > 0 ? rawTarget : perfilActual.id;

    await db
      .update(billeteras)
      .set({ nombre, atajo, icono })
      .where(
        and(eq(billeteras.id, bilId), eq(billeteras.perfil_id, targetPerfilId))
      );

    return NextResponse.json({ ok: true, mensaje: "Billetera actualizada." });
  } catch (error) {
    console.error("Error en PUT /api/billeteras/[id]:", error);
    return NextResponse.json(
      { ok: false, error: "Error al actualizar billetera." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const bilId = Number(id);
    if (!Number.isInteger(bilId) || bilId <= 0) {
      return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const rawTarget = Number(request.nextUrl.searchParams.get("perfil_id") ?? "0");
    const targetPerfilId =
      Number.isInteger(rawTarget) && rawTarget > 0 ? rawTarget : perfilActual.id;

    await db
      .delete(billeteras)
      .where(
        and(eq(billeteras.id, bilId), eq(billeteras.perfil_id, targetPerfilId))
      );

    const response = NextResponse.json({
      ok: true,
      mensaje: "Billetera eliminada.",
    });
    if (Number(request.cookies.get(BILLETERA_COOKIE_NAME)?.value) === bilId) {
      response.cookies.delete(BILLETERA_COOKIE_NAME);
    }
    return response;
  } catch (error) {
    console.error("Error en DELETE /api/billeteras/[id]:", error);
    return NextResponse.json(
      { ok: false, error: "Error al eliminar billetera." },
      { status: 500 }
    );
  }
}