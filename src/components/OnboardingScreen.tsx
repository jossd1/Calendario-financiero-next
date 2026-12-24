"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CustomSelect, { type CustomSelectOption } from "@/components/CustomSelect";
import { MONEDAS_DISPONIBLES } from "@/lib/monedas";

export default function OnboardingScreen() {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [moneda, setMoneda] = useState("");
  const [error, setError] = useState("");
  const [creando, setCreando] = useState(false);

  const opcionesMoneda: CustomSelectOption[] = MONEDAS_DISPONIBLES.map((m) => ({
    value: m.codigo,
    label: `${m.codigo} · ${m.nombre}`,
    hint: m.simbolo,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!nombre.trim()) return setError("Ingresa un nombre para tu perfil.");
    if (!moneda) return setError("Selecciona una moneda principal.");

    setCreando(true);
    try {
      const res = await fetch("/api/perfiles/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          moneda,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "No se pudo crear el perfil.");
        return;
      }
      router.refresh();
    } catch {
      setError("Error de red al crear el perfil.");
    } finally {
      setCreando(false);
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
      }}
    >
      <section
        className="panel"
        style={{
          width: "100%",
          maxWidth: "460px",
          padding: "30px 26px",
          overflow: "visible",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <img
            src="/img/LOGO.svg"
            alt="Calendario Financiero"
            width={44}
            height={44}
            style={{
              borderRadius: "12px",
              padding: "4px",
              background: "linear-gradient(135deg, #17326e 0%, #071126 100%)",
              border: "1.5px solid rgba(56, 189, 248, 0.72)",
              boxShadow: "0 4px 0 0 #01090c",
            }}
          />
          <h1 className="panel-title" style={{ fontSize: "1.3rem" }}>
            Bienvenido a Calendario Financiero
          </h1>
          <p style={{ fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
            Crea un perfil y elige la moneda con la que deseas trabajar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-field">
            <label htmlFor="onb-nombre">Nombre del perfil</label>
            <input
              id="onb-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Personal, Empresa..."
              maxLength={80}
              className="input-control"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="onb-moneda">Moneda principal</label>
            <CustomSelect
              id="onb-moneda"
              ariaLabel="Moneda principal"
              placeholder="Selecciona una moneda..."
              value={moneda}
              options={opcionesMoneda}
              onChange={setMoneda}
            />
          </div>

          <div className="form-field">
            <label htmlFor="onb-desc">Descripción (opcional)</label>
            <input
              id="onb-desc"
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej. Finanzas diarias..."
              maxLength={160}
              className="input-control"
            />
          </div>

          {error && (
            <div style={{ fontSize: "0.8rem", color: "var(--expense-color)" }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={creando || !nombre.trim() || !moneda}
            className="btn btn-primary"
            style={{ width: "100%", marginTop: "4px" }}
          >
            {creando ? "Creando perfil..." : "Comenzar →"}
          </button>
        </form>
      </section>
    </main>
  );
}