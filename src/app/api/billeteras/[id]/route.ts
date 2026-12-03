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
    const subId = Number(id);
    if (!Number.isInteger(subId) || subId <= 0) {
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
    await db
      .update(billeteras)
      .set({ nombre, atajo, icono })
      .where(
        and(eq(billeteras.id, subId), eq(billeteras.perfil_id, perfilActual.id))
      );

    return NextResponse.json({ ok: true, mensaje: "Subperfil actualizado." });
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
    const subId = Number(id);
    if (!Number.isInteger(subId) || subId <= 0) {
      return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    await db
      .delete(billeteras)
      .where(
        and(eq(billeteras.id, subId), eq(billeteras.perfil_id, perfilActual.id))
      );

    const response = NextResponse.json({
      ok: true,
      mensaje: "Billetera eliminada.",
    });
    if (Number(request.cookies.get(BILLETERA_COOKIE_NAME)?.value) === subId) {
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