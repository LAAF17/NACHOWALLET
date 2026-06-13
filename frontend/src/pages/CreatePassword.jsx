import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../api/client.js";
import LiquidGlassBackground from "../components/LiquidGlassBackground.jsx";

function CreatePassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    email: location.state?.email || "",
    identidad: location.state?.identidad || "",
    password: "",
    confirmPassword: "",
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

    if (form.identidad.trim() === "") {
      setError("La identidad es requerida.");
      return;
    }
    if (form.password.length < 8) {
      setError("La contrasena debe tener al menos 8 caracteres.");
      return;
    }
    if (!/[a-zA-Z]/.test(form.password)) {
      setError("La contrasena debe incluir al menos una letra.");
      return;
    }
    if (!/\d/.test(form.password)) {
      setError("La contrasena debe incluir al menos un numero.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Las contrasenas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/auth/create-password", {
        email: form.email,
        identidad: form.identidad,
        password: form.password,
      });
      setSuccess(response.data.message || "Contrasena creada con exito.");
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo crear la contrasena.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page-container">
      <LiquidGlassBackground />
      <form className="card login-card" onSubmit={handleSubmit}>
        <h1 className="text-center">Crear contraseña</h1>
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
          Numero de identidad
          <input
            type="text"
            name="identidad"
            value={form.identidad}
            onChange={handleChange}
            minLength={2}
            maxLength={16}
            required
          />
        </label>
        <label>
          Contrasena
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          Confirmar contrasena
          <input
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={handleChange}
            required
          />
        </label>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success">{success}</p> : null}

        <button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Guardar contrasena"}
        </button>
        <Link className="backBtn" to="/login">
          Regresar
        </Link>
      </form>
    </main>
  );
}

export default CreatePassword;
