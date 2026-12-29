"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analizarEntradaMonto } from "@/lib/atajos";
import { buildIsoDate, esFechaISOValida } from "@/lib/format";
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
  onCreado,
  onNotificar,
}: ProgramadosCreateFormProps) {
  const todasCats = useMemo(
    () => [...categoriasEgreso, ...categoriasIngreso],
    [categoriasEgreso, categoriasIngreso]
  );
  const catDefecto = categoriasEgreso[0] ?? categoriasIngreso[0] ?? null;

  const [entrada, setEntrada] = useState("");
  const [dia, setDia] = useState(hoyIso.slice(8, 10));
  const [mes, setMes] = useState(hoyIso.slice(5, 7));
  const [anio, setAnio] = useState(hoyIso.slice(0, 4));
  const [guardando, setGuardando] = useState(false);

  const entradaRef = useRef<HTMLInputElement | null>(null);
  const diaRef = useRef<HTMLInputElement | null>(null);
  const mesRef = useRef<HTMLInputElement | null>(null);
  const anioRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setAnio(hoyIso.slice(0, 4));
    setMes(hoyIso.slice(5, 7));
    setDia(hoyIso.slice(8, 10));
  }, [hoyIso]);

  useEffect(() => {
    const timer = setTimeout(() => entradaRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.tagName === "INPUT" || t?.tagName === "TEXTAREA") return;
      if (/^[0-9a-zA-Z]$/.test(e.key)) {
        entradaRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const analisis = useMemo(() => {
    const texto = entrada.trim();
    if (!texto) return null;
    const res = analizarEntradaMonto(texto, todasCats);
    if (res && res.monto) {
      return { monto: Number(res.monto), cat: res.cat, descripcion: res.descripcionExtra };
    }
    const partes = texto.split(/\s+/);
    const primerToken = partes[0].toLowerCase();
    const catSolo =
      todasCats.find((c) => Boolean(c.atajo) && c.atajo.trim().toLowerCase() === primerToken) ?? null;

    if (catSolo) {
      return { monto: 0, cat: catSolo, descripcion: partes.slice(1).join(" ") };
    }
    return { monto: 0, cat: null, descripcion: texto };
  }, [entrada, todasCats]);

  const catActiva = analisis?.cat ?? catDefecto;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fechaIso = buildIsoDate(Number(anio), Number(mes), Number(dia));
    if (!entrada.trim() || !analisis || !catActiva || !esFechaISOValida(fechaIso)) {
      onNotificar("error", "Verifica el recordatorio y que la fecha sea válida.");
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
          fecha: fechaIso,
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
      entradaRef.current?.focus();
    } catch {
      onNotificar("error", "Error de red al guardar pago pendiente.");
    } finally {
      setGuardando(false);
    }
  };

  const segStyle = {
    background: "transparent",
    border: "none",
    color: "var(--text-primary)",
    textAlign: "center" as const,
    outline: "none",
    fontSize: "0.82rem",
    padding: "7px 0",
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginBottom: "14px" }}
    >
      <div className="reg-input-wrap" style={{ flex: 1, minWidth: "210px" }}>
        <span
          className="cat-color-dot"
          style={{ marginLeft: "11px", backgroundColor: catActiva?.color ?? "#64748b" }}
          title={catActiva ? `Categoría: ${catActiva.nombre}` : "Categoría"}
        />
        <input
          ref={entradaRef}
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

      <div className="reg-input-wrap tabular-nums" style={{ padding: "0 8px", gap: "2px", alignItems: "center" }}>
        <input
          ref={diaRef}
          type="text"
          inputMode="numeric"
          maxLength={2}
          value={dia}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 2);
            setDia(v);
            if (v.length === 2) mesRef.current?.focus();
          }}
          style={{ ...segStyle, width: "24px" }}
          aria-label="Día"
          placeholder="DD"
        />
        <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>/</span>
        <input
          ref={mesRef}
          type="text"
          inputMode="numeric"
          maxLength={2}
          value={mes}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 2);
            setMes(v);
            if (v.length === 2) anioRef.current?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && mes === "") {
              e.preventDefault();
              diaRef.current?.focus();
            }
          }}
          style={{ ...segStyle, width: "24px" }}
          aria-label="Mes"
          placeholder="MM"
        />
        <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>/</span>
        <input
          ref={anioRef}
          type="text"
          inputMode="numeric"
          maxLength={4}
          value={anio}
          onChange={(e) => setAnio(e.target.value.replace(/\D/g, "").slice(0, 4))}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && anio === "") {
              e.preventDefault();
              mesRef.current?.focus();
            }
          }}
          style={{ ...segStyle, width: "40px" }}
          aria-label="Año"
          placeholder="AAAA"
        />
      </div>

      <button type="submit" disabled={guardando} className="btn btn-primary btn-sm">
        {guardando ? "..." : "+ Agregar"}
      </button>
    </form>
  );
}