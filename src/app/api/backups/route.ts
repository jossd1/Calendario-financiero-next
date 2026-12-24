import { NextRequest, NextResponse } from "next/server";
import { crearRespaldoLocal, listarRespaldosLocales } from "@/lib/backups";
import { obtenerPerfilActivo } from "@/lib/perfil";
import { estaAppBloqueada } from "@/lib/pin";

export async function GET(request: NextRequest) {
  try {
    if (await estaAppBloqueada()) {
      return NextResponse.json({ ok: false, error: "Sesión bloqueada por PIN." }, { status: 401 });
    }
    const ruta = request.nextUrl.searchParams.get("ruta");
    const info = await listarRespaldosLocales(ruta);
    return NextResponse.json({ ok: true, ...info });
  } catch (error) {
    console.error("Error en GET /api/backups:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo leer la carpeta de respaldos." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (await estaAppBloqueada()) {
      return NextResponse.json({ ok: false, error: "Sesión bloqueada por PIN." }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const { perfilActual } = await obtenerPerfilActivo();
    const resultado = await crearRespaldoLocal({
      perfilActual,
      rutaManual: body.ruta,
      maxRetencion: body.maxRetencion,
    });
    return NextResponse.json({ ok: true, respaldo: resultado });
  } catch (error) {
    console.error("Error en POST /api/backups:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo crear el respaldo local. Verifica que la ruta exista y tenga permisos." },
      { status: 500 }
    );
  }
}