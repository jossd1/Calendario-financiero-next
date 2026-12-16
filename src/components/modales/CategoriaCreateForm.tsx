"use client";

import CustomSelect from "@/components/CustomSelect";
import type { TipoMovimiento } from "@/types";

interface CategoriaCreateFormProps {
  tipo: TipoMovimiento;
  nombre: string;
  atajo: string;
  color: string;
  procesando: boolean;
  atajoDuplicado: string | null;
  atajoEfectivo: string;
  onCambiarTipo: (t: TipoMovimiento) => void;
  onCambiarNombre: (v: string) => void;
  onCambiarAtajo: (v: string) => void;
  onCambiarColor: (v: string) => void;
  onColorAleatorio: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export default function CategoriaCreateForm({
  tipo, nombre, atajo, color, procesando, atajoDuplicado, atajoEfectivo,
  onCambiarTipo, onCambiarNombre, onCambiarAtajo, onCambiarColor, onColorAleatorio, onSubmit,
}: CategoriaCreateFormProps) {
  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      style={{
        display: "flex", gap: "0.5rem", alignItems: "center",
        borderTop: "1px solid var(--border-hairline)", paddingTop: "10px", flexWrap: "wrap",
      }}
    >
      <input
        type="color"
        aria-label="Color de nueva categoría"
        value={color}
        onChange={(e) => onCambiarColor(e.target.value)}
        style={{
          width: "34px", height: "32px", padding: "2px", background: "var(--bg-canvas)",
          border: "1px solid var(--border-hairline)", borderRadius: "6px", cursor: "pointer",
        }}
      />
      <button type="button" className="btn btn-secondary btn-sm" onClick={onColorAleatorio} title="Color aleatorio" style={{ padding: "5px 7px" }}>
        🎲
      </button>
      <CustomSelect
        ariaLabel="Tipo de categoría"
        className="compact"
        value={tipo}
        options={[
          { value: "egreso", label: "Egreso", color: "#ef4444" },
          { value: "ingreso", label: "Ingreso", color: "#10b981" },
        ]}
        onChange={(val) => onCambiarTipo(val as TipoMovimiento)}
      />
      <input
        type="text"
        value={nombre}
        onChange={(e) => onCambiarNombre(e.target.value)}
        className="input-control"
        placeholder="Nueva categoría..."
        required
        maxLength={60}
        style={{ flex: 2, minWidth: "130px", padding: "6px" }}
      />
      <input
        type="text"
        value={atajo}
        onChange={(e) => onCambiarAtajo(e.target.value)}
        className="input-control"
        placeholder="Auto (2 letras)"
        maxLength={10}
        style={{ flex: 1, minWidth: "90px", padding: "6px" }}
      />
      <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">
        + Agregar
      </button>

      {atajoDuplicado && (
        <span style={{ width: "100%", fontSize: "0.73rem", color: "var(--range-end-color)" }}>
          ⚠️ El atajo &quot;{atajoEfectivo}&quot; ya lo usa &quot;{atajoDuplicado}&quot;.
        </span>
      )}
    </form>
  );
}