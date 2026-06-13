import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';

function PostalWithdrawalForm() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  
  const [form, setForm] = useState({
    emisor_nombre: "",
    emisor_telefono: "",
    receptor_nombre: "",
    receptor_identidad: "",
    receptor_telefono: "",
    receptor_ciudad: "",
    monto: "",
    descripcion: "",
  });

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);
  const [cities, setCities] = useState([]);

  useEffect(() => {
    const loadCities = async () => {
      try {
        const response = await api.get("/wallet/cities");
        setCities(response.data);
      } catch (err) {
        console.error("Failed to load cities", err);
      }
    };
    loadCities();
  }, []);

  useEffect(() => {
    const loadProfile = async () => {
      setLoadingProfile(true);
      setError("");
      try {
        const response = await api.get("/wallet/me");
        setForm((prev) => ({
          ...prev,
          emisor_nombre: response.data?.nombre || user?.nombre || "",
          emisor_telefono: response.data?.telefono || user?.telefono || "",
        }));
      } catch (err) {
        setForm((prev) => ({
          ...prev,
          emisor_nombre: prev.emisor_nombre || user?.nombre || "",
          emisor_telefono: prev.emisor_telefono || user?.telefono || "",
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
      receptor_nombre: String(form.receptor_nombre).trim(),
      receptor_identidad: String(form.receptor_identidad).trim(),
      receptor_telefono: String(form.receptor_telefono).trim(),
      receptor_ciudad: String(form.receptor_ciudad).trim(),
      monto: Number(form.monto),
      descripcion: String(form.descripcion).trim(),
    };

    if (
      !payload.receptor_nombre || 
      !payload.receptor_identidad || 
      !payload.receptor_telefono || 
      !payload.receptor_ciudad || 
      !payload.monto || 
      !payload.descripcion
    ) {
      setError("Todos los campos del giro son obligatorios.");
      return;
    }

    if (!window.confirm("Se deduciran $10.00 por comision administrativa. Confirma que la informacion es correcta para ejecutar el giro postal.")) return;

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/cash-withdrawals/postal", payload);
      setSuccess("Giro postal solicitado exitosamente.");
      setResult(response.data);
      await refreshUser();
      setForm((prev) => ({
        ...prev,
        receptor_nombre: "",
        receptor_identidad: "",
        receptor_telefono: "",
        receptor_ciudad: "",
        monto: "",
        descripcion: "",
      }));
    } catch (err) {
      const backendMessage = err.response?.data?.message || (typeof err.response?.data === "string" ? err.response.data : "") || "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(backendMessage ? `${backendMessage}${backendDetail}` : `No se pudo completar el giro. ${err.message || ""}`.trim());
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
          <h1>Giro Postal a Terceros</h1>
        </header>

        <p className="hint">
          El giro tiene un costo administrativo de $10.00 que se descontara de tu saldo.
          Asegurate de que haya un PuntoWallet en la ciudad de destino.
        </p>

        {loadingProfile ? <p>Cargando datos del usuario...</p> : null}

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Tu Nombre (Emisor)
              <input type="text" name="emisor_nombre" value={form.emisor_nombre} disabled />
            </label>
            <label>
              Tu Telefono
              <input type="tel" name="emisor_telefono" value={form.emisor_telefono} disabled />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Nombre del receptor
              <input type="text" name="receptor_nombre" value={form.receptor_nombre} onChange={handleChange} required />
            </label>
            <label>
              Identidad del receptor
              <input type="text" name="receptor_identidad" value={form.receptor_identidad} onChange={handleChange} required />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Telefono del receptor
              <PhoneInput
                defaultCountry="SV"
                value={form.receptor_telefono}
                onChange={(v) => setForm(prev => ({ ...prev, receptor_telefono: v || "" }))}
                className="phone-input-container"
                required
              />
            </label>
            <label>
              Ciudad del receptor
              <select name="receptor_ciudad" value={form.receptor_ciudad} onChange={handleChange} required>
                <option value="">Seleccione una ciudad</option>
                {cities.map((city, idx) => (
                  <option key={idx} value={city}>{city}</option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Monto a enviar (sin incluir comision)
              <input type="number" name="monto" min="0.01" step="0.01" value={form.monto} onChange={handleChange} required />
            </label>
            <label>
              Descripcion
              <input type="text" name="descripcion" value={form.descripcion} onChange={handleChange} autoComplete="off" required />
            </label>
          </div>

          <button type="submit" disabled={submitting || loadingProfile}>
            {submitting ? "Procesando giro..." : "Confirmar giro postal"}
          </button>
        </form>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success">{success}</p> : null}

        {result ? (
          <div className="withdrawalResult">
            <p><strong>Codigo de retiro (Giro):</strong> <span style={{ fontSize: "1.2rem", fontWeight: "bold" }}>{result.codigo_retiro}</span></p>
            <p><strong>Referencia:</strong> {result.referencia}</p>
            <p><strong>Comision cobrada:</strong> ${Number(result.comision_cobrada).toFixed(2)}</p>
            <p><strong>Nuevo saldo:</strong> ${Number(result.saldo_actual).toFixed(2)}</p>
            <p>Comparte este codigo con el receptor para que pueda retirar los fondos en cualquier PuntoWallet de su ciudad.</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}

export default PostalWithdrawalForm;
