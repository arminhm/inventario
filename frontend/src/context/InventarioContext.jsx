import { createContext, useContext, useState } from "react";
import { api } from "../services/api";

const InventarioContext = createContext();

export function InventarioProvider({ children }) {
  const [productos, setProductos] = useState([]);

  // Función global para refrescar el inventario completo
  const refrescarInventario = async () => {
    try {
      const res = await api.get("/productos");
      setProductos(res.data);
    } catch (err) {
      console.error("Error al cargar inventario global", err);
    }
  };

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