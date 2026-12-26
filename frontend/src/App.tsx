import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NegocioProvider } from "./context/NegocioContext";
import { AvisoServidorIniciando } from "./components/AvisoServidorIniciando";
import { Navbar } from "./components/Navbar";
import { RaizDelSitio } from "./components/RaizDelSitio";
import { LoginPage } from "./pages/LoginPage";
import { RegistroPage } from "./pages/RegistroPage";
import { BookingsPage } from "./pages/BookingsPage";
import { ReservaInvitadoPage } from "./pages/ReservaInvitadoPage";
import { MyBookingsPage } from "./pages/MyBookingsPage";
import { AdminDashboard } from "./pages/AdminDashboard";
import { PerfilPage } from "./pages/PerfilPage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ROLES_CON_RESERVAS, ROLES_DEL_PERSONAL } from "./utils/rol";

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <NegocioProvider>
          <div className="min-h-screen bg-fondo text-texto flex flex-col">
            <Navbar />
            <AvisoServidorIniciando />
            <main className="flex-1">
              {/* Las rutas fijas se replican en `pantallaDeRuta` (utils/negocioActual.ts). */}
              <Routes>
                <Route path="/" element={<RaizDelSitio />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/registro" element={<RegistroPage />} />
                <Route
                  path="/reserva/:codigo"
                  element={<ReservaInvitadoPage />}
                />
                <Route
                  path="/mis-reservas"
                  element={
                    <ProtectedRoute roles={ROLES_CON_RESERVAS}>
                      <MyBookingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/perfil"
                  element={
                    <ProtectedRoute>
                      <PerfilPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute roles={ROLES_DEL_PERSONAL}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                {/* Las rutas fijas tienen prioridad sobre el slug del negocio. */}
                <Route path="/:slug" element={<BookingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </NegocioProvider>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
