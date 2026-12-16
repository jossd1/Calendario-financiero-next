"use client";

import { useCallback, useState } from "react";
import type { FlashMensaje } from "@/types";

export interface BottomToast {
  id: string;
  texto: string;
}

export function useToasts() {
  const [flashes, setFlashes] = useState<FlashMensaje[]>([]);
  const [bottomToasts, setBottomToasts] = useState<BottomToast[]>([]);

  const notificar = useCallback((tipo: "success" | "error", texto: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setFlashes([{ id, tipo, texto }]);
    setTimeout(() => {
      setFlashes((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const cerrarFlash = useCallback((id: string) => {
    setFlashes((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const lanzarToastSutil = useCallback((texto: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setBottomToasts([{ id, texto }]);
    setTimeout(() => {
      setBottomToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  return { flashes, bottomToasts, notificar, cerrarFlash, lanzarToastSutil };
}