"use client";

import AppIcon from "@/components/AppIcon";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import EditableText from "@/components/EditableText";
import { obtenerMonedaInfo } from "@/lib/monedas";
import type { PerfilDTO, VistaCalendario, BilleteraDTO, TextosUI } from "@/types";

interface TopbarProps {
  perfiles: PerfilDTO[];
  perfilActual: PerfilDTO;
  billeteras: BilleteraDTO[];
  billeteraActivaId: number | null;
  modoCombo: "perfiles" | "billeteras";
  modalPerfilesAbierto: boolean;
  hayPendientesHoy?: boolean;
  cantidadPapelera: number;
  cantidadPendientes: number;
  programadosActivos: boolean;
  modoPrivacidad: boolean;
  paletaSobria: boolean;
  mostrarBotonPaletaTopbar: boolean;
  authPinActivo: boolean;
  textos: TextosUI;
  vistaActual?: VistaCalendario;
  vistaSemanalActiva?: boolean;
  onCambiarVista?: (vista: VistaCalendario) => void;
  modoEnfoque?: boolean;
  onToggleModoEnfoque?: () => void;
  zenBtnRef?: React.RefObject<HTMLButtonElement | null>;
  editModeTextos: boolean;
  onGuardarTexto: (clave: string, valor: string) => void;
  onTogglePrivacidad: () => void;
  onTogglePaletaSobria: () => void;
  onBloquearPin: () => void;
  onCambiarPerfil: (perfilId: number) => void;
  onCambiarBilletera: (billeteraId: number | null) => void;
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
  billeteras,
  billeteraActivaId,
  modoCombo,
  hayPendientesHoy,
  modalPerfilesAbierto,
  cantidadPapelera,
  cantidadPendientes,
  programadosActivos,
  modoPrivacidad,
  modoEnfoque,
  vistaActual,
  vistaSemanalActiva,
  onCambiarVista,
  zenBtnRef,
  authPinActivo,
  textos,
  onToggleModoEnfoque,
  onTogglePrivacidad,
  onBloquearPin,
  onCambiarPerfil,
  onCambiarBilletera,
  onClicIconoCombo,
  onContextMenuIconoCombo,
  onAbrirCategorias,
  onAbrirPapelera,
  onAbrirProgramados,
  onAbrirAjustes,
  onResetInicio,
}: TopbarProps) {
  const monedaInfo = obtenerMonedaInfo(perfilActual.moneda);
  const mostrarBil = modoCombo === "billeteras" && billeteras.length > 0;
  const opcionesPerfiles = perfiles.map((p) => {
    const m = obtenerMonedaInfo(p.moneda);
    return { value: String(p.id), label: p.nombre, hint: `${m.codigo} ${m.simbolo}` };
  });

  const opcionesBil: CustomSelectOption[] = [
    ...billeteras.map((b) => ({
      value: String(b.id),
      label: `${b.icono} ${b.nombre}`,
      hint: `[${b.atajo}]`,
    })),
    {
      value: "__TODOS__",
      label: `🌐 ${perfilActual.nombre}`,
      grupo: "Vista consolidada",
      variant: "special",
    },
  ];

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          {modoEnfoque && vistaActual && onCambiarVista && (
            <div className="view-tabs zen-view-tabs" role="tablist">
              <button type="button" className={`view-tab ${vistaActual === "dia" ? "active" : ""}`} onClick={() => onCambiarVista("dia")}>Día</button>
              {vistaSemanalActiva && (
                <button type="button" className={`view-tab ${vistaActual === "semana" ? "active" : ""}`} onClick={() => onCambiarVista("semana")}>Semana</button>
              )}
              <button type="button" className={`view-tab ${vistaActual === "mensual" ? "active" : ""}`} onClick={() => onCambiarVista("mensual")}>Mensual</button>
              <button type="button" className={`view-tab ${vistaActual === "anual" ? "active" : ""}`} onClick={() => onCambiarVista("anual")}>Anual</button>
            </div>
          )}
          <button
            type="button"
            onClick={onResetInicio}
            className="brand-title brand-title-wrap"
            style={{ background: "transparent", border: "none", cursor: "pointer" }}
          >
            <img
              src="/img/LOGO.svg"
              alt="Logo Calendario Financiero"
              width={28}
              height={28}
              className="brand-logo-outside"
            />
            <EditableText clave="brandTitle" textos={textos} />{" "}
            <span className="tabular-nums" style={{ color: "var(--neutral-color)", fontWeight: 700 }}>
              ({monedaInfo.simbolo})
            </span>
          </button>

          <div className={`profile-combo ${modalPerfilesAbierto ? "is-above-backdrop" : ""}`}>
            <button
              type="button"
              onClick={onClicIconoCombo}
              onContextMenu={onContextMenuIconoCombo}
              className="profile-gear-btn"
              title="Clic izquierdo: abrir modal · Clic derecho: alternar Perfiles / Billeteras"
              aria-label="Administrar perfiles y billeteras"
            >
              <AppIcon name={mostrarBil ? "billetera" : "perfilEngranaje"} size={17} />
            </button>
            <CustomSelect
              ariaLabel={mostrarBil ? "Seleccionar billetera" : "Seleccionar perfil"}
              className="compact"
              triggerClassName="profile-trigger"
              placeholder="Seleccionar"
              value={
                mostrarBil
                  ? billeteraActivaId
                    ? String(billeteraActivaId)
                    : "__TODOS__"
                  : String(perfilActual.id)
              }
              options={mostrarBil ? opcionesBil : opcionesPerfiles}
              onChange={(val) =>
                mostrarBil
                  ? onCambiarBilletera(val === "__TODOS__" ? null : Number(val))
                  : onCambiarPerfil(Number(val))
              }
            />
          </div>

          <button
            ref={zenBtnRef}
            type="button"
            onClick={onToggleModoEnfoque}
            className={`topbar-palette-btn btn-zen-orbit ${modoEnfoque ? "is-active" : ""}`}
            title="Modo Enfoque (clic o Esc para entrar/salir)"
            aria-label="Alternar Modo Enfoque"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </div>

        <div className="topbar-actions">
          <button type="button" className="btn btn-secondary btn-topbar-tool" onClick={onAbrirCategorias}>
            <AppIcon name="categorias" size={16} />
            <span>Categorías</span>
          </button>

          <button
            type="button"
            className={`btn btn-topbar-tool btn-topbar-icon ${
              cantidadPapelera > 0 ? "btn-danger" : "btn-secondary"
            }`}
            onClick={onAbrirPapelera}
            title={cantidadPapelera > 0 ? `Papelera (${cantidadPapelera})` : "Papelera vacía"}
            aria-label="Abrir papelera"
          >
            <AppIcon name="papelera" size={18} />
          </button>

          {programadosActivos && (
            <button type="button" className="btn btn-secondary btn-topbar-tool btn-topbar-icon topbar-badge-btn" onClick={onAbrirProgramados} title="Pagos Pendientes y Programados">
              <span
                className={hayPendientesHoy ? "hourglass-trampoline" : undefined}
                style={{ fontSize: "1.02rem", lineHeight: 1 }}
              >
                ⏳
              </span>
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
            <AppIcon name="ajustes" size={18} />
            <span>Ajustes</span>
          </button>
        </div>
      </div>
    </header>
  );
}