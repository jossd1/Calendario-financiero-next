"use client";

import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import EditableText from "@/components/EditableText";
import { obtenerMonedaInfo } from "@/lib/monedas";
import type { PerfilDTO, SubperfilDTO, TextosUI } from "@/types";

interface TopbarProps {
  perfiles: PerfilDTO[];
  perfilActual: PerfilDTO;
  subperfiles: SubperfilDTO[];
  subperfilActivoId: number | null;
  modoCombo: "perfiles" | "subperfiles";
  modalPerfilesAbierto: boolean;
  cantidadPapelera: number;
  cantidadPendientes: number;
  programadosActivos: boolean;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
  mostrarBotonPaletaTopbar: boolean;
  authPinActivo: boolean;
  textos: TextosUI;
  editModeTextos: boolean;
  onGuardarTexto: (clave: string, valor: string) => void;
  onTogglePrivacidad: () => void;
  onTogglePaletaSobria: () => void;
  onBloquearPin: () => void;
  onCambiarPerfil: (perfilId: number) => void;
  onCambiarSubperfil: (subperfilId: number | null) => void;
  onClicIconoCombo: () => void;
  onContextMenuIconoCombo: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onAbrirCategorias: () => void;
  onAbrirPapelera: () => void;
  onAbrirProgramados: () => void;
  onAbrirAjustes: () => void;
  onResetInicio: () => void;
}

export default function Topbar({
  perfiles,
  perfilActual,
  subperfiles,
  subperfilActivoId,
  modoCombo,
  modalPerfilesAbierto,
  cantidadPapelera,
  cantidadPendientes,
  programadosActivos,
  modoPrivacidad,
  paletaSobria,
  mostrarBotonPaletaTopbar,
  authPinActivo,
  textos,
  editModeTextos,
  onGuardarTexto,
  onTogglePrivacidad,
  onTogglePaletaSobria,
  onBloquearPin,
  onCambiarPerfil,
  onCambiarSubperfil,
  onClicIconoCombo,
  onContextMenuIconoCombo,
  onAbrirCategorias,
  onAbrirPapelera,
  onAbrirProgramados,
  onAbrirAjustes,
  onResetInicio,
}: TopbarProps) {
  const monedaInfo = obtenerMonedaInfo(perfilActual.moneda);
  const mostrarSub = modoCombo === "subperfiles" && subperfiles.length > 0;

  const opcionesPerfiles = perfiles.map((p) => {
    const m = obtenerMonedaInfo(p.moneda);
    return { value: String(p.id), label: p.nombre, hint: `${m.codigo} ${m.simbolo}` };
  });

  const opcionesSub: CustomSelectOption[] = [
    ...subperfiles.map((s) => ({
      value: String(s.id),
      label: `${s.icono} ${s.nombre}`,
      hint: `[${s.atajo}]`,
    })),
    {
      value: "__TODOS__",
      label: "🌐 Todos",
      grupo: "Vista consolidada",
      hint: "Solo análisis",
      variant: "special",
    },
  ];
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          <button
            type="button"
            onClick={() => { if (!editModeTextos) onResetInicio(); }}
            className="brand-title"
            style={{ background: "transparent", border: "none", cursor: "pointer" }}
          >
            <EditableText clave="brandTitle" textos={textos} editMode={editModeTextos} onGuardarTexto={onGuardarTexto} />{" "}
            <span className="tabular-nums" style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
              ({monedaInfo.simbolo})
            </span>
          </button>

          <div className={`profile-combo ${modalPerfilesAbierto ? "is-above-backdrop" : ""}`}>
            <button
              type="button"
              onClick={onClicIconoCombo}
              onContextMenu={onContextMenuIconoCombo}
              className="profile-gear-btn"
              title="Clic izquierdo: abrir modal · Clic derecho: alternar Perfiles / Subperfiles"
              aria-label="Administrar perfiles y subperfiles"
            >
              <AppIcon name={mostrarSub ? "subperfil" : "perfilEngranaje"} size={17} />
            </button>
            <CustomSelect
              ariaLabel={mostrarSub ? "Seleccionar subperfil" : "Seleccionar perfil"}
              className="compact"
              triggerClassName="profile-trigger"
              placeholder="Seleccionar"
              value={
                mostrarSub
                  ? subperfilActivoId
                    ? String(subperfilActivoId)
                    : "__TODOS__"
                  : String(perfilActual.id)
              }
              options={mostrarSub ? opcionesSub : opcionesPerfiles}
              onChange={(val) =>
                mostrarSub
                  ? onCambiarSubperfil(val === "__TODOS__" ? null : Number(val))
                  : onCambiarPerfil(Number(val))
              }
            />
          </div>

          {subperfiles.length > 0 && (
            <button
              type="button"
              onClick={() => onCambiarSubperfil(subperfilActivoId === null ? subperfiles[0].id : null)}
              className={`btn btn-sm topbar-todos-btn ${subperfilActivoId === null ? "is-active" : ""}`}
              title="Ver todos los subperfiles juntos"
            >
              Todos
            </button>
          )}

          {mostrarBotonPaletaTopbar && (
            <button
              type="button"
              onClick={onTogglePaletaSobria}
              className={`topbar-palette-btn ${paletaSobria ? "is-active" : ""}`}
              title="Alternar paleta sobria oscura"
              aria-label="Alternar paleta sobria oscura"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none" />
              </svg>
            </button>
          )}
        </div>

        <div className="topbar-actions">
          <button type="button" className="btn btn-secondary btn-topbar-tool" onClick={onAbrirCategorias}>
            <AppIcon name="categorias" size={16} />
            <span>Categorías</span>
          </button>

          <button type="button" className="btn btn-danger btn-topbar-tool" onClick={onAbrirPapelera}>
            <AppIcon name="papelera" size={16} />
            <span>Papelera{cantidadPapelera > 0 ? ` (${cantidadPapelera})` : ""}</span>
          </button>

          {programadosActivos && (
            <button type="button" className="btn btn-secondary btn-topbar-tool btn-topbar-icon topbar-badge-btn" onClick={onAbrirProgramados} title="Pagos Pendientes y Programados">
              <span style={{ fontSize: "1.02rem", lineHeight: 1 }}>⏳</span>
              {cantidadPendientes > 0 && <span className="topbar-notif-badge">{cantidadPendientes > 99 ? "99+" : cantidadPendientes}</span>}
            </button>
          )}

          <button type="button" className="btn btn-secondary btn-topbar-tool btn-topbar-icon" onClick={onTogglePrivacidad} title={modoPrivacidad ? "Mostrar montos" : "Ocultar montos"}>
            <span style={{ fontSize: "1.02rem", lineHeight: 1 }}>{modoPrivacidad ? "🙈" : "👁️"}</span>
          </button>

          {authPinActivo && (
            <button type="button" className="btn btn-secondary btn-topbar-tool btn-topbar-icon" onClick={onBloquearPin} title="Bloquear con PIN">
              <span style={{ fontSize: "1rem", lineHeight: 1 }}>🔒</span>
            </button>
          )}

          <button type="button" className="btn btn-topbar-settings" onClick={onAbrirAjustes} title="Ajustes y Personalización">
            <AppIcon name="ajustes" size={16} />
            <span>Ajustes</span>
          </button>
        </div>
      </div>
    </header>
  );
}