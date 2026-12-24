export interface HuellaInput {
  fecha: string;
  tipo: string;
  monto: number | string;
  categoria?: string | null;
  descripcion?: string | null;
  billeteraNombre?: string | null;
}

export function crearHuellaMovimiento(tx: HuellaInput): string {
  const fecha = String(tx.fecha ?? "").trim().slice(0, 10);
  const tipo = tx.tipo === "ingreso" ? "ingreso" : "egreso";
  const monto = Number(tx.monto ?? 0).toFixed(2);
  const cat = String(tx.categoria ?? "").trim().toLowerCase();
  const desc = String(tx.descripcion ?? "").trim().toLowerCase();
  const bil = String(tx.billeteraNombre ?? "").trim().toLowerCase();
  return `${fecha}|${tipo}|${monto}|${cat}|${desc}|${bil}`;
}

export function crearHuellaBancaria(tx: {
  fecha: string;
  tipo: string;
  monto: number | string;
  descripcion?: string | null;
}): string {
  const fecha = String(tx.fecha ?? "").trim().slice(0, 10);
  const tipo = tx.tipo === "ingreso" ? "ingreso" : "egreso";
  const monto = Number(tx.monto ?? 0).toFixed(2);
  const desc = String(tx.descripcion ?? "").trim().toLowerCase();
  return `${fecha}|${tipo}|${monto}|${desc}`;
}