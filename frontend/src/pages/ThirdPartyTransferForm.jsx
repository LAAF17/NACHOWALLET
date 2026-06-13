import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

function ThirdPartyTransferForm() {
  const navigate = useNavigate();
  const { refreshUser, logout } = useAuth();
  const [form, setForm] = useState({
    identidad: "",
    monto: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const payload = {
      identidad: String(form.identidad).trim(),
      monto: Number(form.monto),
    };

    if (!payload.identidad || !payload.monto) {
      setError("Todos los campos son obligatorios.");
      return;
    }

    if (payload.monto <= 0) {
      setError("El monto a transferir debe ser mayor a cero.");
      return;
    }

    const isConfirmed = window.confirm(
      "Confirma que la identidad y el monto son correctos."
    );

    if (!isConfirmed) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/transfer/third-party", payload);
      setSuccess(response.data.message || "Transferencia realizada.");
      await refreshUser();
      setForm({
        identidad: "",
        monto: "",
      });
    } catch (err) {
      const backendMessage =
        err.response?.data?.message ||
        (typeof err.response?.data === "string" ? err.response.data : "") ||
        "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(
        backendMessage
          ? `${backendMessage}${backendDetail}`
          : `No se pudo completar la transaccion. ${err.message || ""}`.trim()
      );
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
            onClick={() => navigate("/dashboard", { state: { openLoadModal: true } })}
            aria-label="Volver a metodos de carga"
          >
            <ArrowLeft size={20} />
          </button>
          <h1>Cargar Billetera de Terceros</h1>
        </header>

        <p className="hint">Ingresa la identidad del beneficiario a cargar.</p>

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <label>
            Identidad del beneficiario (15 digitos)
            <input
              type="text"
              name="identidad"
              value={form.identidad}
              onChange={handleChange}
              placeholder="000000000000000"
              maxLength="15"
              required
            />
          </label>

          <label>
            Monto a transferir
            <input
              type="number"
              name="monto"
              min="0.01"
              step="0.01"
              value={form.monto}
              onChange={handleChange}
              required
            />
          </label>

          <button type="submit" disabled={submitting}>
            {submitting ? "Cargando billetera..." : "Ejecutar carga"}
          </button>
        </form>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success">{success}</p> : null}


      </section>
    </main>
  );
}

export default ThirdPartyTransferForm;
