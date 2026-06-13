import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../api/client.js";

import { useAuth } from "../context/AuthContext.jsx";

function ProcessWithdrawalForm() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [form, setForm] = useState({ nombre: "", monto: "", codigo: "" });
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
      nombre: String(form.nombre).trim(),
      monto: Number(form.monto),
      codigo: String(form.codigo).trim(),
    };

    if (!payload.nombre || !payload.monto || !payload.codigo) {
      setError("Todos los campos son obligatorios.");
      return;
    }

    if (!window.confirm("Confirma que la informacion es correcta para procesar el retiro.")) return;

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/cash-withdrawals/agent/process", payload);
      setSuccess(response.data.message);
      setResult(response.data);
      await refreshUser();
      setForm({ nombre: "", monto: "", codigo: "" });
    } catch (err) {
      const backendMessage = err.response?.data?.message || (typeof err.response?.data === "string" ? err.response.data : "") || "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(backendMessage ? `${backendMessage}${backendDetail}` : `No se pudo procesar el retiro. ${err.message || ""}`.trim());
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
          <h1>Procesar Retiro de Efectivo</h1>
        </header>

        <p className="hint">Valida el codigo de retiro proporcionado por el cliente y verifica su identidad.</p>

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <label>
            Nombre de quien realiza la transaccion
            <input type="text" name="nombre" value={form.nombre} onChange={handleChange} autoComplete="name" required />
          </label>
          <label>
            Monto del retiro
            <input type="number" name="monto" min="0.01" step="0.01" value={form.monto} onChange={handleChange} required />
          </label>
          <label>
            Codigo de retiro
            <input type="text" name="codigo" value={form.codigo} onChange={handleChange} autoComplete="off" required />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? "Procesando..." : "Procesar retiro"}
          </button>
        </form>

        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}

        {result && (
          <div className="withdrawalResult">
            <p><strong>ID Transaccion:</strong> {result.transaction_id}</p>
            <p><strong>Saldo actual del PuntoWallet:</strong> ${Number(result.saldo_actual).toFixed(2)}</p>
          </div>
        )}
      </section>
    </main>
  );
}

export default ProcessWithdrawalForm;
