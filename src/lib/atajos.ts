import type { BilleteraDTO, CategoriaDTO } from "@/types";

export interface ResultadoAtajo {
  monto: string | null;
  sufijo: string;
  cat: CategoriaDTO | null;
  billetera: BilleteraDTO | null;
  billeteraInvalida: string | null;
  descripcionExtra: string;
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

  // Caso: prefijo solo letras antes de digitar monto (ej. "d")
  if (/^[a-zA-Z]+$/.test(texto)) {
    const bilSolo = buscarBilletera(texto.toLowerCase());
    if (bilSolo) {
      return {
        monto: null,
        sufijo: "",
        cat: null,
        billetera: bilSolo,
        billeteraInvalida: null,
        descripcionExtra: "",
      };
    }
  }

  // Prefijo billetera (solo letras): [prefijo][monto][cat?][ espacio + descripción ]
  const mPrefijo = texto.match(
    /^([a-zA-Z]+)(\d+(?:[.,]\d{1,2})?)\s*([a-zA-Z]*)(?:\s+(.*))?$/
  );
  if (mPrefijo) {
    const pref = mPrefijo[1].toLowerCase();
    const monto = mPrefijo[2].replace(",", ".");
    const sufijo = (mPrefijo[3] ?? "").trim().toLowerCase();
    const descripcionExtra = (mPrefijo[4] ?? "").trim();
    const bil = buscarBilletera(pref);
    return {
      monto,
      sufijo,
      cat: buscarCat(sufijo),
      billetera: bil,
      billeteraInvalida: bil ? null : pref,
      descripcionExtra,
    };
  }

  // Clásico: [monto][cat?][ espacio + descripción ]
  const mClasico = texto.match(
    /^(\d+(?:[.,]\d{1,2})?)\s*([a-zA-Z]*)(?:\s+(.*))?$/
  );
  if (!mClasico) {
    return {
      monto: null,
      sufijo: texto.toLowerCase(),
      cat: null,
      billetera: null,
      billeteraInvalida: null,
      descripcionExtra: "",
    };
  }

  const monto = mClasico[1].replace(",", ".");
  const sufijo = (mClasico[2] ?? "").trim().toLowerCase();
  const descripcionExtra = (mClasico[3] ?? "").trim();

  return {
    monto,
    sufijo,
    cat: buscarCat(sufijo),
    billetera: null,
    billeteraInvalida: null,
    descripcionExtra,
  };
}