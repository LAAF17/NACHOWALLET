import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import LiquidGlassBackground from "../components/LiquidGlassBackground.jsx";

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", form);
      login(response.data);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo iniciar sesion.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page-container">
      <LiquidGlassBackground />
      <form className="card login-card" onSubmit={handleSubmit}>
        <h1 className="text-center">Iniciar sesión</h1>
        
        <div className="login-fields-row">
          <label>
            Email
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              required
            />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              required
            />
          </label>
        </div>

        {error ? <p className="error text-center">{error}</p> : null}
        
        <div className="login-actions">
          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? "Ingresando..." : "Entrar a mi billetera"}
          </button>
          
          <div className="register-section">
            <p className="hint">¿Aún no tienes una cuenta?</p>
            <Link to="/register-type" className="create-account-btn">
              Crear cuenta nueva
            </Link>
          </div>
        </div>
      </form>
    </main>
  );
}

export default Login;
