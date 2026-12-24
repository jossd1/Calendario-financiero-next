import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, categorias, transacciones } from "@/db/schema";
import { obtenerAjustesApp } from "@/lib/ajustes";
import { crearHuellaMovimiento } from "@/lib/export/dedupe";
import { buildIsoDate, esFechaISOValida, obtenerHoyPeruISO } from "@/lib/format";
import { obtenerPerfilActivo } from "@/lib/perfil";

function parsearFilaCsv(linea: string): string[] {
  const resultado: string[] = [];
  let actual = "";
  let enComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') {
      if (enComillas && linea[i + 1] === '"') { actual += '"'; i += 1; }
      else { enComillas = !enComillas; }
    } else if ((ch === "," || ch === ";") && !enComillas) {
      resultado.push(actual.trim());
      actual = "";
    } else {
      actual += ch;
    }
  }
  resultado.push(actual.trim());
  return resultado;
}

function normalizarFechaCsv(raw: string, limitarAnios: boolean): string {
  const limpia = raw.trim().slice(0, 10);
  let iso = "";
  const match = limpia.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const cand = buildIsoDate(Number(match[3]), Number(match[2]), Number(match[1]));
    if (esFechaISOValida(cand)) iso = cand;
  } else if (esFechaISOValida(limpia)) {
    iso = limpia;
  }
  if (!iso) return obtenerHoyPeruISO();
  if (limitarAnios) {
    const anio = Number(iso.slice(0, 4));
    if (anio < 2000 || anio > 3000) return obtenerHoyPeruISO();
  }
  return iso;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const dryRun = Boolean(body.dryRun);
    const modo = body.modo === "reemplazo" ? "reemplazo" : "fusion";
    const contenido = String(body.csv ?? "").replace(/^\uFEFF/, "");
    const lineas = contenido.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    if (lineas.length < 2) {
      return NextResponse.json({ ok: false, error: "El CSV está vacío o sin datos." }, { status: 400 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const { config } = await obtenerAjustesApp();
    const cabecera = parsearFilaCsv(lineas[0]).map((h) => h.toLowerCase());

    const idxFecha = cabecera.findIndex((h) => h.includes("fecha"));
    const idxTipo = cabecera.findIndex((h) => h.includes("tipo"));
    const idxCat = cabecera.findIndex((h) => h.includes("categor"));
    const idxBil = cabecera.findIndex((h) => h.includes("billetera"));
    const idxDesc = cabecera.findIndex((h) => h.includes("descrip"));
    const idxEst = cabecera.findIndex((h) => h.includes("estado"));
    const idxMonto = cabecera.findIndex((h) => h.includes("monto"));

    if (idxMonto === -1) {
      return NextResponse.json({ ok: false, error: "No se encontró la columna 'Monto'." }, { status: 400 });
    }

    const bilExist = await db.select().from(billeteras).where(eq(billeteras.perfil_id, perfilActual.id));
    const txExist = await db.select().from(transacciones).where(eq(transacciones.perfil_id, perfilActual.id));
    const bilPorId = new Map(bilExist.map((b) => [b.id, b.nombre]));
    const bilPorNombre = new Map(bilExist.map((b) => [b.nombre.toLowerCase(), b.id]));

    const huellas = new Set(
      modo === "fusion"
        ? txExist.map((t) =>
            crearHuellaMovimiento({
              fecha: String(t.fecha),
              tipo: t.tipo,
              monto: t.monto,
              categoria: t.categoria,
              descripcion: t.descripcion,
              billeteraNombre: t.billetera_id ? bilPorId.get(t.billetera_id) ?? "" : "",
            })
          )
        : []
    );

    const parsed: Array<{
      fecha: string; tipo: "ingreso" | "egreso"; categoria: string;
      billeteraNombre: string; descripcion: string; estado: "pagado" | "pendiente" | "programado"; monto: number;
    }> = [];
    let duplicados = 0;

    for (let i = 1; i < lineas.length; i++) {
      const cols = parsearFilaCsv(lineas[i]);
      const montoRaw = (cols[idxMonto] ?? "0").replace(/[^0-9.,-]/g, "").replace(",", ".");
      const monto = Math.min(999999.99, Math.abs(Number(montoRaw)));
      if (!Number.isFinite(monto) || monto <= 0) continue;

      const tipo = (idxTipo >= 0 ? cols[idxTipo] : "egreso").toLowerCase().includes("ing") ? "ingreso" : "egreso";
      const categoria = (idxCat >= 0 ? cols[idxCat] : "Otros Gastos").slice(0, 60) || "Otros Gastos";
      const billeteraNombre = idxBil >= 0 ? (cols[idxBil] ?? "").slice(0, 40) : "";
      const descripcion = (idxDesc >= 0 ? cols[idxDesc] : "").slice(0, 240);
      const fecha = normalizarFechaCsv(idxFecha >= 0 ? cols[idxFecha] : "", config.limitarAniosCalendario);
      const estTxt = (idxEst >= 0 ? cols[idxEst] : "pagado").toLowerCase();
      const estado = estTxt === "pendiente" || estTxt === "programado" ? estTxt : "pagado";

      const huella = crearHuellaMovimiento({ fecha, tipo, monto, categoria, descripcion, billeteraNombre });
      if (modo === "fusion" && huellas.has(huella)) { duplicados += 1; continue; }
      huellas.add(huella);
      parsed.push({ fecha, tipo, categoria, billeteraNombre, descripcion, estado, monto });
    }

    const catsNuevas = new Set(parsed.map((p) => p.categoria));
    const bilsNuevas = new Set(parsed.map((p) => p.billeteraNombre).filter(Boolean));

    if (dryRun) {
      return NextResponse.json({
        ok: true,
        preview: { nuevos: parsed.length, duplicados, categorias: catsNuevas.size, billeteras: bilsNuevas.size },
      });
    }

    await db.transaction(async (tx) => {
      if (modo === "reemplazo") {
        await tx.delete(transacciones).where(eq(transacciones.perfil_id, perfilActual.id));
      }
      for (const nombreBil of bilsNuevas) {
        const key = nombreBil.toLowerCase();
        if (!bilPorNombre.has(key)) {
          const [creada] = await tx
            .insert(billeteras)
            .values({ perfil_id: perfilActual.id, nombre: nombreBil, atajo: nombreBil.slice(0, 1).toLowerCase(), icono: "💳", orden: bilPorNombre.size })
            .onConflictDoNothing({ target: [billeteras.perfil_id, billeteras.nombre] })
            .returning();
          if (creada) bilPorNombre.set(key, creada.id);
        }
      }
      for (const p of parsed) {
        await tx.insert(categorias).values({ perfil_id: perfilActual.id, nombre: p.categoria, tipo: p.tipo, atajo: p.categoria.slice(0, 2).toLowerCase(), color: "#3b82f6" })
          .onConflictDoNothing({ target: [categorias.perfil_id, categorias.nombre] });
        const bilId = p.billeteraNombre ? bilPorNombre.get(p.billeteraNombre.toLowerCase()) ?? null : null;
        await tx.insert(transacciones).values({
          perfil_id: perfilActual.id, billetera_id: bilId, tipo: p.tipo, monto: p.monto.toFixed(2),
          categoria: p.categoria, descripcion: p.descripcion, fecha: p.fecha, estado: p.estado, eliminado: false,
        });
      }
    });

    return NextResponse.json({
      ok: true,
      mensaje: `CSV importado: ${parsed.length} nuevo(s), ${duplicados} duplicado(s) omitido(s).`,
      stats: { nuevos: parsed.length, duplicados, billeteras: bilsNuevas.size },
    });
  } catch (error) {
    console.error("Error en POST /api/importar/csv:", error);
    return NextResponse.json({ ok: false, error: "Error al procesar el archivo CSV." }, { status: 500 });
  }
}