import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Wallet } from "lucide-react";
import api from "../api/client.js";

import { useAuth } from "../context/AuthContext.jsx";

function LoadWalletMerchantForm() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [form, setForm] = useState({
    identidad: "",
    nombre: "",
    monto: "",
    descripcion: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setResult(null);

    const payload = {
      identidad: String(form.identidad).trim(),
      nombre: String(form.nombre).trim(),
      monto: Number(form.monto),
      descripcion: String(form.descripcion).trim(),
    };

    if (!payload.identidad || !payload.nombre || !payload.monto) {
      setError("La identidad, nombre y monto son obligatorios.");
      return;
    }

    if (payload.monto <= 0) {
      setError("El monto debe ser mayor a cero.");
      return;
    }

    if (!window.confirm(`¿Confirmas que recibiste $${payload.monto.toFixed(2)} en efectivo de ${payload.nombre}?`)) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/load-wallet/merchant-process", payload);
      setSuccess(response.data.message);
      setResult(response.data);
      await refreshUser();
      setForm({
        identidad: "",
        nombre: "",
        monto: "",
        descripcion: "",
      });
    } catch (err) {
      const backendMessage = err.response?.data?.message || (typeof err.response?.data === "string" ? err.response.data : "") || "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(backendMessage ? `${backendMessage}${backendDetail}` : `No se pudo procesar la carga. ${err.message || ""}`.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="page">
      <section className="card wide">
        <header className="toolbar">
          <button
            type="button"
            className="backIconBtn"
            onClick={() => navigate("/dashboard")}
            aria-label="Volver al dashboard"
          >
            <ArrowLeft size={20} />
          </button>
          <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
            <Wallet color="#4f46e5" size={24} />
            <h1 style={{margin: 0}}>Carga de Billeteras</h1>
          </div>
        </header>

        <p className="hint">
          Registra un depósito en efectivo. Esto transferirá tu saldo digital a la cuenta del usuario e incrementará tu registro de efectivo en caja. No hay cobro de comisiones.
        </p>

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Identidad del receptor (DNI/Cédula)
              <input type="text" name="identidad" value={form.identidad} onChange={handleChange} required placeholder="Ej. 0801199012345" />
            </label>
            <label>
              Nombre del receptor
              <input type="text" name="nombre" value={form.nombre} onChange={handleChange} required placeholder="Nombre completo" />
            </label>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Monto a cargar ($)
              <input type="number" name="monto" min="1" step="0.01" value={form.monto} onChange={handleChange} required placeholder="0.00" />
            </label>
            <label>
              Descripción (Opcional)
              <input type="text" name="descripcion" value={form.descripcion} onChange={handleChange} placeholder="Motivo o referencia" />
            </label>
          </div>

          <button type="submit" disabled={submitting} style={{marginTop: "20px"}}>
            {submitting ? "Procesando..." : "Confirmar Recarga"}
          </button>
        </form>

        {error && <p className="error" style={{marginTop: "16px"}}>{error}</p>}
        {success && <p className="success" style={{marginTop: "16px"}}>{success}</p>}

        {result && (
          <div className="withdrawalResult" style={{background: "rgba(79, 70, 229, 0.1)", borderColor: "rgba(79, 70, 229, 0.3)", color: "#3B3B3B"}}>
            <p><strong>ID Transacción:</strong> {result.transaction_id}</p>
            <p><strong>Efectivo en Caja actualizado:</strong> ${Number(result.efectivo_caja).toFixed(2)}</p>
            <p><strong>Tu Saldo Digital restante:</strong> ${Number(result.saldo_actual).toFixed(2)}</p>
          </div>
        )}
      </section>
    </main>
  );
}

export default LoadWalletMerchantForm;
