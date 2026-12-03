"use client";

interface BilleteraEdicionFormProps {
  nombreOriginal: string;
  icono: string;
  nombre: string;
  atajo: string;
  procesando: boolean;
  onCambiarIcono: (val: string) => void;
  onCambiarNombre: (val: string) => void;
  onCambiarAtajo: (val: string) => void;
  onCancelar: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export default function BilleteraEdicionForm({
  nombreOriginal,
  icono,
  nombre,
  atajo,
  procesando,
  onCambiarIcono,
  onCambiarNombre,
  onCambiarAtajo,
  onCancelar,
  onSubmit,
}: BilleteraEdicionFormProps) {
  return (
    <form onSubmit={(e) => void onSubmit(e)} className="modal-edit-card">
      <span className="modal-edit-card-title">
        Editando billetera: <strong>{nombreOriginal}</strong>
      </span>
      <div className="modal-sub-form-row">
        <input
          type="text"
          value={icono}
          onChange={(e) => onCambiarIcono(e.target.value)}
          className="input-control modal-sub-icon-input"
          placeholder="Icono"
          maxLength={6}
        />
        <input
          type="text"
          value={nombre}
          onChange={(e) => onCambiarNombre(e.target.value)}
          className="input-control"
          placeholder="Nombre de la billetera"
          required
          maxLength={40}
          style={{ flex: 2, minWidth: "140px" }}
        />
        <input
          type="text"
          value={atajo}
          onChange={(e) => onCambiarAtajo(e.target.value)}
          className="input-control"
          placeholder="Atajo"
          required
          maxLength={10}
          style={{ flex: 1, minWidth: "85px" }}
        />
      </div>
      <div className="modal-edit-card-actions">
        <button type="button" onClick={onCancelar} className="btn btn-secondary btn-sm">
          Cancelar
        </button>
        <button type="submit" disabled={procesando} className="btn btn-primary btn-sm">
          Guardar Cambios
        </button>
      </div>
    </form>
  );
}