import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../api/client.js";

import { useAuth } from "../context/AuthContext.jsx";

function PosTerminalForm() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [form, setForm] = useState({
    nombre: "",
    identidad: "",
    monto_cupon: "",
    codigo: "",
    valor_compra: "",
    opcion_devolucion: "cuenta",
    cliente_id_devolucion: "",
    cliente_nombre_devolucion: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const isDiferenciaPositive = () => {
    const cupon = Number(form.monto_cupon) || 0;
    const compra = Number(form.valor_compra) || 0;
    return cupon > compra;
  };

  const diferenciaAmount = () => {
    const cupon = Number(form.monto_cupon) || 0;
    const compra = Number(form.valor_compra) || 0;
    return cupon - compra;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setResult(null);

    const payload = {
      nombre: String(form.nombre).trim(),
      identidad: String(form.identidad).trim(),
      monto_cupon: Number(form.monto_cupon),
      codigo: String(form.codigo).trim(),
      valor_compra: Number(form.valor_compra),
      opcion_devolucion: isDiferenciaPositive() ? form.opcion_devolucion : "none",
      cliente_id_devolucion: String(form.cliente_id_devolucion).trim(),
      cliente_nombre_devolucion: String(form.cliente_nombre_devolucion).trim(),
    };

    if (!payload.nombre || !payload.identidad || !payload.monto_cupon || !payload.codigo || !payload.valor_compra) {
      setError("Los campos principales son obligatorios.");
      return;
    }

    if (payload.valor_compra > payload.monto_cupon) {
      setError("El valor de la compra no puede ser mayor al monto del cupon.");
      return;
    }

    if (isDiferenciaPositive() && payload.opcion_devolucion === "cuenta") {
      if (!payload.cliente_id_devolucion || !payload.cliente_nombre_devolucion) {
        setError("Para devolver el cambio a la cuenta, debes ingresar el ID y Nombre del cliente.");
        return;
      }
    }

    if (!window.confirm("Confirma que la informacion es correcta para procesar el pago.")) return;

    setSubmitting(true);
    try {
      const response = await api.post("/transactions/cash-withdrawals/coupon/process", payload);
      setSuccess(response.data.message);
      setResult(response.data);
      await refreshUser();
      setForm({
        nombre: "",
        identidad: "",
        monto_cupon: "",
        codigo: "",
        valor_compra: "",
        opcion_devolucion: "cuenta",
        cliente_id_devolucion: "",
        cliente_nombre_devolucion: "",
      });
    } catch (err) {
      const backendMessage = err.response?.data?.message || (typeof err.response?.data === "string" ? err.response.data : "") || "";
      const backendDetail = err.response?.data?.detail ? ` Detalle: ${err.response.data.detail}` : "";
      setError(backendMessage ? `${backendMessage}${backendDetail}` : `No se pudo procesar el pago. ${err.message || ""}`.trim());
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
          <h1>Caja (PuntoWallet)</h1>
        </header>

        <p className="hint">Canjea un Cupon de Compra. Ingresa los datos del cliente y el valor del servicio.</p>

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Nombre del cliente
              <input type="text" name="nombre" value={form.nombre} onChange={handleChange} required />
            </label>
            <label>
              Identidad del cliente
              <input type="text" name="identidad" value={form.identidad} onChange={handleChange} required />
            </label>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Monto del cupon
              <input type="number" name="monto_cupon" min="1" step="0.01" value={form.monto_cupon} onChange={handleChange} required />
            </label>
            <label>
              Codigo de 6 digitos
              <input type="text" name="codigo" value={form.codigo} onChange={handleChange} required />
            </label>
          </div>

          <label>
            Valor de compra/servicio
            <input type="number" name="valor_compra" min="1" step="0.01" value={form.valor_compra} onChange={handleChange} required />
          </label>

          {isDiferenciaPositive() && (
            <div style={{ marginTop: "1rem", padding: "1rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px" }}>
              <p style={{ marginBottom: "1rem", fontWeight: "bold" }}>
                Diferencia sobrante: ${diferenciaAmount().toFixed(2)}
              </p>
              <label>Opcion de devolucion:</label>
              <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input
                    type="radio"
                    name="opcion_devolucion"
                    value="cuenta"
                    checked={form.opcion_devolucion === "cuenta"}
                    onChange={handleChange}
                  />
                  Devolver cambio a cuenta
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input
                    type="radio"
                    name="opcion_devolucion"
                    value="efectivo"
                    checked={form.opcion_devolucion === "efectivo"}
                    onChange={handleChange}
                  />
                  Devolucion en efectivo
                </label>
              </div>

              {form.opcion_devolucion === "cuenta" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                  <label>
                    ID del cliente (Devolucion)
                    <input type="text" name="cliente_id_devolucion" value={form.cliente_id_devolucion} onChange={handleChange} required />
                  </label>
                  <label>
                    Nombre del cliente (Devolucion)
                    <input type="text" name="cliente_nombre_devolucion" value={form.cliente_nombre_devolucion} onChange={handleChange} required />
                  </label>
                </div>
              )}
            </div>
          )}

          <button type="submit" disabled={submitting}>
            {submitting ? "Procesando..." : "Canjear cupon"}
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

export default PosTerminalForm;
