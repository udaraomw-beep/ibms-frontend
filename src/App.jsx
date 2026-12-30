import { Navigate, Route, Routes, useOutletContext } from "react-router-dom";

import MainLayout from "./layouts/MainLayout.jsx";

import Dashboard from "./pages/Dashboard.jsx";
import DataUpdate from "./pages/DataUpdate.jsx";
import HUIn from "./pages/HUIn.jsx";
import HUMixing from "./pages/HUMixing.jsx";
import Mergeable from "./pages/Mergeable.jsx";
import HUOut from "./pages/HUOut.jsx";
import StockSentHistory from "./pages/StockSentHistory.jsx";
import Reports from "./pages/Reports.jsx";
import Settings from "./pages/Settings.jsx";
import Login from "./pages/Login.jsx";
import UserManagementPage from "./pages/UserManagementPage.jsx";

function AdminUserManagement() {
  const { currentUser } = useOutletContext();

  if (currentUser.role !== "ADMIN") {
    return <Navigate to="/" replace />;
  }

  return <UserManagementPage />;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Login>
            {({ currentUser, onLogout }) => (
              <MainLayout currentUser={currentUser} onLogout={onLogout} />
            )}
          </Login>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="data-update" element={<DataUpdate />} />
        <Route path="hu-in" element={<HUIn />} />
        <Route path="hu-mixing" element={<HUMixing />} />
        <Route path="mergeable" element={<Mergeable />} />
        <Route path="hu-out" element={<HUOut />} />
        <Route path="stock-history" element={<StockSentHistory />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="user-management" element={<AdminUserManagement />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
