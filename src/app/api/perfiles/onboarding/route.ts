import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { perfiles } from "@/db/schema";
import { esMonedaValida } from "@/lib/monedas";
import { PERFIL_COOKIE_NAME, asegurarCategoriasPerfil } from "@/lib/perfil";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const nombre = String(body.nombre ?? "").trim().slice(0, 80);
    const descripcion = String(body.descripcion ?? "").trim().slice(0, 160);
    const moneda = String(body.moneda ?? "").trim().toUpperCase();

    if (!nombre) {
      return NextResponse.json(
        { ok: false, error: "Ingresa un nombre para tu primer perfil." },
        { status: 400 }
      );
    }

    if (!moneda || !esMonedaValida(moneda)) {
      return NextResponse.json(
        { ok: false, error: "Selecciona una moneda válida." },
        { status: 400 }
      );
    }

    const [creado] = await db
      .insert(perfiles)
      .values({
        nombre,
        descripcion: descripcion || `Cuenta principal (${moneda})`,
        moneda,
        orden: 0,
      })
      .returning();

    await asegurarCategoriasPerfil(creado.id);

    const response = NextResponse.json({
      ok: true,
      perfil: creado,
    });
    response.cookies.set(PERFIL_COOKIE_NAME, String(creado.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  } catch (error) {
    console.error("Error en POST /api/perfiles/onboarding:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo crear el primer perfil." },
      { status: 500 }
    );
  }
}