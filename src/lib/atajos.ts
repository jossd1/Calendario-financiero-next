import type { BilleteraDTO, CategoriaDTO } from "@/types";

export interface ResultadoAtajo {
  monto: string | null;
  sufijo: string;
  cat: CategoriaDTO | null;
  billetera: BilleteraDTO | null;
  billeteraInvalida: string | null;
}

export function analizarEntradaMonto(
  montoTexto: string,
  todasCategorias: CategoriaDTO[],
  billeteras: BilleteraDTO[] = []
): ResultadoAtajo | null {
  const texto = montoTexto.trim();
  if (!texto) return null;

  const buscarCat = (suf: string) =>
    suf
      ? todasCategorias.find(
          (c) => Boolean(c.atajo) && c.atajo.trim().toLowerCase() === suf
        ) ?? null
      : null;

  const buscarBilletera = (tok: string) =>
    tok
      ? billeteras.find(
          (b) => Boolean(b.atajo) && b.atajo.trim().toLowerCase() === tok
        ) ?? null
      : null;

  // Opción A: [monto][cat][espacio][atajo billetera (letra o número)]
  const mEspacioFin = texto.match(
    /^(\d+(?:[.,]\d{1,2})?)\s*([a-zA-Z]*)\s+([a-zA-Z0-9]+)$/
  );
  if (mEspacioFin) {
    const monto = mEspacioFin[1].replace(",", ".");
    const sufijo = (mEspacioFin[2] ?? "").trim().toLowerCase();
    const bilTok = mEspacioFin[3].toLowerCase();
    const bil = buscarBilletera(bilTok);
    return {
      monto,
      sufijo,
      cat: buscarCat(sufijo),
      billetera: bil,
      billeteraInvalida: bil ? null : bilTok,
    };
  }

  // Opción B: [solo letra prefijo billetera][monto][cat]
  const mPrefijoLetra = texto.match(/^([a-zA-Z]+)(\d+(?:[.,]\d{1,2})?)\s*(.*)$/);
  if (mPrefijoLetra) {
    const pref = mPrefijoLetra[1].toLowerCase();
    const monto = mPrefijoLetra[2].replace(",", ".");
    const sufijo = (mPrefijoLetra[3] ?? "").trim().toLowerCase();
    const bil = buscarBilletera(pref);
    return {
      monto,
      sufijo,
      cat: buscarCat(sufijo),
      billetera: bil,
      billeteraInvalida: bil ? null : pref,
    };
  }

  // Clásico: [monto][atajo categoría]
  const match = texto.match(/^(\d+(?:[.,]\d{1,2})?)\s*(.*)$/);
  if (!match) {
    return {
      monto: null,
      sufijo: texto.toLowerCase(),
      cat: null,
      billetera: null,
      billeteraInvalida: null,
    };
  }

  const monto = match[1].replace(",", ".");
  const sufijo = (match[2] ?? "").trim().toLowerCase();

  return {
    monto,
    sufijo,
    cat: buscarCat(sufijo),
    billetera: null,
    billeteraInvalida: null,
  };
}