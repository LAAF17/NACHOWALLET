import { useNavigate, Link } from "react-router-dom";
import { User, Store } from "lucide-react";
import LiquidGlassBackground from "../components/LiquidGlassBackground.jsx";

function RegisterType() {
  const navigate = useNavigate();

  const handleSelect = (type) => {
    navigate("/register", { state: { type } });
  };

  return (
    <main className="login-page-container">
      <LiquidGlassBackground />
      <div className="card wide register-type-card">
        <h1 className="text-center">Selecciona tu tipo de cuenta</h1>
        <p className="text-center hint-text">
          Elige como quieres utilizar NachoWallet. Podras acceder a funciones disenadas especialmente para ti.
        </p>

        <div className="type-options-grid">
          <button
            type="button"
            className="type-option-card"
            onClick={() => handleSelect("NATURAL")}
          >
            <div className="icon-wrapper bg-blue">
              <User size={36} color="#3b82f6" />
            </div>
            <h2>Persona Natural</h2>
            <p>
              Ideal para enviar y recibir dinero, pagar servicios y retirar efectivo de forma sencilla.
            </p>
          </button>

          <button
            type="button"
            className="type-option-card"
            onClick={() => handleSelect("COMERCIANTE")}
          >
            <div className="icon-wrapper bg-purple">
              <Store size={36} color="#8b5cf6" />
            </div>
            <h2>Comerciante / PuntoWallet</h2>
            <p>
              Habilita tu negocio para cobrar a clientes, realizar retiros y gestionar tus ventas diarias.
            </p>
          </button>
        </div>

        <p className="hint text-center mt-20">
          Ya tienes cuenta? <Link to="/login">Inicia sesion</Link>
        </p>
      </div>
    </main>
  );
}

export default RegisterType;
