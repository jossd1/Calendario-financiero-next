"use client";

import GeneralGraficoBolsa from "@/components/calendario/GeneralGraficoBolsa";
import type { EvolucionDiariaItem, EvolucionMensualItem } from "@/types/general";

interface GeneralGraficoEvolucionProps {
  evolucion: EvolucionMensualItem[];
  evolucionDiaria?: EvolucionDiariaItem[];
  moneda: string;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
}

export default function GeneralGraficoEvolucion({
  evolucion = [],
  evolucionDiaria = [],
  moneda,
  modoPrivacidad,
  paletaSobria,
}: GeneralGraficoEvolucionProps) {
  // 1. Usar diario si tiene datos; si no, usar mensual convertido
  const baseDiaria =
    Array.isArray(evolucionDiaria) && evolucionDiaria.length > 0
      ? evolucionDiaria
      : Array.isArray(evolucion) && evolucion.length > 0
      ? evolucion.map((m) => ({
          fecha_iso: `${m.mes_key}-01`,
          etiqueta: m.etiqueta,
          ingresos: m.ingresos,
          egresos: m.egresos,
          neto: m.neto,
          acumulado: m.acumulado,
        }))
      : [];

  if (baseDiaria.length === 0) {
    return (
      <div className="empty-state">
        No hay transacciones registradas en este entorno para graficar la evolución.
      </div>
    );
  }

  // 2. Si solo hay 1 movimiento, duplicamos el punto como mes inicial para que Chart.js dibuje la línea horizontal
  const datosFinales: EvolucionDiariaItem[] =
    baseDiaria.length === 1
      ? [{ ...baseDiaria[0], etiqueta: "Inicio", acumulado: 0 }, baseDiaria[0]]
      : baseDiaria;

  return (
    <GeneralGraficoBolsa
      evolucion={datosFinales}
      moneda={moneda}
      modoPrivacidad={modoPrivacidad}
      paletaSobria={paletaSobria}
    />
  );
}