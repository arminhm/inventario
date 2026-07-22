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
  const { carrito, vaciarCarrito, agregarAlCarrito, decrementarCantidad, eliminarDelCarrito, ajustarCantidad, actualizarLineaCarrito } = useCarrito();
  const { refrescarInventario } = useInventario();
  const [procesando, setProcesando] = useState(false);
  const [animacionEstado, setAnimacionEstado] = useState(null); // null | 'cargando' | 'listo'
  const [modoBusqueda, setModoBusqueda] = useState("codigo");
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
      <div className="w-[60%] p-4 overflow-y-auto border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="flex items-center gap-3 w-full mb-3">
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter shrink-0">Detalles</h2>
          <span className="text-[10px] font-black bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full text-slate-500 shrink-0">{totalCantidad} Items</span>

          {totalCantidad > 0 && (
            <button
              onClick={vaciarCarrito}
              className="px-2.5 py-1 bg-red-50 text-red-600 border border-red-100 text-[9px] font-black uppercase rounded-xl hover:bg-red-600 hover:text-white transition-all active:scale-95 shrink-0"
            >
              🗑️ Vaciar
            </button>
          )}

          <div className="flex-1" />

          <button
            onClick={() => setModoBusqueda(modoBusqueda === "codigo" ? "nombre" : "codigo")}
            className="bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 px-6 py-2 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all shadow-sm active:scale-95 shrink-0"
          >
            🔄 {modoBusqueda === "codigo" ? "Código" : "Nombre"}
          </button>

          <div className="flex-1" />
        </div>

        <div className="flex flex-col border border-slate-100 dark:border-slate-800 rounded-lg overflow-hidden shadow-sm">
          {carrito.length > 0 && (
            <div className="grid grid-cols-[1fr_100px_140px_120px] gap-x-2 sm:gap-x-4 md:gap-x-8 items-center pl-0 pr-2 py-1.5 bg-slate-50 dark:bg-slate-900 text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
              <div><span className="sr-only">Producto</span></div>
              <div className="text-center px-3">Unit.</div>
              <div className="text-center px-3">Cant.</div>
              <div className="text-right px-3">Sub.</div>
            </div>
          )}

          {carrito.map((p) => (
            <div
              key={p.lineId}
              className={`grid grid-cols-[1fr_100px_140px_120px] gap-x-2 sm:gap-x-4 md:gap-x-8 items-center pl-0 pr-2 py-1 border-b border-slate-200 dark:border-slate-700 last:border-0 hover:bg-teal-50/30 transition-all ${p.id === lastAddedProductId ? 'animate-subtle-glow bg-teal-50' : ''}`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <button
                    onClick={() => eliminarDelCarrito(p.lineId)}
                    className="text-red-400 hover:text-red-600 active:text-red-700 font-black text-lg w-5 h-5 flex items-center justify-center transition-colors"
                  >
                    ×
                  </button>
                  <p className="font-bold text-slate-700 dark:text-slate-200 text-[13px] truncate uppercase leading-none">
                    {p.nombre_producto}
                  </p>
                </div>

              <div className="text-center px-3">
                <p className="text-[12px] font-black text-slate-700 dark:text-slate-200 truncate">{Number(p.precio).toLocaleString("es-CL")}</p>
              </div>

              <div className="flex justify-center">
                {p.modo_venta === "monto" ? (
                  <button
                    onClick={() => { setModalEditarLinea(p); setModalEditarValor(String(p.precio)); }}
                    className="px-1.5 py-0.5 bg-brand-primary/10 text-brand-primary rounded text-[8px] font-black uppercase"
                  >
                    Monto
                  </button>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => ajustarCantidad(p.lineId, -5)}
                      className="w-6 h-6 rounded-md bg-transparent hover:bg-red-50 text-slate-900 dark:text-white font-bold text-[12px] flex items-center justify-center transition-all active:scale-95"
                      title="Restar 5"
                    >
                      {'<<'}
                    </button>
                    <button
                      onClick={() => ajustarCantidad(p.lineId, -1)}
                      className="w-6 h-6 rounded-md bg-transparent hover:bg-red-50 text-slate-900 dark:text-white font-bold text-[12px] flex items-center justify-center transition-all active:scale-95"
                      title="Restar 1"
                    >
                      {'<'}
                    </button>
                    <span className="w-8 text-center text-[13px] font-black text-slate-700 dark:text-slate-300 truncate">{p.cantidad}</span>
                    <button
                      onClick={() => ajustarCantidad(p.lineId, 1)}
                      className="w-6 h-6 rounded-md bg-transparent hover:bg-emerald-50 text-slate-900 dark:text-white font-bold text-[12px] flex items-center justify-center transition-all active:scale-95"
                      title="Sumar 1"
                    >
                      {'>'}
                    </button>
                    <button
                      onClick={() => ajustarCantidad(p.lineId, 5)}
                      className="w-6 h-6 rounded-md bg-transparent hover:bg-emerald-50 text-slate-900 dark:text-white font-bold text-[12px] flex items-center justify-center transition-all active:scale-95"
                      title="Sumar 5"
                    >
                      {'>>'}
                    </button>
                  </div>
                )}
              </div>

              <div className="text-right px-3">
                <span className="text-[14px] font-black text-slate-900 dark:text-white">
                  {(p.precio * p.cantidad).toLocaleString("es-CL")}
                </span>
              </div>
            </div>
          ))}

        </div>

      

        {/* 🏁 ACCIÓN FINAL */}
        {carrito.length > 0 && (
          <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col gap-3 shadow-inner">
            <button
              onClick={terminarVenta}
              disabled={procesando}
              className="w-full bg-brand-primary hover:bg-blue-600 disabled:opacity-50 text-white font-black py-3 rounded-xl shadow-lg transition-all active:scale-95 text-sm uppercase tracking-widest"
            >
              {procesando ? "Registrando..." : "✨ Terminar y Cobrar"}
            </button>
          </div>
        )}
      </div>

      {/* 🔎 DERECHA - BUSCADOR */}
      <div className="w-[40%] bg-teal-50/30 p-4 flex flex-col border-l border-teal-200 backdrop-blur-sm">
        <h2 className="mb-6 text-[10px] font-black uppercase tracking-[0.2em] text-teal-800">
          Explorador de Inventario
        </h2>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <BuscadorProducto modo={modoBusqueda} setModo={setModoBusqueda} permitirCrear={true} modalAbierto={Boolean(modalEditarLinea)} onProductAdded={setLastAddedProductId} userRol={userRol} />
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