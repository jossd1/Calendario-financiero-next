import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, categorias, perfiles, presupuestos, transacciones } from "@/db/schema";
import { crearHuellaMovimiento } from "@/lib/export/dedupe";
import { esFechaISOValida, obtenerHoyISO } from "@/lib/format";
import { esMonedaValida } from "@/lib/monedas";
import { PERFIL_COOKIE_NAME, obtenerPerfilActivo } from "@/lib/perfil";

type BilleteraModo = "a_perfil" | "propias" | "billetera_a_billetera" | "todas_a_una";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const dryRun = Boolean(body.dryRun);
    const modo =
      body.modo === "reemplazo"
        ? "reemplazo"
        : body.modo === "nuevo_perfil"
        ? "nuevo_perfil"
        : "fusion";
    const incluir = {
      categorias: body.incluir?.categorias !== false,
      billeteras: body.incluir?.billeteras !== false,
      transacciones: body.incluir?.transacciones !== false,
      presupuestos: body.incluir?.presupuestos !== false,
    };
    const billeteraModo: BilleteraModo =
      body.billeteraModo === "a_perfil" ||
      body.billeteraModo === "billetera_a_billetera" ||
      body.billeteraModo === "todas_a_una"
        ? body.billeteraModo
        : "propias";
    const mapeoBilleteras = (body.mapeoBilleteras ?? {}) as Record<string, number>;
    const billeteraDestinoId = Number(body.billeteraDestinoId ?? 0) || null;

    const { perfilActual } = await obtenerPerfilActivo();
    const listaBil = Array.isArray(body.billeteras) ? body.billeteras : [];
    const listaCat = Array.isArray(body.categorias) ? body.categorias : [];
    const listaTx = Array.isArray(body.transacciones) ? body.transacciones : [];
    const listaPres = Array.isArray(body.presupuestos) ? body.presupuestos : [];

    const esNuevoPerfil = modo === "nuevo_perfil";
    const usarCat = esNuevoPerfil || incluir.categorias;
    const usarBil = esNuevoPerfil || (incluir.billeteras && billeteraModo !== "a_perfil");
    const usarTx = esNuevoPerfil || incluir.transacciones;
    const usarPres = esNuevoPerfil || incluir.presupuestos;

    const bilExist = esNuevoPerfil
      ? []
      : await db.select().from(billeteras).where(eq(billeteras.perfil_id, perfilActual.id));
    const txExist =
      esNuevoPerfil || modo === "reemplazo"
        ? []
        : await db.select().from(transacciones).where(eq(transacciones.perfil_id, perfilActual.id));

    const bilPorIdExist = new Map(bilExist.map((b) => [b.id, b.nombre]));
    const bilPorNombre = new Map(bilExist.map((b) => [b.nombre.toLowerCase(), b.id]));
    const bilPorOldId = new Map<number, string>();
    for (const b of listaBil) {
      if (b && b.id && b.nombre) bilPorOldId.set(Number(b.id), String(b.nombre).trim());
    }

    const huellas = new Set(
      modo === "fusion"
        ? txExist.map((t) =>
            crearHuellaMovimiento({
              fecha: String(t.fecha),
              tipo: t.tipo,
              monto: t.monto,
              categoria: t.categoria,
              descripcion: t.descripcion,
              billeteraNombre:
                billeteraModo === "a_perfil"
                  ? ""
                  : t.billetera_id
                  ? bilPorIdExist.get(t.billetera_id) ?? ""
                  : "",
            })
          )
        : []
    );

    const conteoPorBil = new Map<string, number>();
    const txFiltradas: Array<{
      tipo: "ingreso" | "egreso";
      monto: number;
      categoria: string;
      descripcion: string;
      fecha: string;
      estado: "pagado" | "pendiente" | "programado";
      eliminado: boolean;
      billeteraNombre: string;
    }> = [];
    let duplicados = 0;

    if (usarTx) {
      for (const t of listaTx) {
        const monto = Math.min(999999.99, Math.abs(Number(t.monto)));
        if (!Number.isFinite(monto) || monto <= 0) continue;
        const tipo = t.tipo === "ingreso" ? "ingreso" : "egreso";
        const categoria = String(t.categoria ?? "Otros Gastos").trim().slice(0, 60) || "Otros Gastos";
        const descripcion = String(t.descripcion ?? "").slice(0, 240);
        const fechaRaw = String(t.fecha ?? t.fecha_iso ?? "").slice(0, 10);
        const fecha = esFechaISOValida(fechaRaw) ? fechaRaw : obtenerHoyISO();
        const estado = t.estado === "pendiente" || t.estado === "programado" ? t.estado : "pagado";
        const billeteraNombre =
          String(t.billetera_nombre ?? "").trim() ||
          (t.billetera_id ? bilPorOldId.get(Number(t.billetera_id)) ?? "" : "");

        if (billeteraNombre) {
          conteoPorBil.set(billeteraNombre, (conteoPorBil.get(billeteraNombre) ?? 0) + 1);
        }

        let bilNombreParaHuella = billeteraNombre;
        if (modo === "fusion") {
          if (billeteraModo === "a_perfil") bilNombreParaHuella = "";
          else if (billeteraModo === "todas_a_una" && billeteraDestinoId) {
            bilNombreParaHuella = bilPorIdExist.get(billeteraDestinoId) ?? "";
          } else if (billeteraModo === "billetera_a_billetera" && billeteraNombre) {
            const destId = mapeoBilleteras[billeteraNombre];
            if (destId) bilNombreParaHuella = bilPorIdExist.get(destId) ?? billeteraNombre;
          }
        }

        const huella = crearHuellaMovimiento({
          fecha, tipo, monto, categoria, descripcion, billeteraNombre: bilNombreParaHuella,
        });
        if (modo === "fusion" && huellas.has(huella)) { duplicados += 1; continue; }
        huellas.add(huella);
        txFiltradas.push({ tipo, monto, categoria, descripcion, fecha, estado, eliminado: Boolean(t.eliminado), billeteraNombre });
      }
    }

    if (dryRun) {
      const billeterasArchivo = listaBil.map((b: { nombre?: string; icono?: string; atajo?: string }) => {
        const nom = String(b?.nombre ?? "").trim();
        return {
          nombre: nom,
          icono: String(b?.icono ?? "💳"),
          atajo: String(b?.atajo ?? ""),
          cantidadMovimientos: conteoPorBil.get(nom) ?? 0,
        };
      }).filter((b: { nombre: string }) => Boolean(b.nombre));

      return NextResponse.json({
        ok: true,
        preview: {
          nuevos: txFiltradas.length,
          duplicados,
          categorias: listaCat.length,
          billeteras: listaBil.length,
          presupuestos: listaPres.length,
          nombrePerfil: String(body.perfil?.nombre ?? "Perfil Importado").trim(),
          monedaPerfil: String(body.perfil?.moneda ?? "PEN").trim(),
          descripcionPerfil: String(body.perfil?.descripcion ?? "").trim(),
          billeterasArchivo,
        },
      });
    }

    let perfilDestinoId = perfilActual.id;

    await db.transaction(async (tx) => {
      if (esNuevoPerfil) {
        const baseNombre = String(body.perfil?.nombre ?? "Importado").trim().slice(0, 65) || "Importado";
        const existentesPerfiles = await tx.select({ nombre: perfiles.nombre }).from(perfiles);
        const nombresSet = new Set(existentesPerfiles.map((p) => p.nombre.toLowerCase()));
        let nombreFinal = baseNombre;
        let suf = 1;
        while (nombresSet.has(nombreFinal.toLowerCase())) {
          nombreFinal = `${baseNombre} (${suf})`;
          suf += 1;
        }
        const monedaRaw = String(body.perfil?.moneda ?? "PEN").trim().toUpperCase();
        const [nuevo] = await tx
          .insert(perfiles)
          .values({
            nombre: nombreFinal,
            descripcion: String(body.perfil?.descripcion ?? "Perfil importado").slice(0, 160),
            moneda: esMonedaValida(monedaRaw) ? monedaRaw : "PEN",
            orden: existentesPerfiles.length,
          })
          .returning();
        perfilDestinoId = nuevo.id;
      } else if (modo === "reemplazo") {
        if (usarTx) await tx.delete(transacciones).where(eq(transacciones.perfil_id, perfilDestinoId));
        if (usarPres) await tx.delete(presupuestos).where(eq(presupuestos.perfil_id, perfilDestinoId));
        if (usarCat) await tx.delete(categorias).where(eq(categorias.perfil_id, perfilDestinoId));
        if (usarBil) {
          await tx.delete(billeteras).where(eq(billeteras.perfil_id, perfilDestinoId));
          bilPorNombre.clear();
        }
      }

      if (usarBil && (esNuevoPerfil || modo === "reemplazo" || billeteraModo === "propias")) {
        for (const b of listaBil) {
          const nombre = String(b.nombre ?? "").trim().slice(0, 40);
          if (!nombre) continue;
          const key = nombre.toLowerCase();
          if (!bilPorNombre.has(key)) {
            const [creada] = await tx
              .insert(billeteras)
              .values({
                perfil_id: perfilDestinoId,
                nombre,
                atajo: String(b.atajo ?? nombre.slice(0, 1)).trim().toLowerCase().slice(0, 10) || "b",
                icono: String(b.icono ?? "💳").trim().slice(0, 10) || "💳",
                orden: Number(b.orden ?? bilPorNombre.size) || 0,
              })
              .onConflictDoNothing({ target: [billeteras.perfil_id, billeteras.nombre] })
              .returning();
            if (creada) bilPorNombre.set(key, creada.id);
          }
        }
      }

      if (usarCat) {
        for (const c of listaCat) {
          const nombre = String(c.nombre ?? "").trim().slice(0, 60);
          if (!nombre) continue;
          await tx
            .insert(categorias)
            .values({
              perfil_id: perfilDestinoId,
              nombre,
              tipo: c.tipo === "ingreso" ? "ingreso" : "egreso",
              atajo: c.atajo ? String(c.atajo).slice(0, 10) : null,
              color: /^#[0-9a-fA-F]{6}$/.test(String(c.color ?? "")) ? String(c.color) : "#3b82f6",
            })
            .onConflictDoNothing({ target: [categorias.perfil_id, categorias.nombre] });
        }
      }

      if (usarPres) {
        for (const p of listaPres) {
          const categoria = String(p.categoria ?? "").trim().slice(0, 60);
          const limite = Number(p.limite_monto);
          if (!categoria || !Number.isFinite(limite) || limite <= 0) continue;
          await tx
            .insert(presupuestos)
            .values({
              perfil_id: perfilDestinoId,
              mes_anio: String(p.mes_anio ?? "BASE").trim().slice(0, 10) || "BASE",
              categoria,
              limite_monto: limite.toFixed(2),
            })
            .onConflictDoNothing({ target: [presupuestos.perfil_id, presupuestos.mes_anio, presupuestos.categoria] });
        }
      }

      if (usarTx) {
        for (const t of txFiltradas) {
          let bilId: number | null = null;
          if (esNuevoPerfil || modo === "reemplazo" || billeteraModo === "propias") {
            bilId = usarBil && t.billeteraNombre ? bilPorNombre.get(t.billeteraNombre.toLowerCase()) ?? null : null;
          } else if (billeteraModo === "todas_a_una") {
            bilId = billeteraDestinoId;
          } else if (billeteraModo === "billetera_a_billetera") {
            bilId = t.billeteraNombre
              ? (mapeoBilleteras[t.billeteraNombre] ?? bilPorNombre.get(t.billeteraNombre.toLowerCase()) ?? null)
              : billeteraDestinoId;
          }

          await tx.insert(transacciones).values({
            perfil_id: perfilDestinoId,
            billetera_id: bilId,
            tipo: t.tipo,
            monto: t.monto.toFixed(2),
            categoria: t.categoria,
            descripcion: t.descripcion,
            fecha: t.fecha,
            estado: t.estado,
            eliminado: t.eliminado,
          });
        }
      }
    });

    const response = NextResponse.json({
      ok: true,
      mensaje: esNuevoPerfil
        ? "Nuevo perfil importado correctamente."
        : `Importación aplicada: ${txFiltradas.length} nuevo(s), ${duplicados} duplicado(s) omitido(s).`,
      stats: { nuevos: txFiltradas.length, duplicados, billeteras: usarBil ? listaBil.length : 0 },
    });
    if (esNuevoPerfil) {
      response.cookies.set(PERFIL_COOKIE_NAME, String(perfilDestinoId), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (error) {
    console.error("Error en POST /api/importar/json:", error);
    return NextResponse.json({ ok: false, error: "El archivo JSON no tiene un formato válido." }, { status: 400 });
  }
}