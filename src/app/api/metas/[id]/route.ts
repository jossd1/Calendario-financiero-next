import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { metasDeudas, transacciones } from "@/db/schema";
import { esFechaISOValida, obtenerHoyISO } from "@/lib/format";
import { obtenerPerfilActivo } from "@/lib/perfil";
import { obtenerBilleterasPerfil } from "@/lib/billeteras";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const metaId = Number(id);
    if (!Number.isInteger(metaId) || metaId <= 0) {
      return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
    }

    const body = await request.json();
    const nombre = String(body.nombre ?? "").trim().slice(0, 100);
    const tipo = body.tipo === "deuda" ? "deuda" : "meta";
    const montoObj = Number(String(body.monto_objetivo ?? "0").replace(",", "."));
    const montoAbo = Math.max(0, Number(String(body.monto_abonado ?? "0").replace(",", ".")) || 0);
    const fechaLimite = esFechaISOValida(body.fecha_limite) ? body.fecha_limite : null;

    if (!nombre || !Number.isFinite(montoObj) || montoObj <= 0 || montoObj > 999999.99) {
      return NextResponse.json({ ok: false, error: "Datos inválidos." }, { status: 400 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    await db
      .update(metasDeudas)
      .set({
        tipo,
        nombre,
        monto_objetivo: montoObj.toFixed(2),
        monto_abonado: montoAbo.toFixed(2),
        fecha_limite: fechaLimite,
      })
      .where(and(eq(metasDeudas.id, metaId), eq(metasDeudas.perfil_id, perfilActual.id)));

    return NextResponse.json({ ok: true, mensaje: "Meta/deuda actualizada." });
  } catch (error) {
    console.error("Error en PUT /api/metas/[id]:", error);
    return NextResponse.json({ ok: false, error: "Error al actualizar." }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const metaId = Number(id);
    if (!Number.isInteger(metaId) || metaId <= 0) {
      return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
    }

    const body = await request.json();
    const accion = body.accion === "pagar" ? "pagar" : "abonar";
    const { perfilActual } = await obtenerPerfilActivo();
    const { billeteraActivaId } = await obtenerBilleterasPerfil(perfilActual.id);

    const [actual] = await db
      .select()
      .from(metasDeudas)
      .where(and(eq(metasDeudas.id, metaId), eq(metasDeudas.perfil_id, perfilActual.id)));

    if (!actual) {
      return NextResponse.json({ ok: false, error: "No encontrada." }, { status: 404 });
    }

    const objetivo = Number(actual.monto_objetivo);
    const abonado = Number(actual.monto_abonado);
    const montoDescuento =
      accion === "pagar"
        ? Math.max(0.01, Number((objetivo - abonado).toFixed(2)))
        : Number(String(body.monto ?? "0").replace(",", "."));

    if (!Number.isFinite(montoDescuento) || montoDescuento <= 0 || montoDescuento > 999999.99) {
      return NextResponse.json({ ok: false, error: "Monto inválido." }, { status: 400 });
    }

    await db.transaction(async (tx) => {
      await tx.insert(transacciones).values({
        perfil_id: perfilActual.id,
        billetera_id: billeteraActivaId,
        tipo: "egreso",
        monto: montoDescuento.toFixed(2),
        categoria: "Otros Gastos",
        descripcion: `${accion === "pagar" ? "Liquidado" : "Abono"}: ${actual.nombre}`.slice(0, 240),
        fecha: obtenerHoyISO(),
        estado: "pagado",
        eliminado: false,
      });

      const nuevoAbono = Math.min(objetivo, abonado + montoDescuento);
      await tx
        .update(metasDeudas)
        .set({
          monto_abonado: nuevoAbono.toFixed(2),
          pagada: accion === "pagar" ? true : actual.pagada,
        })
        .where(eq(metasDeudas.id, actual.id));
    });

    return NextResponse.json({
      ok: true,
      mensaje: accion === "pagar" ? `Logro completado: ${actual.nombre}` : "Abono descontado del balance neto.",
    });
  } catch (error) {
    console.error("Error en POST /api/metas/[id]:", error);
    return NextResponse.json({ ok: false, error: "Error al procesar." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const metaId = Number(id);
    if (!Number.isInteger(metaId) || metaId <= 0) {
      return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    await db
      .delete(metasDeudas)
      .where(and(eq(metasDeudas.id, metaId), eq(metasDeudas.perfil_id, perfilActual.id)));

    return NextResponse.json({ ok: true, mensaje: "Meta/deuda eliminada." });
  } catch (error) {
    console.error("Error en DELETE /api/metas/[id]:", error);
    return NextResponse.json({ ok: false, error: "Error al eliminar." }, { status: 500 });
  }
}