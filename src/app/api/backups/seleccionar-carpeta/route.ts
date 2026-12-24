import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { estaAppBloqueada } from "@/lib/pin";

const execFileAsync = promisify(execFile);

export async function POST() {
  try {
    if (await estaAppBloqueada()) {
      return NextResponse.json({ ok: false, error: "Sesión bloqueada por PIN." }, { status: 401 });
    }

    const plataforma = process.platform;
    let ruta = "";

    if (plataforma === "linux") {
      try {
        const { stdout } = await execFileAsync("zenity", [
          "--file-selection",
          "--directory",
          "--title=Seleccionar carpeta de respaldos",
        ]);
        ruta = stdout.trim();
      } catch {
        const { stdout } = await execFileAsync("kdialog", [
          "--getexistingdirectory",
          process.env.HOME ?? ".",
        ]);
        ruta = stdout.trim();
      }
    } else if (plataforma === "darwin") {
      const { stdout } = await execFileAsync("osascript", [
        "-e",
        'POSIX path of (choose folder with prompt "Seleccionar carpeta de respaldos")',
      ]);
      ruta = stdout.trim();
    } else if (plataforma === "win32") {
      const script =
        "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; if ($f.ShowDialog() -eq 'OK') { $f.SelectedPath }";
      const { stdout } = await execFileAsync("powershell", ["-NoProfile", "-Command", script]);
      ruta = stdout.trim();
    } else {
      return NextResponse.json(
        { ok: false, error: "Selector nativo no disponible en este sistema." },
        { status: 400 }
      );
    }

    if (!ruta) {
      return NextResponse.json({ ok: true, cancelado: true });
    }
    return NextResponse.json({ ok: true, ruta });
  } catch {
    return NextResponse.json({ ok: true, cancelado: true });
  }
}