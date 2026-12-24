import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { billeteras, categorias, transacciones } from "@/db/schema";
import { formatearHoraLima, obtenerHoyPeruISO } from "@/lib/format";
import { obtenerMonedaInfo } from "@/lib/monedas";
import { obtenerPerfilActivo } from "@/lib/perfil";
import { estaAppBloqueada } from "@/lib/pin";

function estilizarCabecera(sheet: ExcelJS.Worksheet, colorHex: string) {
  const row = sheet.getRow(1);
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: colorHex } };
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
  sheet.views = [{ state: "frozen", ySplit: 1 }];
}

export async function GET() {
  try {
    if (await estaAppBloqueada()) {
      return NextResponse.json({ ok: false, error: "Sesión bloqueada por PIN." }, { status: 401 });
    }

    const { perfilActual } = await obtenerPerfilActivo();
    const monedaInfo = obtenerMonedaInfo(perfilActual.moneda);

    const listaBil = await db
      .select()
      .from(billeteras)
      .where(eq(billeteras.perfil_id, perfilActual.id))
      .orderBy(asc(billeteras.orden), asc(billeteras.id));
    const mapaBil = new Map(listaBil.map((b) => [b.id, b.nombre]));

    const listaCat = await db
      .select()
      .from(categorias)
      .where(eq(categorias.perfil_id, perfilActual.id))
      .orderBy(asc(categorias.nombre));

    const listaTx = await db
      .select()
      .from(transacciones)
      .where(
        and(
          eq(transacciones.perfil_id, perfilActual.id),
          eq(transacciones.eliminado, false),
          gt(transacciones.monto, "0")
        )
      )
      .orderBy(desc(transacciones.fecha), desc(transacciones.id));

    const wb = new ExcelJS.Workbook();
    wb.creator = "Calendario Financiero";
    wb.created = new Date();

    const sMov = wb.addWorksheet("Movimientos");
    sMov.columns = [
      { header: "Fecha", key: "fecha", width: 13 },
      { header: "Hora", key: "hora", width: 11 },
      { header: "Tipo", key: "tipo", width: 11 },
      { header: "Categoría", key: "categoria", width: 20 },
      { header: "Billetera", key: "billetera", width: 18 },
      { header: "Descripción", key: "descripcion", width: 34 },
      { header: "Estado", key: "estado", width: 13 },
      { header: `Monto (${monedaInfo.simbolo})`, key: "monto", width: 15 },
    ];
    estilizarCabecera(sMov, "FF0D2342");

    for (const f of listaTx) {
      const row = sMov.addRow({
        fecha: String(f.fecha),
        hora: formatearHoraLima(f.creado_en),
        tipo: f.tipo === "ingreso" ? "Ingreso" : "Egreso",
        categoria: f.categoria,
        billetera: f.billetera_id ? mapaBil.get(f.billetera_id) ?? "" : "",
        descripcion: f.descripcion ?? "",
        estado: f.estado ?? "pagado",
        monto: Number(f.monto),
      });
      row.getCell("monto").numFmt = "#,##0.00";
    }

    const sBil = wb.addWorksheet("Billeteras");
    sBil.columns = [
      { header: "Icono", key: "icono", width: 8 },
      { header: "Nombre", key: "nombre", width: 24 },
      { header: "Atajo", key: "atajo", width: 10 },
    ];
    estilizarCabecera(sBil, "FF162447");
    for (const b of listaBil) {
      sBil.addRow({ icono: b.icono, nombre: b.nombre, atajo: b.atajo });
    }

    const sCat = wb.addWorksheet("Categorías");
    sCat.columns = [
      { header: "Nombre", key: "nombre", width: 24 },
      { header: "Tipo", key: "tipo", width: 12 },
      { header: "Atajo", key: "atajo", width: 10 },
      { header: "Color", key: "color", width: 12 },
    ];
    estilizarCabecera(sCat, "FF0F2942");
    for (const c of listaCat) {
      sCat.addRow({
        nombre: c.nombre,
        tipo: c.tipo === "ingreso" ? "Ingreso" : "Egreso",
        atajo: c.atajo ?? "",
        color: c.color,
      });
    }

    const buffer = await wb.xlsx.writeBuffer();
    const slug = perfilActual.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const nombreArchivo = `finanzas_${slug || "perfil"}_${obtenerHoyPeruISO()}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
        "X-Export-Count": String(listaTx.length),
      },
    });
  } catch (error) {
    console.error("Error en GET /api/exportar/excel:", error);
    return NextResponse.json(
      { ok: false, error: "Error al generar el archivo Excel." },
      { status: 500 }
    );
  }
}