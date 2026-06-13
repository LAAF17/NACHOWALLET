import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login.jsx";
import RegisterType from "./pages/RegisterType.jsx";
import Register from "./pages/Register.jsx";
import CreatePassword from "./pages/CreatePassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Transactions from "./pages/Transactions.jsx";
import AgentWithdrawalForm from "./pages/AgentWithdrawalForm.jsx";
import AtmWithdrawalForm from "./pages/AtmWithdrawalForm.jsx";
import PostalWithdrawalForm from "./pages/PostalWithdrawalForm.jsx";
import ThirdPartyTransferForm from "./pages/ThirdPartyTransferForm.jsx";
import PointPaymentForm from "./pages/PointPaymentForm.jsx";
import LocationsMap from "./pages/LocationsMap.jsx";
import FavoritesList from "./pages/FavoritesList.jsx";
import ProcessWithdrawalForm from "./pages/ProcessWithdrawalForm.jsx";
import PosTerminalForm from "./pages/PosTerminalForm.jsx";
import LoadWalletMerchantForm from "./pages/LoadWalletMerchantForm.jsx";
import PrivateRoute from "./components/PrivateRoute.jsx";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register-type" element={<RegisterType />} />
      <Route path="/register" element={<Register />} />
      <Route path="/create-password" element={<CreatePassword />} />
      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <Dashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/transactions"
        element={
          <PrivateRoute>
            <Transactions />
          </PrivateRoute>
        }
      />
      <Route
        path="/cash-withdrawals/agent"
        element={
          <PrivateRoute>
            <AgentWithdrawalForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/cash-withdrawals/atm"
        element={
          <PrivateRoute>
            <AtmWithdrawalForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/cash-withdrawals/postal"
        element={
          <PrivateRoute>
            <PostalWithdrawalForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/cash-withdrawals/process"
        element={
          <PrivateRoute>
            <ProcessWithdrawalForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/pos"
        element={
          <PrivateRoute>
            <PosTerminalForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/load-wallet/third-party"
        element={
          <PrivateRoute>
            <ThirdPartyTransferForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/load-wallet/point-payment"
        element={
          <PrivateRoute>
            <PointPaymentForm />
          </PrivateRoute>
        }
      />
      <Route
        path="/load-wallet/merchant"
        element={
          <PrivateRoute>
            <LoadWalletMerchantForm />
          </PrivateRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
