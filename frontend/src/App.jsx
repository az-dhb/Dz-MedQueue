import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AuthProvider from "./context/AuthProvider";
import { useAuth } from "./context/authContext";
import { Loading } from "./components/ui";
import Auth from "./pages/Auth";
import Patient from "./pages/Patient";
import DoctorDashboard from "./pages/DoctorDashboard";

const HOME = { PATIENT: "/patient", SECRETAIRE: "/secretary", MEDECIN: "/doctor" };

function AppRoutes() {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <main>
        <Loading label="Restoring your session" />
      </main>
    );
  if (!user)
    return (
      <Routes>
        <Route path="/login" element={<Auth key="login" mode="login" />} />
        <Route path="/register" element={<Auth key="register" mode="register" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  return (
    <Routes>
      <Route
        path={`${HOME[user.role]}/:page?`}
        element={user.role === "PATIENT" ? <Patient /> : <DoctorDashboard />}
      />
      <Route path="*" element={<Navigate to={HOME[user.role]} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
