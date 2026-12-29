"use client";

import { useEffect, useMemo, useState } from "react";
import { analizarEntradaMonto } from "@/lib/atajos";
import type { CategoriaDTO } from "@/types";

interface ProgramadosCreateFormProps {
  moneda: string;
  categoriasEgreso: CategoriaDTO[];
  categoriasIngreso: CategoriaDTO[];
  hoyIso: string;
  limitarAnios: boolean;
  onCreado: () => Promise<void>;
  onNotificar: (tipo: "success" | "error", texto: string) => void;
}

export default function ProgramadosCreateForm({
  categoriasEgreso,
  categoriasIngreso,
  hoyIso,
  limitarAnios,
  onCreado,
  onNotificar,
}: ProgramadosCreateFormProps) {
  const todasCats = useMemo(
    () => [...categoriasEgreso, ...categoriasIngreso],
    [categoriasEgreso, categoriasIngreso]
  );
  const catDefecto = categoriasEgreso[0] ?? categoriasIngreso[0] ?? null;

  const [entrada, setEntrada] = useState("");
  const [fecha, setFecha] = useState(hoyIso);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setFecha(hoyIso);
  }, [hoyIso]);

  const analisis = useMemo(() => {
    const texto = entrada.trim();
    if (!texto) return null;
    const res = analizarEntradaMonto(texto, todasCats);
    if (res && res.monto) {
      return {
        monto: Number(res.monto),
        cat: res.cat,
        descripcion: res.descripcionExtra,
      };
    }
    const partes = texto.split(/\s+/);
    const primerToken = partes[0].toLowerCase();
    const catSolo =
      todasCats.find((c) => Boolean(c.atajo) && c.atajo.trim().toLowerCase() === primerToken) ?? null;

    if (catSolo) {
      return {
        monto: 0,
        cat: catSolo,
        descripcion: partes.slice(1).join(" "),
      };
    }
    return {
      monto: 0,
      cat: null,
      descripcion: texto,
    };
  }, [entrada, todasCats]);

  const catActiva = analisis?.cat ?? catDefecto;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entrada.trim() || !analisis || !catActiva || !fecha) {
      onNotificar("error", "Escribe un recordatorio o monto (ej. 12al cena o destornillador).");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch("/api/transacciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: catActiva.tipo,
          monto: analisis.monto.toFixed(2),
          categoria: catActiva.nombre,
          descripcion: analisis.descripcion,
          fecha,
          estado: "programado",
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        onNotificar("error", data.error ?? "No se pudo guardar.");
        return;
      }
      setEntrada("");
      onNotificar("success", "Pago pendiente guardado.");
      await onCreado();
    } catch {
      onNotificar("error", "Error de red al guardar pago pendiente.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: "flex",
        gap: "8px",
        alignItems: "center",
        flexWrap: "wrap",
        marginBottom: "14px",
      }}
    >
      <div className="reg-input-wrap" style={{ flex: 1, minWidth: "210px" }}>
        <span
          className="cat-color-dot"
          style={{
            marginLeft: "11px",
            backgroundColor: catActiva?.color ?? "#64748b",
          }}
          title={catActiva ? `Categoría: ${catActiva.nombre}` : "Categoría"}
        />
        <input
          type="text"
          autoComplete="off"
          placeholder="12al comentario o recordatorio..."
          value={entrada}
          onChange={(e) => setEntrada(e.target.value)}
          className="input-control"
          style={{ padding: "7px 10px", fontSize: "0.84rem" }}
          required
        />
      </div>

      <input
        type="date"
        min={limitarAnios ? "2000-01-01" : undefined}
        max={limitarAnios ? "3000-12-31" : undefined}
        value={fecha}
        onChange={(e) => setFecha(e.target.value)}
        className="input-control tabular-nums"
        style={{ width: "145px", padding: "7px 8px", fontSize: "0.82rem" }}
        required
      />

      <button type="submit" disabled={guardando} className="btn btn-primary btn-sm">
        {guardando ? "..." : "+ Agregar"}
      </button>
    </form>
  );
}