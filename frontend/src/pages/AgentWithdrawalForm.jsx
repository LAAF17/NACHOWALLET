import { useEffect, useState } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

function AgentWithdrawalForm() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({ nombre: "", telefono: "", monto: "", descripcion: "" });
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const loadProfile = async () => {
      setLoadingProfile(true);
      setError("");
      try {
        const response = await api.get("/wallet/me");
        setForm((prev) => ({
          ...prev,
          nombre: response.data?.nombre || user?.nombre || "",
          telefono: response.data?.telefono || user?.telefono || "",
        }));
      } catch (err) {
        setForm((prev) => ({
          ...prev,
          nombre: prev.nombre || user?.nombre || "",
          telefono: prev.telefono || user?.telefono || "",
        }));
        setError(err.response?.data?.message || "No se pudo cargar la informacion del usuario.");
      } finally {
        setLoadingProfile(false);
      }
    };
    loadProfile();
  }, []);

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
      telefono: String(form.telefono).trim(),
      monto: Number(form.monto),
      descripcion: String(form.descripcion).trim(),
    };

    if (!payload.nombre || !payload.telefono || !payload.monto || !payload.descripcion) {
      setError("Todos los campos son obligatorios.");
      return;
    }

    if (!window.confirm("Confirma que la informacion es correcta para ejecutar el retiro en agente.")) return;

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/cash-withdrawals/agent", payload);
      setSuccess("Retiro realizado exitosamente.");
      setResult(response.data);
      await refreshUser();
      setForm((prev) => ({ ...prev, monto: "", descripcion: "" }));
    } catch (err) {
      const backendMessage = err.response?.data?.message || (typeof err.response?.data === "string" ? err.response.data : "") || "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(backendMessage ? `${backendMessage}${backendDetail}` : `No se pudo completar el retiro. ${err.message || ""}`.trim());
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
            onClick={() => navigate("/dashboard", { state: { openCashModal: true } })}
            aria-label="Volver a opciones de retiro"
          >
            <ArrowLeft size={20} />
          </button>
          <h1>Retiro en Agente</h1>
        </header>

        <p className="hint">Valida la informacion del formulario antes de confirmar la transaccion.</p>

        {loadingProfile ? <p>Cargando datos del usuario...</p> : null}

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <label>
            Nombre de quien genera el retiro
            <input type="text" name="nombre" value={form.nombre} onChange={handleChange} autoComplete="name" required />
          </label>
          <label>
            Telefono
            <PhoneInput defaultCountry="SV" value={form.telefono} onChange={(v) => setForm(prev => ({ ...prev, telefono: v || "" }))} className="phone-input-container" required />
          </label>
          <label>
            Monto del retiro
            <input type="number" name="monto" min="0.01" step="0.01" value={form.monto} onChange={handleChange} required />
          </label>
          <label>
            Descripcion
            <input type="text" name="descripcion" value={form.descripcion} onChange={handleChange} autoComplete="off" required />
          </label>
          <button type="submit" disabled={submitting || loadingProfile}>
            {submitting ? "Procesando retiro..." : "Confirmar retiro"}
          </button>
        </form>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success">{success}</p> : null}

        {result ? (
          <div className="withdrawalResult">
            <p><strong>Codigo de retiro:</strong> {result.codigo_retiro}</p>
            <p><strong>Referencia:</strong> {result.referencia}</p>
            <p><strong>Saldo actual:</strong> ${Number(result.saldo_actual).toFixed(2)}</p>
            <p>Presenta este codigo en el agente para completar el retiro.</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}

export default AgentWithdrawalForm;
