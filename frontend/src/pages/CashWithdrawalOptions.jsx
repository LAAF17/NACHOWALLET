import { useNavigate } from "react-router-dom";
import { Building2, CreditCard, Send } from "lucide-react";

function CashWithdrawalOptions({ onClose }) {
  const navigate = useNavigate();

  const go = (path) => {
    onClose();
    navigate(path);
  };

  const options = [
    { icon: <Building2 size={26} />, label: "Retiro en agente", path: "/cash-withdrawals/agent" },
    { icon: <CreditCard size={26} />, label: "Cupon de compra",   path: "/cash-withdrawals/atm"   },
    { icon: <Send size={26} />,       label: "Giro postal a terceros", path: "/cash-withdrawals/postal" },
  ];

  return (
    <div className="cashModal surface-enter">
      <header className="cashModal__header">
        <h1>Retiros en efectivo</h1>
        <button type="button" className="cashModal__closeBtn" onClick={onClose} aria-label="Cerrar">
          ✕
        </button>
      </header>

      <p className="cashModal__subtitle">Selecciona el tipo de retiro que deseas realizar.</p>

      <div className="cashModal__options">
        {options.map(({ icon, label, path }) => (
          <button key={path} type="button" className="cashOptionCard" onClick={() => go(path)}>
            <span className="cashOptionCard__icon">{icon}</span>
            <span className="cashOptionCard__label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default CashWithdrawalOptions;
