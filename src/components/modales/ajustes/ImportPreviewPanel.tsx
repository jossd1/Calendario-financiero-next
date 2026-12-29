"use client";

import CustomSelect from "@/components/CustomSelect";
import type { BilleteraDTO } from "@/types";

export type FormatoImport = "csv" | "json" | "excel";
export type ModoImport = "nuevo_perfil" | "fusion" | "reemplazo";
export type BilleteraModo = "a_perfil" | "propias" | "billetera_a_billetera" | "todas_a_una";

export interface BilleteraArchivo {
  nombre: string;
  icono: string;
  atajo: string;
  cantidadMovimientos: number;
}

export interface PreviewPendiente {
  formato: FormatoImport;
  archivo: File;
  nombre: string;
  nuevos: number;
  duplicados: number;
  categorias: number;
  billeteras: number;
  nombrePerfil?: string;
  monedaPerfil?: string;
  descripcionPerfil?: string;
  billeterasArchivo: BilleteraArchivo[];
  textoCrudo?: string;
}

interface ImportPreviewPanelProps {
  preview: PreviewPendiente;
  modo: ModoImport;
  fusionarCategorias: boolean;
  billeterasActuales: BilleteraDTO[];
  billeteraModo: BilleteraModo;
  billeteraDestinoId: number | null;
  mapeoBilleteras: Record<string, number>;
  procesando: boolean;
  onCambiarModo: (m: ModoImport) => void;
  onCambiarFusionarCategorias: (v: boolean) => void;
  onCambiarBilleteraModo: (m: BilleteraModo) => void;
  onCambiarBilleteraDestino: (id: number) => void;
  onCambiarMapeo: (origen: string, destinoId: number) => void;
  onCancelar: () => void;
  onConfirmar: () => Promise<void>;
}

export default function ImportPreviewPanel({
  preview, modo, fusionarCategorias, billeterasActuales, billeteraModo,
  billeteraDestinoId, mapeoBilleteras, procesando, onCambiarModo,
  onCambiarFusionarCategorias, onCambiarBilleteraModo, onCambiarBilleteraDestino,
  onCambiarMapeo, onCancelar, onConfirmar,
}: ImportPreviewPanelProps) {
  const opcionesDestino = billeterasActuales.map((b) => ({
    value: String(b.id),
    label: `${b.icono} ${b.nombre}`,
    hint: `[${b.atajo}]`,
  }));

  return (
    <div
      style={{
        padding: "18px",
        borderRadius: "12px",
        background: "rgba(6, 9, 17, 0.72)",
        border: "1px solid rgba(56, 189, 248, 0.35)",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
        <strong style={{ fontSize: "0.9rem" }}>{preview.nombre}</strong>
        <span className="tabular-nums" style={{ fontSize: "0.76rem", color: "var(--neutral-color)" }}>
          {preview.nuevos} mov. · {preview.categorias} cat. · {preview.billeteras} billeteras
        </span>
      </div>

      <div className="mode-pill-group">
        {preview.formato === "json" && (
          <button type="button" className={`mode-pill-btn ${modo === "nuevo_perfil" ? "active-fecha" : ""}`} onClick={() => onCambiarModo("nuevo_perfil")}>
            Añadir perfil
          </button>
        )}
        <button type="button" className={`mode-pill-btn ${modo === "fusion" ? "active-fecha" : ""}`} onClick={() => onCambiarModo("fusion")}>
          Fusionar con el perfil actual
        </button>
        <button type="button" className={`mode-pill-btn ${modo === "reemplazo" ? "active-analizar" : ""}`} onClick={() => onCambiarModo("reemplazo")}>
          Reemplazar
        </button>
      </div>

      {modo === "nuevo_perfil" && preview.formato === "json" && (
        <div style={{ padding: "10px 12px", borderRadius: "9px", background: "var(--bg-surface)", border: "1px solid var(--border-hairline)", fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
          Se creará el perfil <strong style={{ color: "var(--text-primary)" }}>{preview.nombrePerfil}</strong>{" "}
          (<span style={{ color: "var(--neutral-color)" }}>{preview.monedaPerfil || "PEN"}</span>)
          {preview.descripcionPerfil ? ` — ${preview.descripcionPerfil}` : ""} con {preview.billeteras} billetera(s), {preview.categorias} categoría(s) y {preview.nuevos} movimiento(s).
        </div>
      )}

      {modo === "fusion" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", borderRadius: "10px", background: "var(--bg-surface)", border: "1px solid var(--border-hairline)" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "0.8rem", cursor: "pointer" }}>
            <input type="checkbox" checked={fusionarCategorias} onChange={(e) => onCambiarFusionarCategorias(e.target.checked)} />
            <span>Fusionar categorías del archivo</span>
          </label>

          {billeterasActuales.length === 0 ? (
            <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
              Tu perfil actual no usa billeteras: los movimientos se fusionarán directo al perfil (sin billetera).
            </div>
          ) : (
            <>
              <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>Billeteras y registros:</div>
              <div className="mode-pill-group">
                <button type="button" className={`mode-pill-btn ${billeteraModo === "propias" ? "active-fecha" : ""}`} onClick={() => onCambiarBilleteraModo("propias")}>
                  Añadir billeteras y registros
                </button>
                {preview.billeterasArchivo.length > 0 && (
                  <button type="button" className={`mode-pill-btn ${billeteraModo === "billetera_a_billetera" ? "active-fecha" : ""}`} onClick={() => onCambiarBilleteraModo("billetera_a_billetera")}>
                    Billetera a billetera
                  </button>
                )}
                <button type="button" className={`mode-pill-btn ${billeteraModo === "todas_a_una" ? "active-fecha" : ""}`} onClick={() => onCambiarBilleteraModo("todas_a_una")}>
                  Todos a una billetera
                </button>
              </div>

              {billeteraModo === "billetera_a_billetera" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
                  {preview.billeterasArchivo.map((ba) => (
                    <div key={ba.nombre} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "0.8rem" }}>
                      <span>{ba.icono} <strong>{ba.nombre}</strong> ({ba.cantidadMovimientos} mov.) →</span>
                      <CustomSelect
                        ariaLabel={`Destino para ${ba.nombre}`}
                        className="compact"
                        menuAlign="right"
                        value={String(mapeoBilleteras[ba.nombre] ?? billeterasActuales[0].id)}
                        options={opcionesDestino}
                        onChange={(val) => onCambiarMapeo(ba.nombre, Number(val))}
                      />
                    </div>
                  ))}
                </div>
              )}

              {billeteraModo === "todas_a_una" && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "0.8rem" }}>
                  <span>Billetera destino:</span>
                  <CustomSelect
                    ariaLabel="Billetera destino"
                    className="compact"
                    menuAlign="right"
                    value={String(billeteraDestinoId ?? billeterasActuales[0].id)}
                    options={opcionesDestino}
                    onChange={(val) => onCambiarBilleteraDestino(Number(val))}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancelar}>Cancelar</button>
        <button type="button" disabled={procesando} className="btn btn-primary btn-sm" onClick={() => void onConfirmar()}>
          {procesando ? "Importando..." : "✓ Confirmar"}
        </button>
      </div>
    </div>
  );
}