"use client";

import { useEffect, useState } from "react";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import { obtenerMonedaInfo } from "@/lib/monedas";
import type { CategoriaDTO, TipoMovimiento } from "@/types";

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
  moneda,
  categoriasEgreso,
  categoriasIngreso,
  hoyIso,
  limitarAnios,
  onCreado,
  onNotificar,
}: ProgramadosCreateFormProps) {
  const todasCats = [...categoriasEgreso, ...categoriasIngreso];
  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState(
    categoriasEgreso[0]?.nombre ?? categoriasIngreso[0]?.nombre ?? ""
  );
  const [fecha, setFecha] = useState(hoyIso);
  const [descripcion, setDescripcion] = useState("");
  const [estadoNuevo, setEstadoNuevo] = useState<"pendiente" | "programado">(
    "pendiente"
  );
  const [guardando, setGuardando] = useState(false);

  const { simbolo } = obtenerMonedaInfo(moneda);

  useEffect(() => {
    setFecha(hoyIso);
  }, [hoyIso]);

  useEffect(() => {
    if (todasCats.length > 0 && !todasCats.some((c) => c.nombre === categoria)) {
      setCategoria(todasCats[0].nombre);
    }
  }, [todasCats, categoria]);

  const opcionesCat: CustomSelectOption[] = [
    ...categoriasEgreso.map((c) => ({
      value: c.nombre,
      label: c.nombre,
      color: c.color || "#ef4444",
      grupo: "Egresos",
    })),
    ...categoriasIngreso.map((c) => ({
      value: c.nombre,
      label: c.nombre,
      color: c.color || "#10b981",
      grupo: "Ingresos",
    })),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const montoNum = Number(monto.replace(",", "."));
    const catElegida = todasCats.find((c) => c.nombre === categoria);
    const tipoFinal: TipoMovimiento = catElegida?.tipo ?? "egreso";

    if (!Number.isFinite(montoNum) || montoNum <= 0 || !categoria || !fecha) {
      onNotificar("error", "Completa monto, categoría y fecha válidos.");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch("/api/transacciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tipoFinal,
          monto: montoNum.toFixed(2),
          categoria,
          descripcion,
          fecha,
          estado: estadoNuevo,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        onNotificar("error", data.error ?? "No se pudo guardar.");
        return;
      }
      setMonto("");
      setDescripcion("");
      onNotificar(
        "success",
        `${estadoNuevo === "programado" ? "Programado" : "Pendiente"} registrado.`
      );
      await onCreado();
    } catch {
      onNotificar("error", "Error de red al guardar pendiente/programado.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1px solid var(--border-hairline)",
        borderRadius: "10px",
        padding: "12px",
        marginBottom: "14px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "8px",
        }}
      >
        <CustomSelect
          ariaLabel="Categoría"
          value={categoria}
          options={opcionesCat}
          onChange={setCategoria}
        />

        <input
          type="text"
          inputMode="decimal"
          placeholder={`Monto ${simbolo}`}
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          className="input-control tabular-nums"
          style={{ padding: "7px 10px", fontSize: "0.84rem" }}
          required
        />

        <CustomSelect
          ariaLabel="Estado"
          value={estadoNuevo}
          options={[
            { value: "pendiente", label: "Pendiente" },
            { value: "programado", label: "Programado" },
          ]}
          onChange={(val) =>
            setEstadoNuevo(val as "pendiente" | "programado")
          }
        />
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <input
          type="date"
          min={limitarAnios ? "2000-01-01" : undefined}
          max={limitarAnios ? "3000-12-31" : undefined}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className="input-control tabular-nums"
          style={{ width: "155px", padding: "6px 8px", fontSize: "0.82rem" }}
          required
        />
        <input
          type="text"
          maxLength={240}
          placeholder="Descripción (ej. Recibo de luz)..."
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          className="input-control"
          style={{ flex: 1, minWidth: "160px", padding: "6px 8px", fontSize: "0.82rem" }}
        />
        <button
          type="submit"
          disabled={guardando}
          className="btn btn-primary btn-sm"
        >
          {guardando ? "..." : "+ Agregar"}
        </button>
      </div>
    </form>
  );
}