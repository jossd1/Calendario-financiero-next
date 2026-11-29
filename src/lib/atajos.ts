import type { CategoriaDTO, SubperfilDTO } from "@/types";

export interface ResultadoAtajo {
  monto: string | null;
  sufijo: string;
  cat: CategoriaDTO | null;
  subperfil: SubperfilDTO | null;
  subperfilInvalido: string | null;
}

export function analizarEntradaMonto(
  montoTexto: string,
  todasCategorias: CategoriaDTO[],
  subperfiles: SubperfilDTO[] = []
): ResultadoAtajo | null {
  const texto = montoTexto.trim();
  if (!texto) return null;

  const buscarCat = (suf: string) =>
    suf
      ? todasCategorias.find(
          (c) => Boolean(c.atajo) && c.atajo.trim().toLowerCase() === suf
        ) ?? null
      : null;

  const buscarSub = (tok: string) =>
    tok
      ? subperfiles.find(
          (s) => Boolean(s.atajo) && s.atajo.trim().toLowerCase() === tok
        ) ?? null
      : null;

  // Opción A: [monto][cat][espacio][atajo subperfil (letra o número)]
  const mEspacioFin = texto.match(
    /^(\d+(?:[.,]\d{1,2})?)\s*([a-zA-Z]*)\s+([a-zA-Z0-9]+)$/
  );
  if (mEspacioFin) {
    const monto = mEspacioFin[1].replace(",", ".");
    const sufijo = (mEspacioFin[2] ?? "").trim().toLowerCase();
    const subTok = mEspacioFin[3].toLowerCase();
    const sub = buscarSub(subTok);
    return {
      monto,
      sufijo,
      cat: buscarCat(sufijo),
      subperfil: sub,
      subperfilInvalido: sub ? null : subTok,
    };
  }

  // Opción B: [solo letra prefijo subperfil][monto][cat]
  const mPrefijoLetra = texto.match(/^([a-zA-Z]+)(\d+(?:[.,]\d{1,2})?)\s*(.*)$/);
  if (mPrefijoLetra) {
    const pref = mPrefijoLetra[1].toLowerCase();
    const monto = mPrefijoLetra[2].replace(",", ".");
    const sufijo = (mPrefijoLetra[3] ?? "").trim().toLowerCase();
    const sub = buscarSub(pref);
    return {
      monto,
      sufijo,
      cat: buscarCat(sufijo),
      subperfil: sub,
      subperfilInvalido: sub ? null : pref,
    };
  }

  // Clásico: [monto][atajo categoría]
  const match = texto.match(/^(\d+(?:[.,]\d{1,2})?)\s*(.*)$/);
  if (!match) {
    return {
      monto: null,
      sufijo: texto.toLowerCase(),
      cat: null,
      subperfil: null,
      subperfilInvalido: null,
    };
  }

  const monto = match[1].replace(",", ".");
  const sufijo = (match[2] ?? "").trim().toLowerCase();

  return {
    monto,
    sufijo,
    cat: buscarCat(sufijo),
    subperfil: null,
    subperfilInvalido: null,
  };
}