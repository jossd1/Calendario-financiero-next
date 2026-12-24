"use client";

import { useEffect } from "react";
import type { VistaCalendario } from "@/types";

interface UseDashboardHotkeysParams {
  algunModalAbierto: boolean;
  vista: VistaCalendario;
  enVistaTodos: boolean;
  onRotarBilletera?: (delta: number) => void;
  onToggleBuscador: () => void;
  onToggleTodosBilleteras?: () => void;
  onMoverDiaFlecha: (deltaDias: number) => void;
  onSaltoPeriodo: (direccion: -1 | 1) => void;
  onIrHoy: () => void;
  onTeclaDirecta: (key: string) => void;
}

export function useDashboardHotkeys({
  algunModalAbierto,
  vista,
  enVistaTodos,
  onRotarBilletera,
  onToggleBuscador,
  onToggleTodosBilleteras,
  onMoverDiaFlecha,
  onSaltoPeriodo,
  onIrHoy,
  onTeclaDirecta,
}: UseDashboardHotkeysParams) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const conCtrl = e.ctrlKey || e.metaKey;

      if (conCtrl && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onToggleBuscador();
        return;
      }

      if (conCtrl && e.key.toLowerCase() === "i") {
        e.preventDefault();
        onIrHoy();
        return;
      }

      if (conCtrl && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        onSaltoPeriodo(e.key === "ArrowLeft" ? -1 : 1);
        return;
      }

      if (conCtrl && e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        onToggleTodosBilleteras?.();
        return;
      }

      if (conCtrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        onRotarBilletera?.(e.key === "ArrowUp" ? -1 : 1);
        return;
      }

      if (algunModalAbierto || conCtrl || e.altKey) return;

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
    onIrHoy,
    onMoverDiaFlecha,
    onSaltoPeriodo,
    onTeclaDirecta,
    onToggleBuscador,
    vista,
  ]);
}