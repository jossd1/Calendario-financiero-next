"use client";

import { useEffect, useMemo, useState } from "react";
import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import EditableText from "@/components/EditableText";
import VerMesFeed from "@/components/calendario/VerMesFeed";
import { MESES_ES } from "@/lib/format";
import { mostrarMontoMoneda, obtenerMonedaInfo } from "@/lib/monedas";
import type { CategoriaDTO, BilleteraDTO, TextosUI, TransaccionDTO } from "@/types";

interface TablaTransaccionesProps {
  initialItems: TransaccionDTO[];
  tituloPeriodo: string;
  hoyAnio: string;
  mesPeriodoActivo?: string;
  anioPeriodoActivo?: string;
  moneda: string;
  todasCategorias: CategoriaDTO[];
  billeteras?: BilleteraDTO[];
  filtroMes: string;
  filtroAnio: string;
  sinLimiteHistorial: boolean;
  modoPrivacidad: boolean;
  textos: TextosUI;
  editModeTextos: boolean;
  onMarcarPagado?: (tx: TransaccionDTO) => Promise<void>;
  onGuardarTexto: (clave: string, valor: string) => void;
  onCambiarFiltros: (filtros: { mes: string; anio: string }) => Promise<void>;
  onEditarTx: (tx: TransaccionDTO) => void;
  onEliminarTx: (txId: number) => Promise<void>;
}

export default function TablaTransacciones({
  initialItems,
  tituloPeriodo,
  hoyAnio,
  mesPeriodoActivo,
  anioPeriodoActivo,
  moneda,
  todasCategorias,
  billeteras = [],
  filtroMes,
  filtroAnio,
  sinLimiteHistorial,
  modoPrivacidad,
  textos,
  editModeTextos,
  onMarcarPagado,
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

  const billeteraMap = useMemo(() => {
    const mapa = new Map<number, BilleteraDTO>();
    for (const s of billeteras) {
      mapa.set(s.id, s);
    }
    return mapa;
  }, [billeteras]);

  const esModoVerMes = filtroMes !== "todos";
  const mesNum = Number(filtroMes);
  const nombreMesActivo =
    esModoVerMes && Number.isInteger(mesNum) ? MESES_ES[mesNum] ?? "" : "";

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

  const mesSaltoVerMes =
    mesPeriodoActivo || String(new Date().getMonth() + 1).padStart(2, "0");
  const anioSaltoVerMes = anioPeriodoActivo || hoyAnio;
  const tieneBilleteras = billeteras.length > 0;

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
            <span className="hist-period-pill">
              {tituloPeriodo} · {initialItems.length} reg.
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
        <VerMesFeed
          items={initialItems}
          mesNum={mesNum}
          anioNum={Number(filtroAnio) || baseAnio}
          nombreMes={nombreMesActivo}
          moneda={moneda}
          onMarcarPagado={onMarcarPagado}
          colorPorCategoria={colorPorCategoria}
          billeteraMap={billeteraMap}
          tieneBilleteras={tieneBilleteras}
          modoPrivacidad={modoPrivacidad}
          armadoTxId={armadoTxId}
          onEditarTx={onEditarTx}
          onEliminarTx={(id) => void handleDobleClickEliminar(id)}
        />
      ) : (
        <div
          id="tablaScrollContainer"
          className={`hist-table-wrap ${sinLimiteHistorial ? "is-unlimited" : ""}`}
          >
        <table className="tx-table tx-table-modern">
            <thead>
              <tr>
                <th style={{ width: "160px" }}>Fecha / Hora</th>
                <th>Tipo</th>
                <th>Categoría</th>
                {tieneBilleteras && <th>Billetera</th>}
                <th>Descripción</th>
                <th className="num">Monto ({simbolo})</th>
                <th className="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {initialItems.length > 0 ? (
                initialItems.map((tx) => {
                  const esPendiente = tx.estado !== "pagado";
                  const sub = tx.billetera_id ? billeteraMap.get(tx.billetera_id) : undefined;
                  return (
                    <tr key={tx.id} className={esPendiente ? "is-pending-row" : undefined}>
                      <td className="tabular-nums" style={{ fontSize: "0.82rem" }}>
                        <span>{tx.fecha_fmt}</span>
                        <span style={{ color: "var(--text-muted)", marginLeft: "6px" }}>
                          {tx.hora_fmt}
                        </span>
                      </td>
                      <td>
                        <span className={`hist-type-pill ${tx.tipo === "ingreso" ? "is-in" : "is-out"}`}>
                          {tx.tipo === "ingreso" ? "Ingreso" : "Egreso"}
                        </span>
                      </td>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                          <span
                            className="cat-color-dot"
                            style={{ backgroundColor: colorPorCategoria.get(tx.categoria) ?? "#3b82f6" }}
                          />
                          {esPendiente && (
                            <span className="pending-hourglass" title={`Estado: ${tx.estado}`}>
                              ⏳
                            </span>
                          )}
                          <span style={{ fontWeight: 500 }}>{tx.categoria}</span>
                        </span>
                      </td>
                      {tieneBilleteras && (
                        <td>
                          {sub || tx.billetera_nombre ? (
                            <span className="hist-wallet-tag">
                              {sub ? `${sub.icono} ${sub.nombre}` : tx.billetera_nombre}
                            </span>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>—</span>
                          )}
                        </td>
                      )}
                      <td style={{ color: "var(--text-secondary)" }}>{tx.descripcion || "—"}</td>
                      <td
                        className={`num tabular-nums ${tx.tipo === "ingreso" ? "amt-in" : "amt-out"} ${
                          modoPrivacidad ? "privacy-dots" : ""
                        }`}
                        style={{ fontWeight: 600 }}
                      >
                        {mostrarMontoMoneda(
                          tx.monto_fmt,
                          modoPrivacidad,
                          moneda,
                          tx.tipo === "ingreso" ? "+" : "-"
                        )}
                      </td>
                      <td className="num">
                        <div className="row-actions">
                          {esPendiente && onMarcarPagado && (
                            <button
                              type="button"
                              onClick={() => void onMarcarPagado(tx)}
                              className="btn-quick-paid"
                              title="Marcar como pagado"
                            >
                              ✓ Pagado
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditarTx(tx)}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: "2px 6px", fontSize: "0.75rem" }}
                            title="Editar"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDobleClickEliminar(tx.id)}
                            className={`btn btn-danger btn-sm ${armadoTxId === tx.id ? "btn-danger-armed" : ""}`}
                            style={{ padding: "2px 6px", fontSize: "0.75rem" }}
                            title="Eliminar"
                          >
                            {armadoTxId === tx.id ? "⚠️" : <AppIcon name="papelera" size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={tieneBilleteras ? 7 : 6}>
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