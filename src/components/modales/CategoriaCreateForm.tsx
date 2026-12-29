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
      <div
        style={{
          display: "inline-flex",
          alignItems: "stretch",
          borderRadius: "8px",
          border: "1px solid var(--border-hairline)",
          background: "var(--bg-canvas)",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <input
          type="color"
          aria-label="Color de nueva categoría"
          value={color}
          onChange={(e) => onCambiarColor(e.target.value)}
          style={{
            width: "32px",
            height: "32px",
            padding: "2px",
            background: "transparent",
            border: "none",
            borderRight: "1px solid var(--border-hairline)",
            cursor: "pointer",
          }}
        />
        <button
          type="button"
          onClick={onColorAleatorio}
          title="Color aleatorio"
          style={{
            background: "transparent",
            border: "none",
            padding: "0 8px",
            cursor: "pointer",
            fontSize: "0.88rem",
          }}
        >
          🎲
        </button>
      </div>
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