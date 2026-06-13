import { useNavigate } from "react-router-dom";
import { Users, Store } from "lucide-react";

function LoadWalletOptions({ onClose }) {
  const navigate = useNavigate();

  const go = (path) => {
    onClose();
    navigate(path);
  };

  const options = [
    { icon: <Users size={26} />,      label: "Cargar billetera de terceros", path: "/load-wallet/third-party" },
    { icon: <Store size={26} />, label: "Pago en punto",  path: "/load-wallet/point-payment" },
  ];

  return (
    <div className="cashModal surface-enter">
      <header className="cashModal__header">
        <h1>Cargar billetera</h1>
        <button type="button" className="cashModal__closeBtn" onClick={onClose} aria-label="Cerrar">
          ✕
        </button>
      </header>

      <p className="cashModal__subtitle">Selecciona la forma en que deseas cargar tu billetera.</p>

      <div className="cashModal__options">
        {options.map(({ icon, label, path, disabled }) => (
          <button
            key={label}
            type="button"
            className={`cashOptionCard${disabled ? " cashOptionCard--disabled" : ""}`}
            onClick={() => !disabled && go(path)}
            disabled={disabled}
            title={disabled ? "Proximamente habilitado" : undefined}
          >
            <span className="cashOptionCard__icon">{icon}</span>
            <span className="cashOptionCard__label">
              {label}
              {disabled && <em className="cashOptionCard__soon"> — Proximamente</em>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default LoadWalletOptions;
