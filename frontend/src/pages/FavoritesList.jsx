import { useState, useEffect } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { ArrowLeft, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/client.js";
import AnimatedModal from "../components/AnimatedModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function FavoritesList({ onClose }) {
  const { refreshUser } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [selectedFavorite, setSelectedFavorite] = useState(null);

  const [form, setForm] = useState({ nombre: "", identidad: "", correo: "", telefono: "" });
  const [transferForm, setTransferForm] = useState({ monto: "" });
  
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchFavorites = async () => {
    setLoading(true);
    try {
      const res = await api.get("/wallet/favorites");
      setFavorites(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, []);

  const handleAddChange = (e) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  
  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setError(""); setSuccess("");
    try {
      await api.post("/wallet/favorites", form);
      setSuccess("Favorito agregado.");
      setForm({ nombre: "", identidad: "", correo: "", telefono: "" });
      setShowAddModal(false);
      fetchFavorites();
    } catch (err) {
      setError(err.response?.data?.message || "Error al agregar favorito.");
    }
  };

  const openTransferModal = (fav) => {
    setSelectedFavorite(fav);
    setTransferForm({ monto: "" });
    setShowTransferModal(true);
  };

  const handleTransferChange = (e) => setTransferForm(prev => ({ ...prev, monto: e.target.value }));

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    setError(""); setSuccess("");
    try {
      const res = await api.post("/transactions/transfer/favorite", {
        identidad: selectedFavorite.identidad,
        monto: Number(transferForm.monto)
      });
      setSuccess(res.data.message);
      await refreshUser();
      setTimeout(() => setShowTransferModal(false), 2000);
    } catch (err) {
      setError(err.response?.data?.message || "Error al transferir.");
    }
  };

  return (
    <>
      <div className="cashModal surface-enter" style={{ width: "90vw", maxWidth: "800px", maxHeight: "85vh", display: "flex", flexDirection: "column" }}>
      <header className="cashModal__header">
        <h1>Mis Favoritos</h1>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button type="button" onClick={() => setShowAddModal(true)} style={{ width: "auto", padding: "6px 12px", fontSize: "0.9rem" }}>
            <UserPlus size={16} style={{ marginRight: 6, verticalAlign: 'middle' }}/> Agregar
          </button>
          <button type="button" className="cashModal__closeBtn" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
      </header>

        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}

        {loading ? <p>Cargando favoritos...</p> : (
          <div className="favoritesGrid">
            {favorites.length === 0 ? <p>No tienes favoritos registrados.</p> : null}
            {favorites.map(fav => (
              <div key={fav.id} className="favoriteCard" onClick={() => openTransferModal(fav)}>
                <div className="favAvatar">{fav.nombre.charAt(0).toUpperCase()}</div>
                <div>
                  <strong>{fav.nombre}</strong>
                  <p>{fav.identidad}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AnimatedModal open={showAddModal} onClose={() => setShowAddModal(false)}>
        <form className="cashModal surface-enter" onSubmit={handleAddSubmit}>
          <header className="cashModal__header">
            <h2>Agregar Favorito</h2>
            <button type="button" className="cashModal__closeBtn" onClick={() => setShowAddModal(false)}>✕</button>
          </header>
          <label>Nombre<input type="text" name="nombre" value={form.nombre} onChange={handleAddChange} required /></label>
          <label>Identidad<input type="text" name="identidad" value={form.identidad} onChange={handleAddChange} required /></label>
          <label>Correo<input type="email" name="correo" value={form.correo} onChange={handleAddChange} /></label>
          <label>Teléfono<PhoneInput defaultCountry="SV" value={form.telefono} onChange={(v) => setForm(prev => ({ ...prev, telefono: v || "" }))} className="phone-input-container" required /></label>
          <button type="submit">Guardar Favorito</button>
        </form>
      </AnimatedModal>

      <AnimatedModal open={showTransferModal && Boolean(selectedFavorite)} onClose={() => setShowTransferModal(false)}>
        {selectedFavorite ? (
          <form className="cashModal surface-enter" onSubmit={handleTransferSubmit}>
            <header className="cashModal__header">
              <h2>Transferir a {selectedFavorite.nombre}</h2>
              <button type="button" className="cashModal__closeBtn" onClick={() => setShowTransferModal(false)}>✕</button>
            </header>
            <p>Identidad: {selectedFavorite.identidad}</p>
            <label>Monto a transferir
              <input type="number" name="monto" min="0.01" step="0.01" value={transferForm.monto} onChange={handleTransferChange} required />
            </label>
            <button type="submit">Confirmar Transferencia</button>
          </form>
        ) : null}
      </AnimatedModal>
    </>
  );
}

export default FavoritesList;
