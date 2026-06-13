import { useState } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { Link, useNavigate, useLocation } from "react-router-dom";
import api from "../api/client.js";
import LiquidGlassBackground from "../components/LiquidGlassBackground.jsx";

function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const accountType = location.state?.type || "NATURAL";

  const [form, setForm] = useState({
    nombre: "",
    identidad: "",
    email: "",
    telefono: "",
    edad: "",
    sexo: "",
    nombre_negocio: "",
    rubro_negocio: "",
    ciudad: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (accountType === "COMERCIANTE") {
      if (!/[a-zA-Z]/.test(form.identidad)) {
        setError("El numero de identidad comercial debe contener al menos una letra.");
        return;
      }
      if (form.identidad.length > 14) {
        setError("La identidad comercial debe tener maximo 14 caracteres.");
        return;
      }
    } else {
      if (form.identidad.length > 13) {
        setError("La identidad de persona natural debe tener maximo 13 caracteres.");
        return;
      }
      if (!/^\d+$/.test(form.identidad)) {
        setError("El numero de identidad debe contener solo numeros.");
        return;
      }
    }

    setLoading(true);

    try {
      const payload = { ...form, tipo_cuenta: accountType };
      const response = await api.post("/auth/register", payload);
      setSuccess(response.data.message || "Cuenta creada con exito.");
      setTimeout(() => {
        navigate("/create-password", {
          state: {
            email: form.email,
            identidad: form.identidad,
          },
        });
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo registrar el usuario.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page-container">
      <LiquidGlassBackground />
      <form className="card login-card" onSubmit={handleSubmit}>
        <h1 className="text-center">{accountType === "COMERCIANTE" ? "Registro Comercial" : "Crear cuenta"}</h1>
        
        <div className="auth-grid">
          <label>
            {accountType === "COMERCIANTE" ? "Nombre de usuario (1 Nombre y 1 Apellido)" : "Nombres (1 Nombre y 1 Apellido)"}
            <input
              type="text"
              name="nombre"
              placeholder="Ej: Juan Perez"
              value={form.nombre}
              onChange={handleChange}
              required
            />
          </label>
          
          {accountType === "COMERCIANTE" && (
            <>
              <label>
                Nombre del negocio
                <input
                  type="text"
                  name="nombre_negocio"
                  placeholder="Ej: Tienda El Sol"
                  value={form.nombre_negocio}
                  onChange={handleChange}
                  required
                />
              </label>
              <label>
                Rubro del negocio
                <select
                  name="rubro_negocio"
                  value={form.rubro_negocio}
                  onChange={handleChange}
                  required
                >
                  <option value="">Selecciona una opcion</option>
                  <option value="Minisuper/Mercado">Minisuper/Mercado</option>
                  <option value="Restaurante">Restaurante</option>
                  <option value="Servicios(Transporte, Estetica, Tecnicos, Otros)">Servicios(Transporte, Estetica, Tecnicos, Otros)</option>
                </select>
              </label>
            </>
          )}
          
          <label>
            Numero de identidad
            <input
              type="text"
              name="identidad"
              value={form.identidad}
              onChange={handleChange}
              minLength={accountType === "COMERCIANTE" ? 2 : 1}
              maxLength={accountType === "COMERCIANTE" ? 14 : 13}
              pattern={accountType === "COMERCIANTE" ? ".*[a-zA-Z].*" : "\\d+"}
              title={accountType === "COMERCIANTE" ? "Debe contener al menos una letra (max 14 caracteres)" : "Solo numeros (max 13 caracteres)"}
              required
            />
          </label>
          
          <label>
            Correo electronico
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              required
            />
          </label>
          
          <label>
            Numero de telefono
            <PhoneInput defaultCountry="SV" value={form.telefono} onChange={(v) => setForm(prev => ({ ...prev, telefono: v || "" }))} className="phone-input-container" required />
          </label>
          
          <label>
            Edad
            <input
              type="number"
              name="edad"
              value={form.edad}
              onChange={handleChange}
              min={1}
              required
            />
          </label>
          
          <label>
            Sexo
            <select name="sexo" value={form.sexo} onChange={handleChange} required>
              <option value="">Selecciona una opcion</option>
              <option value="Masculino">Masculino</option>
              <option value="Femenino">Femenino</option>
              <option value="Otro">Otro</option>
            </select>
          </label>
          
          <label>
            Ciudad
            <input
              type="text"
              name="ciudad"
              value={form.ciudad}
              onChange={handleChange}
              required
            />
          </label>
        </div>

        {error ? <p className="error text-center">{error}</p> : null}
        {success ? <p className="success text-center">{success}</p> : null}
        
        <div className="login-actions">
          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? "Guardando..." : "Crear mi cuenta"}
          </button>
          
          <div className="register-section">
            <p className="hint">¿Ya tienes cuenta?</p>
            <Link to="/login" className="create-account-btn">
              Inicia sesion aqui
            </Link>
          </div>
        </div>
      </form>
    </main>
  );
}

export default Register;
