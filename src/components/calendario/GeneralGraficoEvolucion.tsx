"use client";

import GeneralGraficoBolsa from "@/components/calendario/GeneralGraficoBolsa";
import type { EvolucionDiariaItem, EvolucionMensualItem } from "@/types/general";

interface GeneralGraficoEvolucionProps {
  evolucion: EvolucionMensualItem[];
  evolucionDiaria: EvolucionDiariaItem[];
  moneda: string;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
}

export default function GeneralGraficoEvolucion({
  evolucion,
  evolucionDiaria,
  moneda,
  modoPrivacidad,
  paletaSobria,
}: GeneralGraficoEvolucionProps) {
  if (evolucion.length === 0) {
    return (
      <div className="empty-state">
        Aún no hay suficientes meses registrados para graficar la evolución histórica.
      </div>
    );
  }

  return (
    <GeneralGraficoBolsa
      evolucion={evolucionDiaria}
      moneda={moneda}
      modoPrivacidad={modoPrivacidad}
      paletaSobria={paletaSobria}
    />
  );
}