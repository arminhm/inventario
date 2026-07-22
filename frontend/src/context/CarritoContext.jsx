import { createContext, useContext, useState } from "react";

const CarritoContext = createContext();

export const useCarrito = () => useContext(CarritoContext);

export const CarritoProvider = ({ children }) => {
  const [carrito, setCarrito] = useState([]);

  const agregarAlCarrito = (producto, cantidad) => {
    const productKey = `${producto.id}-${producto.precio ?? 0}-${producto.modo_venta || ""}`;
    const existe = carrito.find((p) => p.productKey === productKey);

    if (existe) {
      setCarrito(
        carrito.map((p) =>
          p.productKey === productKey
            ? { ...p, cantidad: p.cantidad + cantidad }
            : p
        )
      );
    } else {
      const lineId = `${producto.id}-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
      setCarrito([...carrito, { ...producto, cantidad, lineId, productKey }]);
    }
  };

  const eliminarDelCarrito = (lineId) => {
    setCarrito(carrito.filter((p) => p.lineId !== lineId));
  };

  const decrementarCantidad = (lineId) => {
    const item = carrito.find((p) => p.lineId === lineId);
    if (item && item.cantidad > 1) {
      setCarrito(carrito.map((p) => p.lineId === lineId ? { ...p, cantidad: p.cantidad - 1 } : p));
    } else {
      eliminarDelCarrito(lineId);
    }
  };

  const ajustarCantidad = (lineId, delta) => {
    const item = carrito.find((p) => p.lineId === lineId);
    if (!item) return;
    const nuevo = item.cantidad + delta;
    if (nuevo > 0) {
      setCarrito(carrito.map((p) => p.lineId === lineId ? { ...p, cantidad: nuevo } : p));
    } else {
      eliminarDelCarrito(lineId);
    }
  };

  const actualizarLineaCarrito = (lineId, cambios) => {
    setCarrito(
      carrito.map((p) =>
        p.lineId === lineId ? { ...p, ...cambios } : p
      )
    );
  };

  const vaciarCarrito = () => {
    setCarrito([]);
  };

  return (
    <CarritoContext.Provider
      value={{ carrito, setCarrito, agregarAlCarrito, eliminarDelCarrito, vaciarCarrito, decrementarCantidad, ajustarCantidad, actualizarLineaCarrito }}
    >
      {children}
    </CarritoContext.Provider>
  );
};