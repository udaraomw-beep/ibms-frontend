import { Routes, Route, Navigate } from "react-router-dom";

// Main application layout
import MainLayout from "./layouts/MainLayout.jsx";

// Existing pages
import Dashboard from "./pages/Dashboard.jsx";
import DataUpdate from "./pages/DataUpdate.jsx";
import HUIn from "./pages/HUIn.jsx";

// New HU-Mixing page
import HUMixing from "./pages/HUMixing.jsx";

import Mergeable from "./pages/Mergeable.jsx";

import HUOut from "./pages/HUOut.jsx";

import StockSentHistory from "./pages/StockSentHistory.jsx";

import Reports from "./pages/Reports.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        {/* Dashboard */}
        <Route index element={<Dashboard />} />

        {/* Excel data synchronization */}
        <Route path="data-update" element={<DataUpdate />} />

        {/* Bulk HU-In registration */}
        <Route path="hu-in" element={<HUIn />} />

        {/* Active Stock and HU-Mixing */}
        <Route path="hu-mixing" element={<HUMixing />} />

        <Route path="mergeable" element={<Mergeable />} />

        <Route path="hu-out" element={<HUOut />} />

        <Route path="stock-history" element={<StockSentHistory />} />

        <Route path="reports" element={<Reports />} />
      </Route>

      {/* Unknown routes */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
