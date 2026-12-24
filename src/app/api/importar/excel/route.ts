import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, categorias, transacciones } from "@/db/schema";
import { crearHuellaMovimiento } from "@/lib/export/dedupe";
import { esFechaISOValida, obtenerHoyPeruISO } from "@/lib/format";
import { obtenerPerfilActivo } from "@/lib/perfil";

function celdaTexto(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === "object" && "result" in val) return String(val.result ?? "");
  return String(val).trim();
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const dryRun = formData.get("dryRun") === "1";
    const modo = formData.get("modo") === "reemplazo" ? "reemplazo" : "fusion";
    const billeteraModo = String(formData.get("billeteraModo") ?? "propias");
    const billeteraDestinoId = Number(formData.get("billeteraDestinoId") ?? "0") || null;

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Archivo Excel no recibido." }, { status: 400 });
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const sheet = wb.getWorksheet("Movimientos") ?? wb.worksheets[0];
    if (!sheet || sheet.rowCount < 2) {
      return NextResponse.json({ ok: false, error: "La hoja Excel está vacía." }, { status: 400 });
    }

    const headers: string[] = [];
    sheet.getRow(1).eachCell((cell, col) => {
      headers[col] = celdaTexto(cell.value).toLowerCase();
    });

    const idxFecha = headers.findIndex((h) => h?.includes("fecha"));
    const idxTipo = headers.findIndex((h) => h?.includes("tipo"));
    const idxCat = headers.findIndex((h) => h?.includes("categor"));
    const idxBil = headers.findIndex((h) => h?.includes("billetera"));
    const idxDesc = headers.findIndex((h) => h?.includes("descrip"));
    const idxEst = headers.findIndex((h) => h?.includes("estado"));
    const idxMonto = headers.findIndex((h) => h?.includes("monto"));

    if (idxMonto < 1) {
      return NextResponse.json({ ok: false, error: "Falta la columna 'Monto'." }, { status: 400 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const bilExist = await db.select().from(billeteras).where(eq(billeteras.perfil_id, perfilActual.id));
    const txExist = await db.select().from(transacciones).where(eq(transacciones.perfil_id, perfilActual.id));

    const bilPorId = new Map(bilExist.map((b) => [b.id, b.nombre]));
    const bilPorNombre = new Map(bilExist.map((b) => [b.nombre.toLowerCase(), b.id]));
    const huellasActuales = new Set(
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

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const montoRaw = celdaTexto(row.getCell(idxMonto).value).replace(/[^0-9.,-]/g, "").replace(",", ".");
      const monto = Math.min(999999.99, Math.abs(Number(montoRaw)));
      if (!Number.isFinite(monto) || monto <= 0) continue;

      const fechaRaw = idxFecha > 0 ? celdaTexto(row.getCell(idxFecha).value).slice(0, 10) : "";
      const fecha = esFechaISOValida(fechaRaw) ? fechaRaw : obtenerHoyPeruISO();
      const tipoTxt = idxTipo > 0 ? celdaTexto(row.getCell(idxTipo).value).toLowerCase() : "egreso";
      const tipo = tipoTxt.includes("ing") ? "ingreso" : "egreso";
      const categoria = (idxCat > 0 ? celdaTexto(row.getCell(idxCat).value) : "Otros Gastos").slice(0, 60) || "Otros Gastos";
      const billeteraNombre = idxBil > 0 ? celdaTexto(row.getCell(idxBil).value).slice(0, 40) : "";
      const descripcion = idxDesc > 0 ? celdaTexto(row.getCell(idxDesc).value).slice(0, 240) : "";
      const estTxt = idxEst > 0 ? celdaTexto(row.getCell(idxEst).value).toLowerCase() : "pagado";
      const estado = estTxt === "pendiente" || estTxt === "programado" ? estTxt : "pagado";

      const huella = crearHuellaMovimiento({ fecha, tipo, monto, categoria, descripcion, billeteraNombre });
      if (modo === "fusion" && huellasActuales.has(huella)) {
        duplicados += 1;
        continue;
      }
      huellasActuales.add(huella);
      parsed.push({ fecha, tipo, categoria, billeteraNombre, descripcion, estado, monto });
    }

    const catsNuevas = new Set(parsed.map((p) => p.categoria));
    const bilsNuevas = new Set(parsed.map((p) => p.billeteraNombre).filter(Boolean));

    if (dryRun) {
      const conteo = new Map<string, number>();
      for (const p of parsed) {
        if (p.billeteraNombre) conteo.set(p.billeteraNombre, (conteo.get(p.billeteraNombre) ?? 0) + 1);
      }
      return NextResponse.json({
        ok: true,
        preview: {
          nuevos: parsed.length,
          duplicados,
          categorias: catsNuevas.size,
          billeteras: bilsNuevas.size,
          billeterasArchivo: Array.from(conteo.entries()).map(([nombre, cantidadMovimientos]) => ({
            nombre,
            icono: "💳",
            atajo: nombre.slice(0, 1).toLowerCase(),
            cantidadMovimientos,
          })),
        },
      });
    }

    await db.transaction(async (tx) => {
      if (modo === "reemplazo") {
        await tx.delete(transacciones).where(eq(transacciones.perfil_id, perfilActual.id));
      }

      if (billeteraModo === "propias") {
        for (const nombreBil of bilsNuevas) {
          const key = nombreBil.toLowerCase();
          if (!bilPorNombre.has(key)) {
            const [creada] = await tx
              .insert(billeteras)
              .values({
                perfil_id: perfilActual.id,
                nombre: nombreBil,
                atajo: nombreBil.slice(0, 1).toLowerCase(),
                icono: "💳",
                orden: bilPorNombre.size,
              })
              .onConflictDoNothing({ target: [billeteras.perfil_id, billeteras.nombre] })
              .returning();
            if (creada) bilPorNombre.set(key, creada.id);
          }
        }
      }

      for (const p of parsed) {
        await tx
          .insert(categorias)
          .values({
            perfil_id: perfilActual.id,
            nombre: p.categoria,
            tipo: p.tipo,
            atajo: p.categoria.slice(0, 2).toLowerCase(),
            color: "#3b82f6",
          })
          .onConflictDoNothing({ target: [categorias.perfil_id, categorias.nombre] });

        const bilId =
          billeteraModo === "a_perfil"
            ? null
            : billeteraModo === "todas_a_una"
            ? billeteraDestinoId
            : p.billeteraNombre
            ? bilPorNombre.get(p.billeteraNombre.toLowerCase()) ?? null
            : null;

        await tx.insert(transacciones).values({
          perfil_id: perfilActual.id,
          billetera_id: bilId,
          tipo: p.tipo,
          monto: p.monto.toFixed(2),
          categoria: p.categoria,
          descripcion: p.descripcion,
          fecha: p.fecha,
          estado: p.estado,
          eliminado: false,
        });
      }
    });

    return NextResponse.json({
      ok: true,
      mensaje: `Excel importado: ${parsed.length} nuevo(s), ${duplicados} duplicado(s) omitido(s).`,
      stats: { nuevos: parsed.length, duplicados, billeteras: bilsNuevas.size },
    });
  } catch (error) {
    console.error("Error en POST /api/importar/excel:", error);
    return NextResponse.json({ ok: false, error: "Error al procesar el archivo Excel." }, { status: 500 });
  }
}