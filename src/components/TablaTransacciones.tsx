"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import EditableText from "@/components/EditableText";
import { DIAS_SEMANA_ES, MESES_ES, parseIsoDateParts } from "@/lib/format";
import {
  formatoMoneda,
  mostrarMontoMoneda,
  obtenerMonedaInfo,
} from "@/lib/monedas";
import type { CategoriaDTO, TextosUI, TransaccionDTO } from "@/types";

interface TablaTransaccionesProps {
  initialItems: TransaccionDTO[];
  tituloPeriodo: string;
  hoyAnio: string;
  moneda: string;
  todasCategorias: CategoriaDTO[];
  filtroMes: string;
  filtroAnio: string;
  mesPeriodoActivo?: string;
  anioPeriodoActivo?: string;
  sinLimiteHistorial: boolean;
  modoPrivacidad: boolean;
  textos: TextosUI;
  editModeTextos: boolean;
  onGuardarTexto: (clave: string, valor: string) => void;
  onCambiarFiltros: (filtros: { mes: string; anio: string }) => Promise<void>;
  onEditarTx: (tx: TransaccionDTO) => void;
  onEliminarTx: (txId: number) => Promise<void>;
}

export default function TablaTransacciones({
  initialItems,
  tituloPeriodo,
  hoyAnio,
  moneda,
  todasCategorias,
  filtroMes,
  filtroAnio,
  sinLimiteHistorial,
  modoPrivacidad,
  textos,
  editModeTextos,
  mesPeriodoActivo,
  anioPeriodoActivo,
  onGuardarTexto,
  onCambiarFiltros,
  onEditarTx,
  onEliminarTx,
}: TablaTransaccionesProps) {
  const [armadoTxId, setArmadoTxId] = useState<number | null>(null);
  const { simbolo } = obtenerMonedaInfo(moneda);

  const colorPorCategoria = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of todasCategorias) {
      mapa.set(c.nombre, c.color || "#3b82f6");
    }
    return mapa;
  }, [todasCategorias]);

  const esModoVerMes = filtroMes !== "todos";
  const mesNum = Number(filtroMes);
  const nombreMesActivo =
    esModoVerMes && Number.isInteger(mesNum) ? MESES_ES[mesNum] : "";

  const opcionesMes: CustomSelectOption[] = [
    { value: "todos", label: "Buscar Mes (Periodo activo)" },
    ...MESES_ES.slice(1).map((nombre, idx) => ({
      value: String(idx + 1).padStart(2, "0"),
      label: nombre,
    })),
  ];

  const baseAnio = Number(hoyAnio) || new Date().getFullYear();
  const aniosDisponibles = Array.from({ length: 11 }, (_, i) =>
    String(baseAnio - 6 + i)
  );
  if (!aniosDisponibles.includes(filtroAnio)) {
    aniosDisponibles.push(filtroAnio);
    aniosDisponibles.sort();
  }

  const opcionesAnio: CustomSelectOption[] = aniosDisponibles.map((a) => ({
    value: a,
    label: `En (${a})`,
  }));

  const agrupadosPorDia = useMemo(() => {
    if (!esModoVerMes) return [];
    const mapa = new Map<string, TransaccionDTO[]>();
    for (const tx of initialItems) {
      const arr = mapa.get(tx.fecha_iso) ?? [];
      arr.push(tx);
      mapa.set(tx.fecha_iso, arr);
    }
    return Array.from(mapa.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [initialItems, esModoVerMes]);

  useEffect(() => {
    if (armadoTxId === null) return;
    const timer = setTimeout(() => setArmadoTxId(null), 3000);
    return () => clearTimeout(timer);
  }, [armadoTxId]);

  const handleDobleClickEliminar = async (txId: number) => {
    if (armadoTxId !== txId) {
      setArmadoTxId(txId);
      return;
    }
    setArmadoTxId(null);
    await onEliminarTx(txId);
  };

  const mesSaltoVerMes = mesPeriodoActivo || String(new Date().getMonth() + 1).padStart(2, "0");
  const anioSaltoVerMes = anioPeriodoActivo || hoyAnio;

  return (
    <section className="panel" id="movimientos">
      <div className="panel-header" style={{ gap: "12px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <h3 className="panel-title">
            {esModoVerMes ? (
              <span>Ver Mes · {nombreMesActivo} {filtroAnio}</span>
            ) : (
              <EditableText
                clave="tituloHistorial"
                textos={textos}
                editMode={editModeTextos}
                onGuardarTexto={onGuardarTexto}
              />
            )}
          </h3>

          <div className="mode-pill-group" role="tablist" aria-label="Modo de historial">
            <button
              type="button"
              onClick={() => void onCambiarFiltros({ mes: "todos", anio: filtroAnio })}
              className={`mode-pill-btn ${!esModoVerMes ? "active-fecha" : ""}`}
            >
              Historial
            </button>
            <button
              type="button"
              onClick={() =>
                void onCambiarFiltros({
                  mes: esModoVerMes ? filtroMes : mesSaltoVerMes,
                  anio: esModoVerMes ? filtroAnio : anioSaltoVerMes,
                })
              }
              className={`mode-pill-btn ${esModoVerMes ? "active-ver-mes" : ""}`}
            >
              Ver Mes
            </button>
          </div>

          {!esModoVerMes && (
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
              Periodo activo: {tituloPeriodo} · {initialItems.length} reg.
            </span>
          )}
        </div>

        <div className="filter-bar">
          <CustomSelect
            ariaLabel="Buscar Mes"
            className="compact"
            value={filtroMes}
            options={opcionesMes}
            onChange={(val) => void onCambiarFiltros({ mes: val, anio: filtroAnio })}
          />
          <CustomSelect
            ariaLabel="Año del historial"
            className="compact"
            menuAlign="right"
            value={filtroAnio}
            options={opcionesAnio}
            onChange={(val) => void onCambiarFiltros({ mes: filtroMes, anio: val })}
          />
        </div>
      </div>

      {esModoVerMes ? (
        <div
          id="tablaScrollContainer"
          className="ver-mes-scroll-wrap"
          style={sinLimiteHistorial ? undefined : { maxHeight: "640px", overflowY: "auto" }}
        >
          {initialItems.length > 0 ? (
            <div className="ver-mes-cards-list">
              {agrupadosPorDia.map(([fechaIso, itemsDelDia]) => {
                const parts = parseIsoDateParts(fechaIso);
                const dowIndex =
                  (new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay() + 6) % 7;
                const diaNombre = DIAS_SEMANA_ES[dowIndex] ?? "";
                const netoDia = itemsDelDia.reduce(
                  (acc, t) => acc + (t.tipo === "ingreso" ? t.monto : -t.monto),
                  0
                );

                return (
                  <article key={fechaIso} className="ver-mes-day-card">
                    <div className="ver-mes-day-left">
                      <div>
                        <div className="ver-mes-day-title tabular-nums">
                          {parts.day} {nombreMesActivo.slice(0, 3)}
                        </div>
                        <div className="ver-mes-day-weekday">{diaNombre}</div>
                      </div>
                      <div>
                        <div
                          className={`ver-mes-day-net tabular-nums ${netoDia >= 0 ? "amt-in" : "amt-out"} ${
                            modoPrivacidad ? "privacy-dots" : ""
                          }`}
                        >
                          {mostrarMontoMoneda(
                            formatoMoneda(Math.abs(netoDia), moneda),
                            modoPrivacidad,
                            moneda,
                            netoDia >= 0 ? "+" : "-"
                          )}
                        </div>
                        <div className="ver-mes-day-count">
                          {itemsDelDia.length} {itemsDelDia.length === 1 ? "movimiento" : "movimientos"}
                        </div>
                      </div>
                    </div>

                    <div className="ver-mes-day-right">
                      {itemsDelDia.map((tx) => (
                        <div key={tx.id} className="ver-mes-tx-row">
                          <span className="ver-mes-tx-hora tabular-nums">{tx.hora_fmt || "—"}</span>
                          <span className={tx.tipo === "ingreso" ? "amt-in" : "amt-out"} style={{ fontWeight: 600 }}>
                            {tx.tipo === "ingreso" ? "Ingreso" : "Egreso"}
                          </span>
                          <span className="ver-mes-tx-cat">
                            <span
                              className="cat-color-dot"
                              style={{ backgroundColor: colorPorCategoria.get(tx.categoria) ?? "#3b82f6" }}
                            />
                            <span>{tx.categoria}</span>
                            {tx.subperfil_nombre && (
                              <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                                ({tx.subperfil_nombre})
                              </span>
                            )}
                          </span>
                          <span
                            className={`ver-mes-tx-monto tabular-nums ${tx.tipo === "ingreso" ? "amt-in" : "amt-out"} ${
                              modoPrivacidad ? "privacy-dots" : ""
                            }`}
                          >
                            {mostrarMontoMoneda(tx.monto_fmt, modoPrivacidad, moneda, tx.tipo === "ingreso" ? "+" : "-")}
                          </span>
                          <span className="ver-mes-tx-desc">{tx.descripcion || "—"}</span>
                          <div className="row-actions ver-mes-tx-actions">
                            <button type="button" onClick={() => onEditarTx(tx)} className="btn btn-secondary btn-sm" style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Editar">✏️</button>
                            <button type="button" onClick={() => void handleDobleClickEliminar(tx.id)} className={`btn btn-danger btn-sm ${armadoTxId === tx.id ? "btn-danger-armed" : ""}`} style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Eliminar">
                              {armadoTxId === tx.id ? "⚠️" : <AppIcon name="papelera" size={14} />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">No hay transacciones registradas en este mes.</div>
          )}
        </div>
      ) : (
        <div
          id="tablaScrollContainer"
          style={
            sinLimiteHistorial
              ? { border: "1px solid var(--border-hairline)", borderRadius: "8px" }
              : { maxHeight: "620px", overflowY: "auto", border: "1px solid var(--border-hairline)", borderRadius: "8px" }
          }
        >
          <table className="tx-table">
            <thead>
              <tr>
                <th style={{ width: "150px" }}>Fecha / Hora</th>
                <th>Tipo</th>
                <th>Categoría</th>
                <th>Descripción</th>
                <th className="num">Monto ({simbolo})</th>
                <th className="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {initialItems.length > 0 ? (
                initialItems.map((tx) => (
                  <tr key={tx.id}>
                    <td className="tabular-nums" style={{ fontSize: "0.82rem" }}>
                      {tx.fecha_fmt} <span style={{ color: "var(--text-secondary)" }}>{tx.hora_fmt}</span>
                    </td>
                    <td>
                      <span className={tx.tipo === "ingreso" ? "amt-in" : "amt-out"} style={{ fontWeight: 600 }}>
                        {tx.tipo === "ingreso" ? "Ingreso" : "Egreso"}
                      </span>
                    </td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                        <span className="cat-color-dot" style={{ backgroundColor: colorPorCategoria.get(tx.categoria) ?? "#3b82f6" }} />
                        <span>{tx.categoria}</span>
                        {tx.subperfil_nombre && <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>({tx.subperfil_nombre})</span>}
                      </span>
                    </td>
                    <td style={{ color: "var(--text-secondary)" }}>{tx.descripcion || "—"}</td>
                    <td className={`num tabular-nums ${tx.tipo === "ingreso" ? "amt-in" : "amt-out"} ${modoPrivacidad ? "privacy-dots" : ""}`} style={{ fontWeight: 600 }}>
                      {mostrarMontoMoneda(tx.monto_fmt, modoPrivacidad, moneda, tx.tipo === "ingreso" ? "+" : "-")}
                    </td>
                    <td className="num">
                      <div className="row-actions">
                        <button type="button" onClick={() => onEditarTx(tx)} className="btn btn-secondary btn-sm" style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Editar">✏️</button>
                        <button type="button" onClick={() => void handleDobleClickEliminar(tx.id)} className={`btn btn-danger btn-sm ${armadoTxId === tx.id ? "btn-danger-armed" : ""}`} style={{ padding: "2px 6px", fontSize: "0.75rem" }} title="Eliminar">
                          {armadoTxId === tx.id ? "⚠️ ¿Seguro?" : <AppIcon name="papelera" size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">No hay transacciones registradas en este periodo.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}