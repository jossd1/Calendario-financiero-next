import { NextRequest, NextResponse } from "next/server";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, transacciones } from "@/db/schema";
import { obtenerPerfilActivo } from "@/lib/perfil";
import { BILLETERA_COOKIE_NAME } from "@/lib/billeteras";

export async function GET(request: NextRequest) {
  try {
    const rawId = Number(request.nextUrl.searchParams.get("perfil_id") ?? "0");
    const { perfilActual } = await obtenerPerfilActivo();
    const targetPerfilId =
      Number.isInteger(rawId) && rawId > 0 ? rawId : perfilActual.id;

    const lista = await db
      .select()
      .from(billeteras)
      .where(eq(billeteras.perfil_id, targetPerfilId))
      .orderBy(asc(billeteras.orden), asc(billeteras.id));

    return NextResponse.json({ ok: true, billeteras: lista });
  } catch (error) {
    console.error("Error en GET /api/billeteras:", error);
    return NextResponse.json(
      { ok: false, error: "Error al obtener billeteras." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.action === "seleccionar") {
      const bilId = body.billetera_id === null ? null : Number(body.billetera_id);
      const response = NextResponse.json({ ok: true });
      const cookieOpts = {
        httpOnly: true,
        sameSite: "lax" as const,
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      };

      if (bilId === null || !Number.isInteger(bilId) || bilId <= 0) {
        response.cookies.set(BILLETERA_COOKIE_NAME, "todos", cookieOpts);
      } else {
        response.cookies.set(BILLETERA_COOKIE_NAME, String(bilId), cookieOpts);
      }
      return response;
    }

    const nombre = String(body.nombre ?? "").trim().slice(0, 40);
    const atajoRaw = String(body.atajo ?? "").trim().toLowerCase().slice(0, 10);
    const icono = String(body.icono ?? "💳").trim().slice(0, 10) || "💳";

    if (!nombre) {
      return NextResponse.json(
        { ok: false, error: "El nombre de la billetera es obligatorio." },
        { status: 400 }
      );
    }

    const atajo = atajoRaw || nombre.slice(0, 1).toLowerCase();
    const { perfilActual } = await obtenerPerfilActivo();
    const rawTarget = Number(body.perfil_id ?? 0);
    const targetPerfilId =
      Number.isInteger(rawTarget) && rawTarget > 0 ? rawTarget : perfilActual.id;

    const [{ total }] = await db
      .select({ total: count() })
      .from(billeteras)
      .where(eq(billeteras.perfil_id, targetPerfilId));

    if (Number(total) === 0) {
      const esNombrePrincipal = nombre.toLowerCase() === "principal";
      const atajoPrincipal = atajo === "p" ? "0" : "p";

      const creado = await db.transaction(async (tx) => {
        const [principal] = await tx
          .insert(billeteras)
          .values({
            perfil_id: targetPerfilId,
            nombre: esNombrePrincipal ? nombre : "Principal",
            atajo: esNombrePrincipal ? atajo : atajoPrincipal,
            icono: esNombrePrincipal ? icono : "🏦",
            orden: 0,
          })
          .returning();

        await tx
          .update(transacciones)
          .set({ billetera_id: principal.id })
          .where(
            and(
              eq(transacciones.perfil_id, targetPerfilId),
              isNull(transacciones.billetera_id)
            )
          );

        if (esNombrePrincipal) {
          return principal;
        }

        const [nuevaBil] = await tx
          .insert(billeteras)
          .values({
            perfil_id: targetPerfilId,
            nombre,
            atajo,
            icono,
            orden: 1,
          })
          .returning();

        return nuevaBil;
      });

      const response = NextResponse.json({
        ok: true,
        mensaje: `Billetera '${creado.nombre}' [${creado.atajo}] creada junto a 'Principal'.`,
      });
      if (targetPerfilId === perfilActual.id) {
        response.cookies.set(BILLETERA_COOKIE_NAME, String(creado.id), {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        });
      }
      return response;
    }

    await db
      .insert(billeteras)
      .values({
        perfil_id: targetPerfilId,
        nombre,
        atajo,
        icono,
        orden: Number(total),
      })
      .onConflictDoUpdate({
        target: [billeteras.perfil_id, billeteras.nombre],
        set: { atajo, icono },
      });

    return NextResponse.json({
      ok: true,
      mensaje: `Billetera '${nombre}' [${atajo}] guardada.`,
    });
  } catch (error) {
    console.error("Error en POST /api/billeteras:", error);
    return NextResponse.json(
      { ok: false, error: "Error al gestionar billetera." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const ordenIds = Array.isArray(body.ordenIds)
      ? (body.ordenIds as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : [];

    const { perfilActual } = await obtenerPerfilActivo();
    const rawTarget = Number(body.perfil_id ?? 0);
    const targetPerfilId =
      Number.isInteger(rawTarget) && rawTarget > 0 ? rawTarget : perfilActual.id;

    await db.transaction(async (tx) => {
      for (let idx = 0; idx < ordenIds.length; idx++) {
        await tx
          .update(billeteras)
          .set({ orden: idx })
          .where(
            and(
              eq(billeteras.id, ordenIds[idx]),
              eq(billeteras.perfil_id, targetPerfilId)
            )
          );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en PATCH /api/billeteras:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo reordenar las billeteras." },
      { status: 500 }
    );
  }
}