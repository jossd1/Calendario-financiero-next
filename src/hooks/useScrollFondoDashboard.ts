"use client";

import { useEffect, useState } from "react";

export function useScrollFondoDashboard(margenPx = 48): boolean {
  const [alFinal, setAlFinal] = useState(false);

  useEffect(() => {
    const verificar = () => {
      const doc = document.documentElement;
      const scrollActual = window.scrollY + window.innerHeight;
      const alturaTotal = doc.scrollHeight;
      setAlFinal(alturaTotal <= window.innerHeight + 10 || scrollActual >= alturaTotal - margenPx);
    };

    verificar();
    window.addEventListener("scroll", verificar, { passive: true });
    window.addEventListener("resize", verificar);
    return () => {
      window.removeEventListener("scroll", verificar);
      window.removeEventListener("resize", verificar);
    };
  }, [margenPx]);

  return alFinal;
}