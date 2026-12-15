"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VistaCalendario } from "@/types";

interface UseModoEnfoqueParams {
  algunModalAbierto: boolean;
  vista: VistaCalendario;
  onSalirVistaGeneral: () => void;
}

export function useModoEnfoque({
  algunModalAbierto,
  vista,
  onSalirVistaGeneral,
}: UseModoEnfoqueParams) {
  const [modoEnfoque, setModoEnfoque] = useState(false);
  const [notchLeft, setNotchLeft] = useState<number | null>(null);
  const zenBtnRef = useRef<HTMLButtonElement | null>(null);
  const calPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!modoEnfoque) return;
    const recalcular = () => {
      if (zenBtnRef.current && calPanelRef.current) {
        const b = zenBtnRef.current.getBoundingClientRect();
        const c = calPanelRef.current.getBoundingClientRect();
        setNotchLeft(Math.round(b.left - c.left - 7));
      }
    };
    recalcular();
    window.addEventListener("resize", recalcular);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !algunModalAbierto) setModoEnfoque(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", recalcular);
      window.removeEventListener("keydown", onEsc);
    };
  }, [modoEnfoque, algunModalAbierto]);

  const toggleModoEnfoque = useCallback(() => {
    if (vista === "general") onSalirVistaGeneral();
    setModoEnfoque((v) => !v);
  }, [vista, onSalirVistaGeneral]);

  return { modoEnfoque, notchLeft, zenBtnRef, calPanelRef, toggleModoEnfoque };
}