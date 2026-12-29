"use client";

import { useEffect, useMemo, useState } from "react";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import EditableText from "@/components/EditableText";
import VerMesFeed from "@/components/calendario/VerMesFeed";
import { MESES_ES } from "@/lib/format";
import HistorialTable from "@/components/HistorialTable";
import { obtenerMonedaInfo } from "@/lib/monedas";
import { useScrollFondoDashboard } from "@/hooks/useScrollFondoDashboard";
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
  const [contraido, setContraido] = useState(false);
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

  const scrollDesbloqueado = useScrollFondoDashboard();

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
      <div className="panel-header hist-header-grid" style={{ gap: "12px", flexWrap: "wrap" }}>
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
        </div>

        <button
          type="button"
          onClick={() => {
            if (!contraido) {
              window.scrollTo({ top: 0, behavior: "smooth" });
              setTimeout(() => setContraido(true), 320);
            } else {
              setContraido(false);
            }
          }}
          className={`hist-curtain-btn ${contraido ? "is-collapsed" : ""}`}
          title={contraido ? "Expandir tabla" : "Contraer y subir al inicio"}
          aria-label={contraido ? "Expandir tabla" : "Contraer tabla"}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="currentColor"
            style={{
              transform: contraido ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.22s ease",
            }}
          >
            <path d="M12 6l8 11H4z" />
          </svg>
        </button>
          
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
      
      {!contraido && (
        esModoVerMes ? (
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
          <HistorialTable
            items={initialItems}
            simbolo={simbolo}
            moneda={moneda}
            colorPorCategoria={colorPorCategoria}
            billeteraMap={billeteraMap}
            tieneBilleteras={tieneBilleteras}
            modoPrivacidad={modoPrivacidad}
            sinLimiteHistorial={sinLimiteHistorial}
            scrollDesbloqueado={scrollDesbloqueado}
            armadoTxId={armadoTxId}
            onMarcarPagado={onMarcarPagado}
            onEditarTx={onEditarTx}
            onEliminarTx={(id) => void handleDobleClickEliminar(id)}
          />
        )
      )}
    </section>
  );
}