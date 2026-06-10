import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useCarrito } from "../context/CarritoContext";
import { useInventario } from "../context/InventarioContext";
import { api } from "../services/api";
import BuscadorProducto from "../componentes/BuscadorProducto";

// 🇨🇱 Formato de pesos chilenos (sin decimales, separador de miles)
const formateoPesos = (valor) => {
  if (!valor && valor !== 0) return "$0";
  const numero = parseFloat(valor);
  return "$" + numero.toLocaleString("es-CL", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

// 🇨🇱 Formatear entrada numérica con puntos de miles
const formatearEntradaPesos = (valor) => {
  const limpios = valor.replace(/\./g, "");
  if (/^\d*$/.test(limpios)) {
    const numero = parseInt(limpios) || "";
    if (numero === "") return "";
    return numero.toLocaleString("es-CL");
  }
  return valor;
};

export default function Ventas({ userRol }) {
  const navigate = useNavigate();
  const { carrito, vaciarCarrito, agregarAlCarrito, decrementarCantidad, eliminarDelCarrito, actualizarLineaCarrito } = useCarrito();
  const { refrescarInventario } = useInventario();
  const [procesando, setProcesando] = useState(false);
  const [animacionEstado, setAnimacionEstado] = useState(null); // null | 'cargando' | 'listo'
  const [modalEditarLinea, setModalEditarLinea] = useState(null);
  const [modalEditarValor, setModalEditarValor] = useState("");
  const [modalEditarError, setModalEditarError] = useState("");
  
  // 💳 Estados para el flujo de pago
  const [modalPago, setModalPago] = useState(false);
  const [metodoPago, setMetodoPago] = useState(null); // "debito" | "efectivo"
  const [montoIngresado, setMontoIngresado] = useState("");
  const [errorPago, setErrorPago] = useState("");
  const [vuelto, setVuelto] = useState(null);
  const [lastAddedProductId, setLastAddedProductId] = useState(null); // Nuevo estado para el brillo

  // 🎹 Atajo de teclado para cerrar el modal de pago con la tecla Escape
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape" && modalPago) {
        setModalPago(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    // 🧹 Limpiamos el evento al desmontar el componente o cambiar el estado del modal
    return () => window.removeEventListener("keydown", handleEsc);
  }, [modalPago]);

  // 🧹 Efecto para limpiar el brillo después de la animación
  // Debe estar aquí, al nivel superior del componente.
  useEffect(() => {
    if (lastAddedProductId) {
      const timer = setTimeout(() => {
        setLastAddedProductId(null);
      }, 800); // Coincide con la duración de la animación en tailwind.config.js (0.8s)
      return () => clearTimeout(timer);
    }
  }, [lastAddedProductId]);

  const totalVenta = carrito.reduce((acc, p) => acc + p.precio * p.cantidad, 0);
  const totalCantidad = carrito.reduce((acc, p) => acc + Number(p.cantidad || 0), 0);

  const terminarVenta = () => {
    if (carrito.length === 0) return;
    setModalPago(true);
    setMetodoPago(null);
    setMontoIngresado("");
    setErrorPago("");
    setVuelto(null);
  };

  // 🚀 Función unificada para registrar la venta en DB con el método elegido
  const ejecutarRegistroVenta = async (metodo) => {
    setProcesando(true);
    try {
      // Aseguramos que los datos del carrito tengan el formato numérico correcto antes de enviar
      await api.post("/finalizar-venta", {
        carrito: carrito.map(p => ({ ...p, cantidad: Number(p.cantidad), precio: Number(p.precio) })),
        total: Number(totalVenta),
        metodo_pago: metodo || 'efectivo'
      });
      return true;
    } catch (err) {
      alert("Error al registrar la venta en el servidor.");
      return false;
    } finally {
      setProcesando(false);
    }
  };

  // 💳 Manejar Débito
  const manejarDebito = async () => {
    const ok = await ejecutarRegistroVenta("debito");
    if (!ok) return;

    setAnimacionEstado('cargando');
    setTimeout(() => {
      setAnimacionEstado('listo');
      setTimeout(() => {
        vaciarCarrito();
        refrescarInventario();
        setModalPago(false);
        setAnimacionEstado(null);
        navigate("/");
      }, 1200); // Tiempo para apreciar el check
    }, 1000); // Tiempo simulado de procesamiento
  };

  // 💵 Validar y calcular vuelto para Efectivo
  const manejarEfectivo = () => {
    // Eliminamos los puntos de miles antes de parsear para evitar que 1.000 se lea como 1
    const monto = parseFloat(montoIngresado?.replace(/\./g, "").replace(",", "."));
    if (!monto || monto < totalVenta) {
      setErrorPago(`Ingresa un monto mayor o igual a ${formateoPesos(totalVenta)}`);
      return;
    }
    const calculoVuelto = monto - totalVenta;
    setVuelto(calculoVuelto);
  };

  // ✅ Confirmar vuelto y cerrar
  const confirmarVuelto = async () => {
    const ok = await ejecutarRegistroVenta("efectivo");
    if (!ok) return;

    setAnimacionEstado('cargando');
    setTimeout(() => {
      setAnimacionEstado('listo');
      setTimeout(() => {
        vaciarCarrito();
        refrescarInventario();
        setModalPago(false);
        setVuelto(null);
        setAnimacionEstado(null);
        navigate("/");
      }, 1200); // Tiempo para apreciar el check
    }, 1000); // Tiempo simulado de procesamiento
  };

  return (
    <div className="flex h-[calc(100vh-73px)] bg-brand-light dark:bg-slate-950 text-slate-900 dark:text-white overflow-hidden relative transition-colors duration-300">
      
      {/* 🌀 PANTALLA DE CARGA Y ÉXITO */}
      {animacionEstado && (
        <div className="fixed inset-0 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md z-[100] flex flex-col items-center justify-center animate-in fade-in duration-300">
          <div className="flex flex-col items-center">
            {animacionEstado === 'cargando' ? (
              <>
                <div className="w-16 h-16 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-brand-primary font-black tracking-widest uppercase text-sm">Procesando Venta...</p>
              </>
            ) : (
              <div className="flex flex-col items-center animate-in zoom-in duration-300">
                <div className="w-24 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center text-5xl shadow-soft border-2 border-emerald-100">
                  ✅
                </div>
                <p className="mt-6 text-emerald-600 font-black tracking-[0.2em] uppercase text-sm">¡Venta Completada!</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 🧾 IZQUIERDA - CARRITO */}
      <div className="w-[70%] p-6 overflow-y-auto border-r border-slate-200 dark:border-slate-800">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between mb-8">
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
              <span className="bg-brand-primary/10 p-2 rounded-xl text-brand-primary">🛒</span>
              Detalles
            </h2>
            <span className="text-brand-secondary font-bold bg-white dark:bg-slate-900 px-4 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 text-xs uppercase tracking-widest shadow-sm">
              {totalCantidad} Items
            </span>
            {totalCantidad > 0 && (
              <button
                onClick={vaciarCarrito}
                className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-100 font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 shadow-sm flex items-center gap-1"
                title="Vaciar todo el carrito"
              >
                🗑️ Vaciar
              </button>
            )}
          </div>
        </div>

        {carrito.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 text-brand-secondary border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-[2rem]">
            <p className="text-xl font-bold">⚙️Carro vacio.</p>
          
          </div>
        )}

        <div className="flex flex-col gap-2 relative">
          {carrito.map((p, index) => (
            <div key={p.lineId}>
              <div
                className={`bg-white dark:bg-slate-900 hover:bg-teal-50/30 p-4 rounded-2xl border border-teal-100/50 transition-all shadow-sm ${p.id === lastAddedProductId ? 'animate-subtle-glow' : ''}`}
              >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-lg text-slate-900 dark:text-white mb-1 uppercase tracking-tight break-words leading-snug">{p.nombre_producto}</p>
                    <div className="flex flex-wrap gap-3 items-center text-brand-secondary text-xs uppercase tracking-wider font-bold">
                      <span>{p.modo_venta === "monto" ? "Por monto" : "Por unidad"}</span>
                      <span>{p.codigo ? `Código ${p.codigo}` : "Sin código"}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => eliminarDelCarrito(p.lineId)}
                    className="text-slate-300 hover:text-red-500 text-xl font-bold transition p-1"
                    type="button"
                  >
                    ×
                  </button>
                </div>
                <div className="grid lg:grid-cols-[1.2fr_1.2fr_1fr] gap-4 items-end">
                  <div className="block">
                    <span className="text-teal-700 text-[9px] uppercase tracking-[0.2em] font-black">Cantidad</span>
                    {p.modo_venta === "monto" ? (
                      <div className="mt-1 rounded-xl bg-teal-50/50 border border-teal-100 p-2.5 text-teal-900 w-full text-center font-black">
                        1
                      </div>
                    ) : (
                      <div className="mt-1 flex items-center rounded-xl bg-teal-50/50 border border-teal-100 overflow-hidden shadow-sm">
                        <button
                          onClick={() => decrementarCantidad(p.lineId)}
                          className="w-10 h-10 bg-white/50 hover:bg-white text-teal-700 font-bold transition border-r border-teal-100"
                          type="button"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={p.cantidad}
                          onChange={(e) => {
                            const valor = parseInt(e.target.value, 10);
                            if (valor >= 1) {
                              actualizarLineaCarrito(p.lineId, { cantidad: valor });
                              setLastAddedProductId(p.id); // Brillar al cambiar cantidad
                            }
                          }}
                          className="flex-1 bg-transparent border-none text-center text-teal-900 font-black outline-none w-10"
                        />
                        <button
                          onClick={() => agregarAlCarrito(p, 1)}
                          className="w-10 h-10 bg-white/50 hover:bg-white text-teal-700 font-bold transition border-l border-teal-100"
                          type="button"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="block">
                    <span className="text-teal-700 text-[9px] uppercase tracking-[0.2em] font-black">{p.modo_venta === "monto" ? "Monto" : "Unitario"}</span>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1 rounded-xl bg-teal-50/30 border border-teal-100 p-2.5 text-teal-900 font-bold text-sm shadow-sm">
                        {formateoPesos(p.precio)}
                      </div>
                      {p.modo_venta === "monto" && (
                        <button
                          onClick={() => {
                            setModalEditarLinea(p);
                            setModalEditarValor(String(p.precio));
                            setModalEditarError("");
                          }}
                          type="button"
                          className="rounded-xl bg-brand-primary hover:bg-blue-600 px-3 py-2.5 text-xs font-bold text-white transition shadow-sm"
                        >
                          ✏️
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-teal-700 text-[9px] uppercase tracking-[0.2em] font-black">Subtotal</span>
                    <span className="text-2xl font-black text-emerald-400">{formateoPesos(p.precio * p.cantidad)}</span>
                  </div>
                </div>
              </div>
              </div>
              {/* 📏 SEPARADOR VISUAL ENTRE PRODUCTOS */}
              {index < carrito.length - 1 && (
                <div className="flex justify-center my-1">
                  <div className="w-[95%] h-px bg-gradient-to-r from-transparent via-teal-200/40 to-transparent" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 🏁 ACCIÓN FINAL */}
        {carrito.length > 0 && (
          <div className="mt-6 p-5 bg-white border border-teal-200 rounded-[2rem] flex justify-between items-center shadow-lg">
            <p className="text-brand-secondary text-xs font-bold uppercase tracking-tight">Listo para cobrar e ingresar al historial</p>
            <button
              onClick={terminarVenta}
              disabled={procesando}
              className="bg-brand-navbar hover:bg-teal-100 disabled:opacity-50 text-teal-900 border border-teal-200 font-black px-10 py-4 rounded-2xl shadow-lg transition-all active:scale-95 text-base"
            >
              {procesando ? "Registrando..." : "✨ Terminar y Cobrar"}
            </button>
          </div>
        )}
      </div>

      {/* 🔎 DERECHA - BUSCADOR */}
      <div className="w-[30%] bg-teal-100/30 p-6 flex flex-col border-l border-teal-200 backdrop-blur-sm">
        <h2 className="mb-6 text-[10px] font-black uppercase tracking-[0.2em] text-teal-800">
          Explorador de Inventario
        </h2>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <BuscadorProducto permitirCrear={true} modalAbierto={Boolean(modalEditarLinea)} onProductAdded={setLastAddedProductId} userRol={userRol} />
        </div>
      </div>

      {modalEditarLinea && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-teal-200 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-2xl font-black text-slate-900">Editar monto</h2>
                <p className="text-brand-secondary text-sm">Actualiza el valor de este producto.</p>
              </div>
              <button
                onClick={() => setModalEditarLinea(null)}
                className="text-slate-400 hover:text-red-500 text-2xl"
                type="button"
              >
                ×
              </button>
            </div>

            <label className="block text-slate-900 mb-3">
              <span className="text-sm uppercase tracking-[0.2em] text-brand-secondary font-bold">Monto ($)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={modalEditarValor}
                onChange={(e) => setModalEditarValor(e.target.value)}
                className="mt-2 w-full rounded-3xl bg-slate-50 border border-teal-100 p-4 text-slate-900 font-black text-xl outline-none focus:border-brand-primary transition"
              />
            </label>

            {modalEditarError && <p className="text-red-500 text-sm mb-3 font-bold">{modalEditarError}</p>}

            <button
              type="button"
              onClick={() => {
                const valor = parseFloat(modalEditarValor?.replace(",", "."));
                if (!valor || valor <= 0) {
                  setModalEditarError("Ingresa un monto válido");
                  return;
                }
                actualizarLineaCarrito(modalEditarLinea.lineId, { precio: valor });
                setModalEditarLinea(null);
              }}
              className="w-full bg-brand-accent hover:bg-emerald-600 text-white font-black py-4 rounded-3xl transition-all shadow-lg active:scale-95"
            >
              Guardar monto
            </button>
          </div>
        </div>
      )}

      {/* 💳 MODAL DE PAGO */}
      {modalPago && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-3xl bg-white border border-teal-200 p-8 shadow-2xl">
            {/* ❌ Botón cerrar fijo en la esquina superior derecha */}
            <button
              onClick={() => setModalPago(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-red-500 transition-colors p-2 leading-none"
              title="Cerrar modal (Esc)"
            >
              <span className="text-3xl font-light">×</span>
            </button>

            {/* Selección de método de pago */}
            {vuelto === null && !metodoPago && (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-black text-slate-900">Método de Pago</h2>
                  <p className="text-brand-secondary text-sm mt-2 font-bold">Total a cobrar: <span className="font-black text-brand-accent text-2xl ml-2">{formateoPesos(totalVenta)}</span></p>
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => setMetodoPago("debito")}
                    className="w-full bg-blue-50/60 hover:bg-blue-100 text-blue-600 border-2 border-blue-100 font-black py-5 rounded-2xl transition-all active:scale-95 text-lg flex items-center justify-center gap-3 shadow-sm"
                    type="button"
                  >
                    💳 Débito
                  </button>
                  <button
                    onClick={() => setMetodoPago("efectivo")}
                    className="w-full bg-orange-50/60 hover:bg-orange-100 text-orange-600 border-2 border-orange-100 font-black py-5 rounded-2xl transition-all active:scale-95 text-lg flex items-center justify-center gap-3 shadow-sm"
                    type="button"
                  >
                    💵 Efectivo
                  </button>
                  <button
                    onClick={() => setModalPago(false)}
                    className="w-full mt-2 bg-slate-50 hover:bg-slate-100 text-slate-500 font-bold py-3 rounded-2xl transition-all active:scale-95 text-sm uppercase tracking-widest"
                    type="button"
                  >
                    ← Volver al carrito
                  </button>
                </div>
              </>
            )}

            {/* Débito - Confirmación */}
            {metodoPago === "debito" && vuelto === null && (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-black text-slate-900 text-center">Confirmar Débito</h2>
                  <p className="text-brand-secondary text-center text-sm mt-2">Monto: <span className="font-black text-brand-primary text-xl">{formateoPesos(totalVenta)}</span></p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setMetodoPago(null)}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-4 rounded-2xl transition-all"
                    type="button"
                  >
                    ← Atrás
                  </button>
                  <button
                    onClick={manejarDebito}
                    className="w-full bg-brand-primary hover:bg-blue-600 text-white font-black py-4 rounded-2xl transition-all shadow-md"
                    type="button"
                  >
                    Confirmar
                  </button>
                </div>
              </>
            )}

            {/* Efectivo - Ingreso de monto */}
            {metodoPago === "efectivo" && vuelto === null && (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-black text-slate-900">Pago en Efectivo</h2>
                  <p className="text-brand-secondary text-sm mt-2 font-bold">Total: <span className="font-black text-brand-accent text-xl">{formateoPesos(totalVenta)}</span></p>
                </div>

                {/* 🚀 Botones de acceso rápido */}
                <div className="grid grid-cols-3 gap-2 mb-6">
                  {[1000, 2000, 5000, 10000, 20000].map((valor) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setMontoIngresado(valor.toLocaleString("es-CL"))}
                      className="bg-teal-50 hover:bg-teal-100 text-teal-800 py-2 rounded-xl text-sm font-black border border-teal-100 transition-all active:scale-95 shadow-sm"
                    >
                      {formateoPesos(valor)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setMontoIngresado(Math.round(totalVenta).toLocaleString("es-CL"))}
                    className="bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary py-2 rounded-xl text-xs font-black border border-brand-primary/10 transition-all active:scale-95"
                  >
                    Exacto
                  </button>
                </div>

                <label className="block text-slate-900 mb-4">
                  <span className="text-sm uppercase tracking-[0.2em] text-brand-secondary font-bold">Monto ingresado</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={Math.round(totalVenta).toLocaleString("es-CL")}
                    value={montoIngresado}
                    onChange={(e) => {
                      const formateado = formatearEntradaPesos(e.target.value);
                      setMontoIngresado(formateado);
                      setErrorPago("");
                    }}
                    className="mt-2 w-full rounded-3xl bg-slate-50 border border-teal-100 p-4 text-slate-900 font-black text-2xl outline-none focus:border-brand-primary transition shadow-inner"
                    autoFocus
                  />
                </label>

                {errorPago && <p className="text-red-500 text-sm mb-3 font-black text-center">{errorPago}</p>}

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setMetodoPago(null)}
                    className="w-full bg-slate-100 text-slate-600 font-bold py-4 rounded-2xl transition-all"
                    type="button"
                  >
                    ← Atrás
                  </button>
                  <button
                    onClick={manejarEfectivo}
                    className="w-full bg-brand-accent hover:bg-emerald-600 text-white font-black py-4 rounded-2xl transition-all shadow-md active:scale-95"
                    type="button"
                  >
                    Calcular Vuelto →
                  </button>
                </div>
              </>
            )}

            {/* Efectivo - Mostrar vuelto */}
            {vuelto !== null && metodoPago === "efectivo" && (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-black text-slate-900">Vuelto</h2>
                </div>

                <div className="space-y-4 mb-6">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <p className="text-brand-secondary text-sm">Total Venta:</p>
                    <p className="text-slate-900 font-black text-2xl">{formateoPesos(totalVenta)}</p>
                  </div>
                  
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <label className="block">
                      <p className="text-brand-secondary text-sm mb-2 font-bold">Monto recibido:</p>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={montoIngresado}
                        onChange={(e) => {
                          const formateado = formatearEntradaPesos(e.target.value);
                          setMontoIngresado(formateado);
                          const valorLimpio = formateado.replace(/\./g, "").replace(",", ".");
                          const nuevoMonto = parseFloat(valorLimpio);
                          if (!isNaN(nuevoMonto) && nuevoMonto >= totalVenta) {
                            setVuelto(nuevoMonto - totalVenta);
                          }
                        }}
                        className="w-full bg-white border border-teal-100 p-2 rounded-xl text-teal-900 font-black text-lg outline-none focus:border-brand-primary transition"
                      />
                    </label>
                  </div>

                  <div className="bg-brand-accent/10 p-6 rounded-2xl border border-brand-accent/20 text-center">
                    <p className="text-brand-accent font-bold text-sm uppercase tracking-widest">Entregar Vuelto:</p>
                    <p className="text-brand-accent font-black text-4xl mt-1">{formateoPesos(vuelto)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setVuelto(null)}
                    className="w-full bg-slate-100 text-slate-600 font-bold py-5 rounded-2xl transition-all active:scale-95"
                    type="button"
                  >
                    ← Atrás
                  </button>
                  <button
                    onClick={confirmarVuelto}
                    className="w-full bg-brand-accent hover:bg-emerald-600 text-white font-black py-5 rounded-2xl transition-all shadow-lg active:scale-95 text-lg"
                    type="button"
                  >
                    Aceptar ✅
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}