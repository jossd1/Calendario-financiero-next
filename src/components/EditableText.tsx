"use client";

import type { TextosUI } from "@/types";

interface EditableTextProps {
  clave: string;
  textos: TextosUI;
  editMode?: boolean;
  onGuardarTexto?: (clave: string, nuevoValor: string) => void;
}

export default function EditableText({ clave, textos }: EditableTextProps) {
  const valorActual = textos[clave] ?? "";
  if (!valorActual) return null;
  return <>{valorActual}</>;
}