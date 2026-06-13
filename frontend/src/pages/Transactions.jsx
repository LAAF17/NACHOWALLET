import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const PAGE_SIZE = 20;

function Transactions() {
  const navigate = useNavigate();
  const { logout, refreshUser } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadTransactions = async () => {
      setError("");
      setLoading(true);
      try {
        const response = await api.get("/transactions/history", {
          params: { page, limit: PAGE_SIZE },
        });
        setTransactions(response.data.items || []);
        setPagination({
          total: response.data.total ?? 0,
          totalPages: response.data.totalPages ?? 1,
        });
      } catch (err) {
        setError(err.response?.data?.message || "No se pudo cargar el historial.");
      } finally {
        setLoading(false);
      }
    };

    loadTransactions();
  }, [page]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <main className="page">
      <section className="card wide">
        <header className="toolbar">
          <h1>Historial de transacciones</h1>
          <button type="button" onClick={handleLogout}>
            Cerrar sesion
          </button>
        </header>

        <div className="links">
          <Link to="/dashboard">Volver al dashboard</Link>
        </div>

        {loading ? <p>Cargando historial...</p> : null}
        {error ? <p className="error">{error}</p> : null}

        {!loading && !error && pagination.total === 0 ? (
          <p>No hay transacciones registradas.</p>
        ) : null}

        {!loading && !error && transactions.length > 0 ? (
          <>
            <div className="tableWrapper">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Usuario</th>
                    <th>Monto</th>
                    <th>Tipo</th>
                    <th>Canal</th>
                    <th>Referencia</th>
                    <th>Codigo retiro</th>
                    <th>Descripcion</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>{tx.id}</td>
                      <td>{tx.usuario || "-"}</td>
                      <td>${Number(tx.monto).toFixed(2)}</td>
                      <td>{tx.tipo}</td>
                      <td>{tx.canal || "-"}</td>
                      <td>{tx.referencia || "-"}</td>
                      <td>{tx.codigo_retiro || "-"}</td>
                      <td>{tx.descripcion || "-"}</td>
                      <td>{new Date(tx.fecha).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="paginationBar">
                <button
                  type="button"
                  className="paginationBtn"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </button>
                <span className="paginationInfo">
                  Pagina {page} de {pagination.totalPages} ({pagination.total} movimientos)
                </span>
                <button
                  type="button"
                  className="paginationBtn"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente
                </button>
              </div>
            )}
          </>
        ) : null}
      </section>
    </main>
  );
}

export default Transactions;
