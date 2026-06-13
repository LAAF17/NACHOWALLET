import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Wallet, LayoutDashboard, DollarSign, LogOut, ArrowUpRight, ArrowDownLeft, Minus, Bell, TrendingUp, ChevronLeft, ChevronRight } from "lucide-react";
import Transactions from "./Transactions.jsx";
import CashWithdrawalOptions from "./CashWithdrawalOptions.jsx";
import LoadWalletOptions from "./LoadWalletOptions.jsx";
import LocationsMap from "./LocationsMap.jsx";
import FavoritesList from "./FavoritesList.jsx";
import ActivityCalendar from "./ActivityCalendar.jsx";
import AnimatedModal from "../components/AnimatedModal.jsx";

const DASHBOARD_SECTIONS = {
  RESUMEN: "resumen",
  SALDO: "saldo",
  GANANCIAS: "ganancias",
};

function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [balance, setBalance] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [txPage, setTxPage] = useState(1);
  const [txPagination, setTxPagination] = useState({ total: 0, totalPages: 1 });
  const [txSummary, setTxSummary] = useState({ ingresos: 0, egresos: 0, lastTxDate: null });
  const [error, setError] = useState("");
  const [transactionsError, setTransactionsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [activeSection, setActiveSection] = useState(DASHBOARD_SECTIONS.RESUMEN);
  const [showCashModal, setShowCashModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showNachoModal, setShowNachoModal] = useState(false);
  const [showLocationsModal, setShowLocationsModal] = useState(false);
  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Carousel refs & state
  const carouselRef = useRef(null);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth < 650 : false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      setIsMobile(window.innerWidth < 650);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const scrollCarousel = useCallback((direction) => {
    const track = carouselRef.current;
    if (!track) return;
    const pageWidth = track.querySelector('.summaryCarouselPage')?.offsetWidth || track.offsetWidth || 600;
    track.scrollBy({ left: direction * pageWidth, behavior: 'smooth' });
  }, []);

  const handleCarouselScroll = useCallback(() => {
    const track = carouselRef.current;
    if (!track) return;
    const pageWidth = track.querySelector('.summaryCarouselPage')?.offsetWidth || track.offsetWidth || 600;
    const pageIdx = Math.round(track.scrollLeft / pageWidth);
    setActivePageIdx(pageIdx);
  }, []);

  const scrollToPage = useCallback((pageIdx) => {
    const track = carouselRef.current;
    if (!track) return;
    const pageWidth = track.querySelector('.summaryCarouselPage')?.offsetWidth || track.offsetWidth || 600;
    track.scrollTo({ left: pageIdx * pageWidth, behavior: 'smooth' });
  }, []);

  // Ganancias State
  const [earnings, setEarnings] = useState(null);
  const [earningsHistory, setEarningsHistory] = useState([]);
  const [loadingEarnings, setLoadingEarnings] = useState(false);
  const [earningsError, setEarningsError] = useState("");
  const [transferForm, setTransferForm] = useState({ identidad: "", monto: "" });
  const [transferState, setTransferState] = useState({ submitting: false, error: "", success: "" });

  // Helpers para clasificar transacciones — centralizados para evitar duplicacion
  const isTxOut = (tipo) => {
    const t = (tipo || "").toLowerCase();
    return t.includes("salida") || t.includes("retiro") || t.includes("egreso") || t === "pago_cupon" || t === "comision_cupon" || t === "cambio_efectivo";
  };
  const isTxIn = (tipo) => {
    const t = (tipo || "").toLowerCase();
    return t.includes("entrada") || t.includes("ingreso") || t.includes("recarga") || t.includes("transferencia") || t === "cobro_cupon" || t === "reintegro_cupon";
  };

  // Auto-open modal when returning from a form via navigation state
  useEffect(() => {
    if (location.state?.openCashModal) {
      setShowCashModal(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
    if (location.state?.openLoadModal) {
      setShowLoadModal(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  useEffect(() => {
    const loadData = async () => {
      setError("");
      setLoading(true);
      try {
        const updated = await refreshUser();
        if (updated) {
          setProfile(updated);
          setBalance(updated.saldo);
        }
      } catch (err) {
        setError(err.response?.data?.message || "No se pudo cargar el dashboard.");
      } finally {
        setLoading(false);
      }
    };

    const loadNotifications = async () => {
      try {
        const response = await api.get("/wallet/notifications");
        setNotifications(response.data);
        setUnreadCount(response.data.length);
      } catch (err) {
        console.error("Failed to load notifications", err);
      }
    };

    loadData();
    loadNotifications();
  }, [refreshUser]);

  useEffect(() => {
    if (user?.saldo != null) {
      setBalance(user.saldo);
    }
  }, [user?.saldo]);

  useEffect(() => {
    if (activeSection !== DASHBOARD_SECTIONS.SALDO) {
      return;
    }

    const loadTransactions = async () => {
      setTransactionsError("");
      setLoadingTransactions(true);
      try {
        const response = await api.get("/transactions/history", {
          params: { page: txPage, limit: 15, summary: "true" },
        });
        setTransactions(response.data.items || []);
        setTxPagination({
          total: response.data.total ?? 0,
          totalPages: response.data.totalPages ?? 1,
        });
        if (response.data.summary) {
          setTxSummary(response.data.summary);
        }
      } catch (err) {
        setTransactionsError(err.response?.data?.message || "No se pudo cargar el historial.");
      } finally {
        setLoadingTransactions(false);
      }
    };

    loadTransactions();
  }, [activeSection, txPage]);

  useEffect(() => {
    if (activeSection !== DASHBOARD_SECTIONS.GANANCIAS) return;

    const loadEarnings = async () => {
      setEarningsError("");
      setLoadingEarnings(true);
      try {
        const res = await api.get("/wallet/earnings");
        setEarnings(res.data.saldo_ganancias);
        setEarningsHistory(res.data.historial);
      } catch (err) {
        setEarningsError(err.response?.data?.message || "No se pudieron cargar las ganancias.");
      } finally {
        setLoadingEarnings(false);
      }
    };
    loadEarnings();
  }, [activeSection]);

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    setTransferState({ submitting: true, error: "", success: "" });
    try {
      const res = await api.post("/wallet/earnings/transfer", {
        identidad_destino: transferForm.identidad,
        monto: transferForm.monto
      });
      setTransferState({ submitting: false, error: "", success: res.data.message });
      setEarnings(res.data.saldo_ganancias_actual);
      setTransferForm({ identidad: "", monto: "" });
      await refreshUser();

      const histRes = await api.get("/wallet/earnings");
      setEarningsHistory(histRes.data.historial);
      
      setTimeout(() => {
        setShowTransferModal(false);
        setTransferState({ submitting: false, error: "", success: "" });
      }, 2000);
    } catch (err) {
      setTransferState({ 
        submitting: false, 
        error: err.response?.data?.message || "Error al trasladar ganancias", 
        success: "" 
      });
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const formatDateTime = (value) => {
    if (!value) return "Sin registros";
    return new Date(value).toLocaleString();
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    const name = profile?.nombre || user?.nombre || "";
    if (hour >= 4 && hour < 12) return `Buenos días ${name}`;
    if (hour >= 12 && hour < 18) return `Buenas tardes ${name}`;
    return `Buenas noches ${name}`;
  };

  const renderContent = () => {
    if (loading) {
      return <p>Cargando informacion...</p>;
    }

    if (error) {
      return <p className="error">{error}</p>;
    }

    if (activeSection === DASHBOARD_SECTIONS.SALDO) {
      const ingresos = txSummary.ingresos || 0;
      const egresos = txSummary.egresos || 0;
      const lastTxDate = txSummary.lastTxDate;

      const totalRendimiento = ingresos + egresos;
      let rendimientoPercentage = 50;
      if (totalRendimiento > 0) {
        rendimientoPercentage = (ingresos / totalRendimiento) * 100;
      }
      
      const strokeDasharray = 125.6;
      const strokeDashoffset = strokeDasharray - (strokeDasharray * rendimientoPercentage) / 100;

      const getTxIcon = (tipo) => {
        if (isTxOut(tipo)) {
          return <ArrowUpRight size={16} className="txIcon txIcon--out" />;
        }
        if (isTxIn(tipo)) {
          return <ArrowDownLeft size={16} className="txIcon txIcon--in" />;
        }
        return <Minus size={16} className="txIcon txIcon--neutral" />;
      };

      const getTxAmountClass = (tipo) => {
        if (isTxOut(tipo)) return "txAmount txAmount--out";
        if (isTxIn(tipo)) return "txAmount txAmount--in";
        return "txAmount";
      };

      return (
        <div className="saldoView">
          <div className="saldoTopRow">
            <div className="saldoCard">
              <div className="saldoCard__label">Saldo disponible</div>
              <div className="saldoCard__amount">${Number(balance ?? user?.saldo ?? 0).toFixed(2)}</div>
              {lastTxDate ? (
                <div className="saldoCard__lastTx">Ultimo mov: {formatDateTime(lastTxDate)}</div>
              ) : (
                <div className="saldoCard__lastTx">Sin movimientos registrados</div>
              )}
            </div>

            <div className="saldoStatsRow">
              {profile?.tipo_cuenta === "COMERCIANTE" && (
                <div className="saldoGaugeCard" style={{border: "1px solid rgba(52, 211, 153, 0.6)", background: "rgba(52, 211, 153, 0.1)"}}>
                  <div className="gaugeLabel">
                    <span style={{fontSize: "24px", color: "#059669"}}>${Number(profile.efectivo_caja || 0).toFixed(2)}</span>
                    <small>Efectivo en Caja</small>
                  </div>
                </div>
              )}
              <div className="saldoStatCard saldoStatCard--in">
                <div className="saldoStatCard__icon"><ArrowDownLeft size={20} /></div>
                <div>
                  <div className="saldoStatCard__label">Total ingresos</div>
                  <div className="saldoStatCard__value">${ingresos.toFixed(2)}</div>
                </div>
              </div>
              <div className="saldoStatCard saldoStatCard--out">
                <div className="saldoStatCard__icon"><ArrowUpRight size={20} /></div>
                <div>
                  <div className="saldoStatCard__label">Total egresos</div>
                  <div className="saldoStatCard__value">${egresos.toFixed(2)}</div>
                </div>
              </div>
              <div className="saldoGaugeCard">
                <svg viewBox="0 0 100 55" className="gaugeChart">
                  <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="12" strokeLinecap="round" />
                  <path
                    d="M 10 50 A 40 40 0 0 1 90 50"
                    fill="none"
                    stroke="url(#indigoGradient2)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    style={{ strokeDasharray, strokeDashoffset, transition: "stroke-dashoffset 1s ease-out" }}
                  />
                  <defs>
                    <linearGradient id="indigoGradient2" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="gaugeLabel">
                  <span>{Math.round(rendimientoPercentage)}%</span>
                  <small>Ingresos</small>
                </div>
              </div>
            </div>
          </div>

          <div className="txSection">
            <div className="txSection__header">
              <h2 className="txSection__title">Movimientos recientes</h2>
              {txPagination.total > 0 && (
                <span className="txSection__count">{txPagination.total} registros</span>
              )}
            </div>

            {loadingTransactions && (
              <div className="txLoading">
                <div className="txLoading__spinner" />
                <span>Cargando historial...</span>
              </div>
            )}
            {transactionsError && <p className="error">{transactionsError}</p>}

            {!loadingTransactions && !transactionsError && transactions.length === 0 && (
              <div className="txEmpty">
                <Minus size={40} opacity={0.3} />
                <p>No hay transacciones registradas.</p>
              </div>
            )}

            {!loadingTransactions && !transactionsError && transactions.length > 0 && (
              <div className="txTableWrapper">
                <table className="txTable">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Tipo</th>
                      <th>Descripcion</th>
                      <th>Canal</th>
                      <th>Referencia</th>
                      <th>Monto</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="txRow">
                        <td className="txId">{tx.id}</td>
                        <td>
                          <div className="txTypeCell">
                            {getTxIcon(tx.tipo)}
                            <span className="txTypeName">{tx.tipo}</span>
                          </div>
                        </td>
                        <td className="txDesc">{tx.descripcion || "-"}</td>
                        <td className="txCanal">{tx.canal || "-"}</td>
                        <td className="txRef">{tx.referencia || "-"}</td>
                        <td>
                          <span className={getTxAmountClass(tx.tipo)}>
                            {isTxOut(tx.tipo) ? "-" : "+"}
                            ${Number(tx.monto).toFixed(2)}
                          </span>
                        </td>
                        <td className="txDate">{new Date(tx.fecha).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loadingTransactions && !transactionsError && txPagination.totalPages > 1 && (
              <div className="paginationBar">
                <button
                  type="button"
                  className="paginationBtn"
                  disabled={txPage <= 1}
                  onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </button>
                <span className="paginationInfo">
                  Pagina {txPage} de {txPagination.totalPages}
                </span>
                <button
                  type="button"
                  className="paginationBtn"
                  disabled={txPage >= txPagination.totalPages}
                  onClick={() => setTxPage((p) => p + 1)}
                >
                  Siguiente
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (activeSection === DASHBOARD_SECTIONS.GANANCIAS) {
      return (
        <div className="saldoView">
          <h2>Margen de Ganancias</h2>
          
          <div className="saldoTopRow">
            <div className="saldoCard">
              <span className="saldoCard__label">Ganancias Acumuladas</span>
              <div className="saldoCard__amount">
                <span className="currency">$</span>
                {earnings !== null ? Number(earnings).toFixed(2) : "0.00"}
              </div>
            </div>

            <div className="saldoStatsRow">
              <button 
                className="saldoGaugeCard" 
                style={{ cursor: "pointer", border: "1px solid rgba(129, 140, 248, 0.6)", background: "rgba(129, 140, 248, 0.1)" }}
                onClick={() => setShowTransferModal(true)}
              >
                <div className="gaugeLabel">
                  <TrendingUp size={28} color="#4f46e5" style={{marginBottom: "8px"}} />
                  <span style={{fontSize: "16px"}}>Trasladar</span>
                  <small>A cuenta personal</small>
                </div>
              </button>
            </div>
          </div>

          <div className="txSection">
            <div className="txSection__header">
              <h3 className="txSection__title">Historial de Comisiones</h3>
              <span className="txSection__count">{earningsHistory.length} registros</span>
            </div>

            <div className="txTableWrapper">
              {loadingEarnings ? (
                <div className="txLoading">
                  <div className="txLoading__spinner"></div>
                  <span>Cargando historial de ganancias...</span>
                </div>
              ) : earningsError ? (
                <div className="txEmpty" style={{color: "#f87171"}}>{earningsError}</div>
              ) : earningsHistory.length === 0 ? (
                <div className="txEmpty">
                  <p>No tienes comisiones registradas aún.</p>
                </div>
              ) : (
                <table className="txTable">
                  <thead>
                    <tr>
                      <th>Ref / Fecha</th>
                      <th>Detalle</th>
                      <th>Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earningsHistory.map((tx) => (
                      <tr key={tx.id} className="txRow">
                        <td>
                          <div className="txId">#{tx.referencia}</div>
                          <div className="txDate">{formatDateTime(tx.fecha)}</div>
                        </td>
                        <td>
                          <div className="txTypeCell">
                            <div className="txIcon txIcon--in">
                              <ArrowDownLeft size={16} />
                            </div>
                            <div>
                              <div className="txTypeName">Ingreso Comisión</div>
                              <div className="txDesc" title={tx.descripcion}>{tx.descripcion}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="txAmount txAmount--in">+${Number(tx.monto).toFixed(2)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <AnimatedModal open={showTransferModal} onClose={() => setShowTransferModal(false)}>
            <div className="cashModal surface-enter">
                <header className="cashModal__header">
                  <h1>Trasladar Ganancias</h1>
                  <button className="cashModal__closeBtn" onClick={() => setShowTransferModal(false)}>✕</button>
                </header>
                <p className="cashModal__subtitle">Envía tus comisiones a tu cuenta de persona natural.</p>
                
                <form onSubmit={handleTransferSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: "500", color: "#3B3B3B" }}>
                    Identidad Cuenta Personal
                    <input 
                      type="text" 
                      value={transferForm.identidad}
                      onChange={e => setTransferForm({...transferForm, identidad: e.target.value})}
                      required
                      style={{ padding: "12px", borderRadius: "8px", border: "1px solid rgba(181, 181, 181, 0.4)", background: "rgba(255, 255, 255, 0.8)", fontSize: "15px" }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: "500", color: "#3B3B3B" }}>
                    Monto a Trasladar
                    <input 
                      type="number" 
                      min="1"
                      step="0.01"
                      value={transferForm.monto}
                      onChange={e => setTransferForm({...transferForm, monto: e.target.value})}
                      required
                      style={{ padding: "12px", borderRadius: "8px", border: "1px solid rgba(181, 181, 181, 0.4)", background: "rgba(255, 255, 255, 0.8)", fontSize: "15px" }}
                    />
                  </label>
                  
                  {transferState.error && <p style={{color: "#f87171", fontSize: "14px", margin: "0"}}>{transferState.error}</p>}
                  {transferState.success && <p style={{color: "#34d399", fontSize: "14px", margin: "0"}}>{transferState.success}</p>}
                  
                  <button 
                    type="submit" 
                    disabled={transferState.submitting}
                    style={{ marginTop: "8px", padding: "12px", borderRadius: "8px", background: "#4f46e5", color: "white", fontWeight: "600", border: "none", cursor: transferState.submitting ? "not-allowed" : "pointer" }}
                  >
                    {transferState.submitting ? "Procesando..." : "Trasladar Fondos"}
                  </button>
                </form>
            </div>
          </AnimatedModal>
        </div>
      );
    }

    // Build cards list
    const summaryCards = [];
    summaryCards.push(
      <button
        key="retiros"
        type="button"
        className="summaryCard"
        role="listitem"
        onClick={() => {
          if (user?.tipo_cuenta === "COMERCIANTE") {
            navigate("/cash-withdrawals/process");
          } else {
            setShowCashModal(true);
          }
        }}
      >
        <h3>Retiros en efectivo</h3>
        <p>Retira dinero en efectivo desde tu cuenta.</p>
      </button>
    );
    summaryCards.push(
      <button
        key="cargar"
        type="button"
        className="summaryCard"
        role="listitem"
        onClick={() => {
          if (user?.tipo_cuenta === "COMERCIANTE") {
            navigate("/load-wallet/merchant");
          } else {
            setShowLoadModal(true);
          }
        }}
      >
        <h3>{user?.tipo_cuenta === "COMERCIANTE" ? "Carga de billeteras" : "Cargar billetera"}</h3>
        <p>
          {user?.tipo_cuenta === "COMERCIANTE"
            ? "Registra depósitos en efectivo a clientes."
            : "Agrega fondos a tu billetera digital."}
        </p>
      </button>
    );
    summaryCards.push(
      <button key="nachopoints" type="button" className="summaryCard" role="listitem" onClick={() => setShowNachoModal(true)}>
        <h3>Nachopoints</h3>
        <p>Consulta y gestiona tus puntos.</p>
      </button>
    );
    if (user?.tipo_cuenta === "NATURAL") {
      summaryCards.push(
        <button key="ubicaciones" type="button" className="summaryCard" role="listitem" onClick={() => setShowLocationsModal(true)}>
          <h3>Ubicaciones</h3>
          <p>Encuentra comercios afiliados en el mapa.</p>
        </button>
      );
      summaryCards.push(
        <button key="favoritos" type="button" className="summaryCard" role="listitem" onClick={() => setShowFavoritesModal(true)}>
          <h3>Lista de favoritos</h3>
          <p>Transfiere rapido a tus contactos guardados.</p>
        </button>
      );
      summaryCards.push(
        <button key="actividad" type="button" className="summaryCard" role="listitem" onClick={() => setShowActivityModal(true)}>
          <h3>Historial de actividad</h3>
          <p>Revisa tu calendario de conexiones a la app.</p>
        </button>
      );
    } else {
      summaryCards.push(
        <button key="caja" type="button" className="summaryCard" role="listitem" onClick={() => navigate("/pos")}>
          <h3>Caja</h3>
          <p>Canjea cupones de tus clientes.</p>
        </button>
      );
    }

    // Persona natural → horizontal carousel; comerciante → grid
    if (user?.tipo_cuenta === "NATURAL") {
      const cardsPerPage = isMobile ? 1 : 2;
      const summaryPages = [];
      for (let i = 0; i < summaryCards.length; i += cardsPerPage) {
        summaryPages.push(summaryCards.slice(i, i + cardsPerPage));
      }

      return (
        <>
          <h2>Resumen</h2>
          <div className="summaryCarousel">
            <div className="summaryCarouselTrack" ref={carouselRef} onScroll={handleCarouselScroll} role="list">
              {summaryPages.map((pageCards, pageIdx) => (
                <div key={pageIdx} className="summaryCarouselPage" role="presentation">
                  {pageCards}
                </div>
              ))}
            </div>
            <div className="carouselNavRow">
              <button 
                type="button" 
                className="carouselNavBtn" 
                onClick={() => scrollCarousel(-1)} 
                disabled={activePageIdx === 0}
                aria-label="Anterior"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="carouselDots">
                {summaryPages.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`carouselDot ${activePageIdx === i ? 'carouselDot--active' : ''}`}
                    onClick={() => scrollToPage(i)}
                    aria-label={`Ir a página ${i + 1}`}
                  />
                ))}
              </div>
              <button 
                type="button" 
                className="carouselNavBtn" 
                onClick={() => scrollCarousel(1)} 
                disabled={activePageIdx === summaryPages.length - 1}
                aria-label="Siguiente"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        </>
      );
    }

    return (
      <>
        <h2>Resumen</h2>
        <div className="summaryGrid" role="list">
          {summaryCards}
        </div>
      </>
    );
  };

  return (
    <main className="dashboardPage">
      <section className="dashboardLayout">
        <aside className="dashboardSidebar">
          <div className="logoBlock">
            <Wallet size={36} color="currentColor" className="walletLogo" />
          </div>

          <nav className="dashboardNav slim">
            <button
              type="button"
              className={`navItem ${activeSection === DASHBOARD_SECTIONS.RESUMEN ? "activeNavItem" : ""}`}
              onClick={() => setActiveSection(DASHBOARD_SECTIONS.RESUMEN)}
            >
              <LayoutDashboard className="navIcon color-resumen" size={24} />
              <span className="navLabel">Resumen</span>
            </button>
            <button
              type="button"
              className={`navItem ${activeSection === DASHBOARD_SECTIONS.SALDO ? "activeNavItem" : ""}`}
              onClick={() => setActiveSection(DASHBOARD_SECTIONS.SALDO)}
            >
              <DollarSign className="navIcon color-saldo" size={24} />
              <span className="navLabel">Saldo</span>
            </button>
            
            {profile?.tipo_cuenta === "COMERCIANTE" && (
              <button
                type="button"
                className={`navItem ${activeSection === DASHBOARD_SECTIONS.GANANCIAS ? "activeNavItem" : ""}`}
                onClick={() => setActiveSection(DASHBOARD_SECTIONS.GANANCIAS)}
              >
                <TrendingUp className="navIcon color-ganancias" size={24} />
                <span className="navLabel">Ganancias</span>
              </button>
            )}

            <button
              type="button"
              className={`navItem ${showNotificationsModal ? "activeNavItem" : ""}`}
              onClick={async () => {
                setShowNotificationsModal(true);
                setUnreadCount(0);
                // Mark all current notifications as read on the server
                if (notifications.length > 0) {
                  try {
                    await api.post("/wallet/notifications/read", { ids: notifications.map(n => n.id) });
                  } catch (err) {
                    console.error("Failed to mark notifications as read", err);
                  }
                }
              }}
            >
              <div style={{position: 'relative'}}>
                <Bell className="navIcon color-bell" size={24} />
                {unreadCount > 0 && (
                  <span style={{
                    position: 'absolute', top: -4, right: -4, background: '#f87171', color: 'white', 
                    borderRadius: '50%', fontSize: '10px', width: '16px', height: '16px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold'
                  }}>
                    {unreadCount}
                  </span>
                )}
              </div>
              <span className="navLabel">Notificaciones</span>
            </button>

            <div className="navSpacer" />
            <button type="button" className="navItem" onClick={handleLogout}>
              <LogOut className="navIcon color-logout" size={24} />
              <span className="navLabel">Cerrar sesion</span>
            </button>
          </nav>
        </aside>

        <section className="dashboardContent">
          <header className="dashboardHeader">
            <div className="userInfo">
              <strong>{profile?.nombre || user?.nombre || "-"}</strong>
              <span className="userEmail">{profile?.email || user?.email || ""}</span>
            </div>
            <div className="headerRightSide" style={{ textAlign: "right" }}>
              <div style={{ fontSize: "16px", fontWeight: "600", color: "#3B3B3B", marginBottom: "4px" }}>
                {getGreeting()}
              </div>
              <div className="lastLogin">
                Ultimo inicio de sesion: {formatDateTime(profile?.last_login_at)}
              </div>
            </div>
          </header>
          {renderContent()}
        </section>
      </section>

      <AnimatedModal open={showCashModal} onClose={() => setShowCashModal(false)}>
        <CashWithdrawalOptions onClose={() => setShowCashModal(false)} />
      </AnimatedModal>
      <AnimatedModal open={showLoadModal} onClose={() => setShowLoadModal(false)}>
        <LoadWalletOptions onClose={() => setShowLoadModal(false)} />
      </AnimatedModal>
      <AnimatedModal open={showNachoModal} onClose={() => setShowNachoModal(false)}>
        <div className="cashModal surface-enter">
          <header className="cashModal__header">
            <h1>Nachopoints</h1>
            <button type="button" className="cashModal__closeBtn" onClick={() => setShowNachoModal(false)} aria-label="Cerrar">
              ✕
            </button>
          </header>
          <p className="cashModal__subtitle">Tus puntos acumulados se mostraran aqui pronto.</p>
        </div>
      </AnimatedModal>

      <AnimatedModal open={showLocationsModal} onClose={() => setShowLocationsModal(false)}>
        <LocationsMap onClose={() => setShowLocationsModal(false)} />
      </AnimatedModal>

      <AnimatedModal open={showFavoritesModal} onClose={() => setShowFavoritesModal(false)}>
        <FavoritesList onClose={() => setShowFavoritesModal(false)} />
      </AnimatedModal>

      <AnimatedModal open={showActivityModal} onClose={() => setShowActivityModal(false)}>
        <ActivityCalendar onClose={() => setShowActivityModal(false)} />
      </AnimatedModal>

      <AnimatedModal open={showNotificationsModal} onClose={() => setShowNotificationsModal(false)}>
        <div className="cashModal surface-enter" style={{ maxWidth: "400px" }}>
          <header className="cashModal__header">
            <h1>Notificaciones</h1>
            <button type="button" className="cashModal__closeBtn" onClick={() => setShowNotificationsModal(false)}>✕</button>
          </header>
          <div style={{ marginTop: "20px", maxHeight: "300px", overflowY: "auto" }}>
            {notifications.length === 0 ? (
              <p className="hint">No tienes notificaciones recientes.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} style={{ padding: "12px 0", borderBottom: "1px solid rgba(181, 181, 181, 0.2)", color: "#3B3B3B" }}>
                  <strong style={{ display: "block", fontSize: "15px", color: "#3B3B3B" }}>
                    {n.tipo === "retiro_giro_postal" ? "Giro postal recibido" : "Transferencia recibida"}
                  </strong>
                  <span style={{ fontSize: "14px", color: "#5D6570" }}>
                    Has recibido ${Number(n.monto).toFixed(2)} de {n.emisor_nombre || "un usuario"}.
                  </span>
                  <small style={{ display: "block", color: "#5D6570", marginTop: "4px", fontSize: "12px" }}>
                    {new Date(n.fecha).toLocaleString()}
                  </small>
                </div>
              ))
            )}
          </div>
        </div>
      </AnimatedModal>
    </main>
  );
}

export default Dashboard;
