import { useEffect, useState } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import Login from "./componentes/Login";
import Inventario from "./pages/Inventario";
import Ventas from "./pages/Ventas";
import Buscar from "./pages/Buscar";
import HistorialVentas from "./pages/HistorialVentas";
import ReporteBI from "./pages/ReporteBI"; 
import Dashboard from "./pages/Dashboard";
import { useCarrito } from "./context/CarritoContext";

function AppContent() {
  const normalizarNombre = (nombre) => {
    if (!nombre) return "";
    return nombre.charAt(0).toUpperCase() + nombre.slice(1).toLowerCase();
  };

  const rawRol = localStorage.getItem("rol");
  const savedRol = (rawRol && rawRol !== "undefined") ? parseInt(rawRol, 10) : 0;

  const [logged, setLogged] = useState(!!localStorage.getItem("token"));
  const [usuarioNombre, setUsuarioNombre] = useState(normalizarNombre(localStorage.getItem("usuario")));
  const [userRol, setUserRol] = useState(isNaN(savedRol) ? 0 : savedRol);
  const { carrito } = useCarrito();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const totalVenta = carrito.reduce((acc, p) => acc + p.precio * p.cantidad, 0);
  const totalCantidad = carrito.reduce((acc, p) => acc + Number(p.cantidad || 0), 0);
  const totalVentaFormateado = totalVenta.toLocaleString("es-CL", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const pageTitle = {
    "/dashboard": "Gráficas",
    "/": "Buscar",
    "/inventario": "Inventario",
    "/ventas": "",
    "/reporte-bi": "Reporte BI", 
    "/historial": "Historial de Ventas",
  }[location.pathname] || "App";

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) setLogged(true);
  }, []);

  const handleLogin = (userData) => {
    setLogged(true);
    setUsuarioNombre(normalizarNombre(userData.usuario));
    
    const incomingRol = userData.rol !== undefined ? parseInt(userData.rol, 10) : 1;
    setUserRol(isNaN(incomingRol) ? 0 : incomingRol);
    navigate("/");
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    localStorage.removeItem("rol");
    setLogged(false);
    setUsuarioNombre("");
    setUserRol(0);
    navigate("/login");
  };

  const requestLogout = () => {
    setShowLogoutConfirm(true);
  };

  return (
    <Routes>
      <Route 
        path="/login" 
        element={logged ? <Navigate to="/" replace /> : <Login onLogin={handleLogin} />} 
      />

      <Route 
        path="/*" 
        element={
          !logged ? (
            <Navigate to="/login" replace />
          ) : (
            <>
              <header className="bg-brand-navbar border-b border-teal-200 p-4 sticky top-0 z-50 shadow-soft h-[73px]">
                <div className="max-w-7xl mx-auto flex justify-between items-center h-full">
                  <div className="flex items-center gap-10">
                    <div className="flex flex-col">
                      {location.pathname === "/ventas" ? (
                        <div className="text-4xl font-black text-teal-900 mt-1">${totalVentaFormateado}</div>
                      ) : (
                        <div className="text-2xl font-black text-teal-900">{pageTitle}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button onClick={() => navigate("/")} className={`font-bold px-5 py-2 rounded-xl transition-all active:scale-95 text-sm ${location.pathname === '/' ? 'bg-teal-600 text-white shadow-md' : 'text-teal-700 hover:bg-teal-100'}`}>
                      Buscar
                    </button>
                    <button onClick={() => navigate("/ventas")} className={`font-bold px-5 py-2 rounded-xl transition-all active:scale-95 text-sm ${location.pathname === '/ventas' ? 'bg-teal-600 text-white shadow-md' : 'text-teal-700 hover:bg-teal-100'}`}>
                      Carro (<span className="text-red-500 text-xl font-black drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]">{totalCantidad}</span>)
                    </button>
                    {Number(userRol) === 2 && (
                      <button onClick={() => navigate("/inventario")} className={`font-bold px-5 py-2 rounded-xl transition-all active:scale-95 text-sm ${location.pathname === '/inventario' ? 'bg-teal-600 text-white shadow-md' : 'text-teal-700 hover:bg-teal-100'}`}>
                        Inventario
                      </button>
                    )}
                    <button onClick={() => navigate("/historial")} className={`font-bold px-5 py-2 rounded-xl transition-all active:scale-95 text-sm ${location.pathname === '/historial' ? 'bg-teal-600 text-white shadow-md' : 'text-teal-700 hover:bg-teal-100'}`}>
                      Historial
                    </button>
                    
                    <span className="ml-4 text-teal-700 font-bold text-sm hidden sm:inline-block">
                      👤 {usuarioNombre}
                    </span>

                    <button onClick={requestLogout} className="ml-4 bg-red-50 text-red-600 hover:bg-red-500 hover:text-white border border-red-100 font-bold px-4 py-2 rounded-xl transition-all active:scale-95 text-sm flex items-center gap-2">
                      <span>Salir</span>
                    </button>
                  </div>
                </div>
              </header>

              <Routes>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/" element={<Buscar onGoVentas={() => navigate("/ventas")} userRol={userRol} />} />
                <Route 
                  path="/inventario" 
                  element={Number(userRol) === 2 ? <Inventario /> : <Navigate to="/" replace />} 
                />
                <Route path="/ventas" element={<Ventas userRol={userRol} />} />
                <Route path="/historial" element={<HistorialVentas />} />
                <Route path="/reporte-bi" element={<ReporteBI />} /> {/* Nueva ruta para el Reporte BI */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>

              {showLogoutConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                  <div className="w-full max-w-sm rounded-3xl bg-white border border-teal-200 p-8 shadow-2xl text-center">
                    <h3 className="text-2xl font-black text-slate-900 mb-4">¿Cerrar Sesión?</h3>
                    <p className="text-brand-secondary mb-6">
                      Se borrarán tus datos de sesión y deberás volver a iniciar.
                    </p>
                    <div className="flex gap-3 justify-center">
                      <button
                        onClick={() => setShowLogoutConfirm(false)}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 px-6 rounded-2xl transition-all active:scale-95 shadow-sm"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={handleLogout}
                        className="bg-red-500 hover:bg-red-600 text-white font-black py-3 px-6 rounded-2xl transition-all active:scale-95 shadow-md"
                      >
                        Sí, Salir 🚪
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )
        } 
      />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
