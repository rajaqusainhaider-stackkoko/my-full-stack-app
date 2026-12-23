import { Routes, Route, Navigate } from "react-router-dom";
import AppNavbar from "./components/AppNavbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import AddMonitor from "./pages/AddMonitor";
import MonitorDetails from "./pages/MonitorDetails";
import OSLab from "./pages/OSLab";

function App() {
  return (
    <>
      <AppNavbar />
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/add-monitor" element={<ProtectedRoute><AddMonitor /></ProtectedRoute>} />
        <Route path="/edit-monitor/:id" element={<ProtectedRoute><AddMonitor /></ProtectedRoute>} />
        <Route path="/monitor/:id" element={<ProtectedRoute><MonitorDetails /></ProtectedRoute>} />
        <Route path="/os-lab" element={<ProtectedRoute><OSLab /></ProtectedRoute>} />
      </Routes>
    </>
  );
}

export default App;