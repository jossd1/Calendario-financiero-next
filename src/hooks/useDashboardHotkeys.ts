"use client";

import { useEffect } from "react";
import type { VistaCalendario } from "@/types";

interface UseDashboardHotkeysParams {
  algunModalAbierto: boolean;
  vista: VistaCalendario;
  enVistaTodos: boolean;
  onToggleBuscador: () => void;
  onMoverDiaFlecha: (deltaDias: number) => void;
  onTeclaDirecta: (key: string) => void;
}

export function useDashboardHotkeys({
  algunModalAbierto,
  vista,
  enVistaTodos,
  onToggleBuscador,
  onMoverDiaFlecha,
  onTeclaDirecta,
}: UseDashboardHotkeysParams) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onToggleBuscador();
        return;
      }

      if (algunModalAbierto || e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const enCampo =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (enCampo) return;

      if (vista === "mensual" || vista === "semana" || vista === "dia") {
        if (e.key === "ArrowLeft") { e.preventDefault(); onMoverDiaFlecha(-1); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); onMoverDiaFlecha(1); return; }
        if (e.key === "ArrowUp") { e.preventDefault(); onMoverDiaFlecha(-7); return; }
        if (e.key === "ArrowDown") { e.preventDefault(); onMoverDiaFlecha(7); return; }
      }

      if (!enVistaTodos && vista !== "general" && /^[0-9a-zA-Z.,]$/.test(e.key)) {
        e.preventDefault();
        onTeclaDirecta(e.key);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    algunModalAbierto,
    enVistaTodos,
    onMoverDiaFlecha,
    onTeclaDirecta,
    onToggleBuscador,
    vista,
  ]);
}