import { useEffect, useState } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

function AtmWithdrawalForm() {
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
        const phoneVal = response.data?.telefono || user?.telefono || "";
        setForm((prev) => ({
          ...prev,
          nombre: response.data?.nombre || user?.nombre || "",
          telefono: phoneVal && !phoneVal.startsWith("+") ? "+503" + phoneVal : phoneVal,
        }));
      } catch (err) {
        const phoneVal = user?.telefono || "";
        setForm((prev) => ({
          ...prev,
          nombre: prev.nombre || user?.nombre || "",
          telefono: phoneVal && !phoneVal.startsWith("+") ? "+503" + phoneVal : phoneVal,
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

    if (payload.monto % 100 !== 0) {
      setError("El monto de retiro en ATM debe ser un multiplo de 100.");
      return;
    }

    if (!window.confirm("Confirma que la informacion es correcta para generar el cupon de compra. Se cobrara una comision de $20.00 al canjearlo.")) return;

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/cash-withdrawals/coupon", payload);
      setSuccess("Cupon generado exitosamente.");
      setResult(response.data);
      await refreshUser();
      setForm((prev) => ({ ...prev, monto: "", descripcion: "" }));
    } catch (err) {
      const backendMessage = err.response?.data?.message || (typeof err.response?.data === "string" ? err.response.data : "") || "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(backendMessage ? `${backendMessage}${backendDetail}` : `No se pudo generar el cupon. ${err.message || ""}`.trim());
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
            aria-label="Volver a opciones"
          >
            <ArrowLeft size={20} />
          </button>
          <h1>Cupon de compra</h1>
        </header>

        <p className="hint">Genera un cupon de compra para pagar en un PuntoWallet. Costo de generacion: $20.00 (debitado al canjear).</p>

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
          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1rem" }}>
            <label>
              Monto del cupon
              <input type="number" name="monto" min="1" step="0.01" value={form.monto} onChange={handleChange} required />
            </label>
          </div>
          <label>
            Descripcion
            <input type="text" name="descripcion" value={form.descripcion} onChange={handleChange} autoComplete="off" required />
          </label>
          <button type="submit" disabled={submitting || loadingProfile}>
            {submitting ? "Procesando..." : "Crear cupon"}
          </button>
        </form>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success">{success}</p> : null}

        {result ? (
          <div className="withdrawalResult" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <p><strong>Codigo del cupon:</strong> <span style={{ fontSize: "1.5rem", fontWeight: "bold" }}>{result.codigo_retiro}</span></p>
            <p><strong>Referencia:</strong> {result.referencia}</p>
            <p>Presenta este codigo en el PuntoWallet para realizar tu pago.</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}

export default AtmWithdrawalForm;
