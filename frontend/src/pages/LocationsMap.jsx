import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import api from "../api/client.js";
import { DEFAULT_CENTER } from "../constants/cityCoordinates.js";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";

const DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

function LocationsMap({ onClose }) {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchLocations = async () => {
      setLoading(true);
      try {
        const res = await api.get("/wallet/locations");
        setLocations(res.data);
      } catch (err) {
        console.error("Error fetching locations", err);
      } finally {
        setLoading(false);
      }
    };
    fetchLocations();
  }, []);

  const mapCenter =
    locations.length > 0
      ? [locations[0].latitud, locations[0].longitud]
      : DEFAULT_CENTER;

  return (
    <div className="cashModal surface-enter" style={{ height: "85vh", width: "90vw", maxWidth: "1000px", display: "flex", flexDirection: "column" }}>
      <header className="cashModal__header">
        <h1>Ubicaciones de Comercios</h1>
        <button type="button" className="cashModal__closeBtn" onClick={onClose} aria-label="Cerrar">
          ✕
        </button>
      </header>

      <p className="hint">Puntos Wallet registrados en el mapa segun su ciudad.</p>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 280px", gap: "20px", marginTop: "1rem", overflow: "hidden" }}>
        <div style={{ position: "relative", borderRadius: "12px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)" }}>
          {loading ? (
            <p style={{ padding: "20px" }}>Cargando mapa...</p>
          ) : (
            <MapContainer center={mapCenter} zoom={7} style={{ height: "100%", width: "100%" }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {locations.map((loc) => (
                <Marker key={loc.id} position={[loc.latitud, loc.longitud]}>
                  <Popup>
                    <strong style={{ color: "#000" }}>{loc.nombre_negocio || loc.nombre}</strong>
                    <br />
                    <span style={{ color: "#333" }}>{loc.ciudad}</span>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </div>

        <div style={{ background: "rgba(15,23,42,0.6)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)", overflowY: "auto", padding: "16px" }}>
          <h3 style={{ marginTop: 0, marginBottom: "16px", fontSize: "1.1rem" }}>Comercios Registrados</h3>
          {loading ? (
            <p>Cargando...</p>
          ) : locations.length === 0 ? (
            <p>No hay comercios.</p>
          ) : (
            locations.map((loc) => (
              <div key={loc.id} style={{ marginBottom: "12px", paddingBottom: "12px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                <strong style={{ display: "block", color: "#fff", fontSize: "0.95rem" }}>{loc.nombre_negocio || loc.nombre}</strong>
                <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>{loc.ciudad}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default LocationsMap;
