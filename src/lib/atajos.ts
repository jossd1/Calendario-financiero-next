import type { BilleteraDTO, CategoriaDTO } from "@/types";

export interface ResultadoAtajo {
  monto: string | null;
  sufijo: string;
  cat: CategoriaDTO | null;
  billetera: BilleteraDTO | null;
  billeteraInvalida: string | null;
  descripcionExtra: string;
}

function resolverAtajoYDescripcion(
  letrasPegadas: string,
  restoTexto: string,
  buscarCat: (suf: string) => CategoriaDTO | null
): { sufijo: string; cat: CategoriaDTO | null; descripcionExtra: string } {
  const pegadas = (letrasPegadas ?? "").trim().toLowerCase();
  const resto = (restoTexto ?? "").trim();

  // Caso 1: letras pegadas al monto (ej. 12al cena)
  if (pegadas) {
    return {
      sufijo: pegadas,
      cat: buscarCat(pegadas),
      descripcionExtra: resto,
    };
  }

  // Caso 2: espacio tras el monto (ej. 12 al cena  O  12 cena)
  if (resto) {
    const partes = resto.split(/\s+/);
    const primerToken = partes[0].toLowerCase();
    const catEncontrada = buscarCat(primerToken);

    if (catEncontrada) {
      return {
        sufijo: primerToken,
        cat: catEncontrada,
        descripcionExtra: partes.slice(1).join(" "),
      };
    }

    // No es atajo (ej. "Cena"): todo es descripción y se usa la categoría por defecto
    return {
      sufijo: "",
      cat: null,
      descripcionExtra: resto,
    };
  }

  return {
    sufijo: "",
    cat: null,
    descripcionExtra: "",
  };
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

  // Caso: entrada de solo letras (ej. "d" para billetera o "al" para fijar categoría por defecto)
  if (/^[a-zA-Z]+$/.test(texto)) {
    const soloLetras = texto.toLowerCase();
    const bilSolo = buscarBilletera(soloLetras);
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

    const catSola = buscarCat(soloLetras);
    if (catSola) {
      return {
        monto: null,
        sufijo: soloLetras,
        cat: catSola,
        billetera: null,
        billeteraInvalida: null,
        descripcionExtra: "",
      };
    }
  }

  // Prefijo billetera (letras antes del número): [prefijo][monto][catPegada?][ espacio + resto ]
  const mPrefijo = texto.match(
    /^([a-zA-Z]+)(\d+(?:[.,]\d{1,2})?)([a-zA-Z]*)(?:\s+(.*))?$/
  );
  if (mPrefijo) {
    const pref = mPrefijo[1].toLowerCase();
    const monto = mPrefijo[2].replace(",", ".");
    const bil = buscarBilletera(pref);
    const { sufijo, cat, descripcionExtra } = resolverAtajoYDescripcion(
      mPrefijo[3] ?? "",
      mPrefijo[4] ?? "",
      buscarCat
    );

    return {
      monto,
      sufijo,
      cat,
      billetera: bil,
      billeteraInvalida: bil ? null : pref,
      descripcionExtra,
    };
  }

  // Clásico (sin prefijo de billetera): [monto][catPegada?][ espacio + resto ]
  const mClasico = texto.match(
    /^(\d+(?:[.,]\d{1,2})?)([a-zA-Z]*)(?:\s+(.*))?$/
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
  const { sufijo, cat, descripcionExtra } = resolverAtajoYDescripcion(
    mClasico[2] ?? "",
    mClasico[3] ?? "",
    buscarCat
  );

  return {
    monto,
    sufijo,
    cat,
    billetera: null,
    billeteraInvalida: null,
    descripcionExtra,
  };
}