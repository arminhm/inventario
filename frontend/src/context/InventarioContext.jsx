import { createContext, useContext, useState, useEffect } from "react";
import { api } from "../services/api";

const InventarioContext = createContext();

export function InventarioProvider({ children }) {
  const [productos, setProductos] = useState([]);

  // Cargar cache desde localStorage al iniciar para evitar pérdida al F5
  useEffect(() => {
    try {
      const raw = localStorage.getItem("productos");
      if (raw) setProductos(JSON.parse(raw));
    } catch (err) {
      console.warn("No se pudo leer cache de productos", err);
    }

    // Siempre intentamos refrescar en segundo plano para tener datos actualizados
    refrescarInventario();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Función global para refrescar el inventario completo
  const refrescarInventario = async () => {
    try {
      const res = await api.get("/productos");
      setProductos(res.data);
      try {
        localStorage.setItem("productos", JSON.stringify(res.data));
      } catch (err) {
        console.warn("No se pudo cachear productos en localStorage", err);
      }
    } catch (err) {
      console.error("Error al cargar inventario global", err);
    }
  };

  // Mantener cache actualizada cuando `productos` cambie también (por si se usan setProductos directamente)
  useEffect(() => {
    try {
      localStorage.setItem("productos", JSON.stringify(productos));
    } catch (err) {
      // ignore
    }
  }, [productos]);

  return (
    <InventarioContext.Provider value={{ productos, setProductos, refrescarInventario }}>
      {children}
    </InventarioContext.Provider>
  );
}

export const useInventario = () => {
  const context = useContext(InventarioContext);
  if (!context) throw new Error("useInventario debe usarse dentro de InventarioProvider");
  return context;
};