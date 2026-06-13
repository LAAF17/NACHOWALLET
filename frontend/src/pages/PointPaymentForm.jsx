import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Store } from "lucide-react";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

function PointPaymentForm() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const isComerciante = user?.tipo_cuenta === "COMERCIANTE";

  const [form, setForm] = useState({
    identidad_destino: "",
    monto: "",
    descripcion: "",
  });
  const [submitting, setSubmitting] = useState(false);

  // Solamente caratula por ahora, no conectaremos a un endpoint real
  const handleSubmit = (event) => {
    event.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      alert("Funcion en desarrollo. Pronto podras usar Pago en Punto.");
      setSubmitting(false);
    }, 800);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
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
          <h1>
            {isComerciante ? "Cobro en Punto (Comerciante)" : "Pago en Punto"}
          </h1>
        </header>

        <p className="hint">
          {isComerciante 
            ? "Genera un cobro a un cliente registrado en la billetera." 
            : "Paga en comercios registrados utilizando tu saldo."}
        </p>

        <form onSubmit={handleSubmit} className="withdrawalForm">
          <label>
            {isComerciante ? "Identidad del Cliente" : "Identidad del Comercio (O Codigo)"}
            <input 
              type="text" 
              name="identidad_destino" 
              value={form.identidad_destino} 
              onChange={handleChange} 
              required 
            />
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <label>
              Monto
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
            <label>
              Descripcion de la compra
              <input 
                type="text" 
                name="descripcion" 
                value={form.descripcion} 
                onChange={handleChange} 
                autoComplete="off" 
                required 
              />
            </label>
          </div>
          
          <button type="submit" disabled={submitting}>
            {submitting 
              ? "Procesando..." 
              : isComerciante ? "Generar Cobro" : "Realizar Pago"}
          </button>
        </form>

      </section>
    </main>
  );
}

export default PointPaymentForm;
