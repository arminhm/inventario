import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useCarrito } from "../context/CarritoContext";
import { useInventario } from "../context/InventarioContext";

export default function BuscadorProducto({ modo: externalModo, setModo: setExternalModo, permitirCrear = true, onGoVentas, modalAbierto = false, onProductAdded, userRol }) {
  const navigate = useNavigate();
  
  // 🔄 Sincronización con el padre (Ventas) o estado interno (Página Buscar)
  const [internalModo, setInternalModo] = useState("codigo");
  const modo = externalModo !== undefined ? externalModo : internalModo;
  const setModo = setExternalModo !== undefined ? setExternalModo : setInternalModo;

  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");

  const [producto, setProducto] = useState(null);
  const rawModo = producto?.modo_venta || "unidad";
  const ventaModo = rawModo?.toString().trim().toLowerCase() === "monto" ? "monto" : "unidad";
  const etiquetaCodigo = producto?.codigo ? `Código ${producto.codigo}` : "Sin código";
  const etiquetaModo = ventaModo === "monto" ? "Por monto" : "Por unidad";
  const [resultados, setResultados] = useState([]);
  const [noEncontrado, setNoEncontrado] = useState(false);
  const [mostrarModalAgregar, setMostrarModalAgregar] = useState(false);
  const [modalValor, setModalValor] = useState("");
  const [modalError, setModalError] = useState("");
  const [categoriaActual, setCategoriaActual] = useState(null);

  const { agregarAlCarrito } = useCarrito();
  const { productos } = useInventario();

  const listaProductos = nombre.length > 1 ? resultados : productos;
  const productosSinCodigo = productos.filter((p) => !p.codigo || p.es_sin_codigo);

  // Lógica de carpetas
  const categoriasUnicas = [...new Set(productosSinCodigo.map(p => p.categoria).filter(Boolean))];
  const productosSueltos = productosSinCodigo.filter(p => !p.categoria);
  const productosFiltradosPorCarpeta = categoriaActual 
    ? productosSinCodigo.filter(p => p.categoria === categoriaActual)
    : productosSueltos;

  // Producto destacado rápido (ej. Pan Amasado) para añadir desde la vista de categorías
  const featuredProduct = productos.find(p => /pan\s*amasad/i.test(p.nombre_producto));

  // 🎯 Ref para mantener el foco del scanner
  const inputRef = useRef(null);

  // 🔄 Efecto para forzar el foco al montar o cambiar modo
  useEffect(() => {
    // Solo forzamos el foco cuando se monta el componente o cambia el modo de búsqueda.
    // Esto evita saltos de scroll cuando se actualiza el carrito o se selecciona un producto.
    if (!mostrarModalAgregar && !modalAbierto) {
      inputRef.current?.focus();
    }
  }, [modo, mostrarModalAgregar, modalAbierto]);

  // 🔄 Limpiar búsquedas al cambiar de modo (Sincronizado)
  useEffect(() => {
    setCodigo("");
    setNombre("");
    setProducto(null);
    setResultados([]);
    setNoEncontrado(false);
  }, [modo]);

  // 🧹 Limpiar todo el estado de búsqueda y resetear foco
  const limpiarBusqueda = () => {
    setCodigo("");
    setNombre("");
    setProducto(null);
    setResultados([]);
    setNoEncontrado(false);
    setCategoriaActual(null);
    setMostrarModalAgregar(false);
    inputRef.current?.focus();
  };

  // 🔍 buscar por código
  const buscarPorCodigo = async () => {
    if (!codigo.trim()) return;
    setNoEncontrado(false); // Limpiar estado previo antes de buscar

    try {
      const res = await api.get(`/productos/codigo/${codigo.trim()}`);
      const productoEncontrado = res.data;

      if (productoEncontrado) {
        if (productoEncontrado.modo_venta === "monto") {
          // Si es por monto, pedimos el valor manualmente antes de agregar
          setProducto(productoEncontrado);
          setModalValor("");
          setModalError("");
          setMostrarModalAgregar(true);
          // No limpiamos el código todavía para que el usuario vea qué producto se detectó
        } else {
          // Si es por unidad, agregar directamente al carro
          agregarAlCarrito(productoEncontrado, 1);
          if (onProductAdded) onProductAdded(productoEncontrado.id);
          
          // Limpiar para el siguiente escaneo y mantener el foco
          setCodigo("");
          setProducto(null);
          inputRef.current?.focus();

          // Redirigir a la vista de ventas si se escaneó desde la principal
          if (onGoVentas) onGoVentas();
        }
      } else {
        setProducto(null);
        setNoEncontrado(true);
      }
    } catch (err) {
      setProducto(null);
      setNoEncontrado(true);
    }
  };

  // 🔎 buscar por nombre (sin delay: más inmediato)
  useEffect(() => {
    const fetchResultados = async () => {
      if (modo === "nombre" && nombre.length > 0) {
        try {
          const res = await api.get('/productos/buscar/' + encodeURIComponent(nombre));
          const resultadosOrdenados = [...res.data].sort((a, b) => {
            const aPorMonto = String(a.modo_venta || "").trim().toLowerCase() === "monto";
            const bPorMonto = String(b.modo_venta || "").trim().toLowerCase() === "monto";
            return Number(bPorMonto) - Number(aPorMonto);
          });
          setResultados(resultadosOrdenados);
        } catch {
          setResultados([]);
        }
      } else {
        setResultados([]);
      }
    };

    fetchResultados();
  }, [nombre, modo]);

  // 🔫 ENTER (scanner)
  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      buscarPorCodigo();
    }
  };

  return (
    <div className="flex flex-col items-center min-h-[70vh]">

      {/* 🔄 BOTÓN CAMBIO */}
      <div className="mt-10 mb-6 flex items-center gap-3">
        <button
          onClick={() => {
            setModo(modo === "codigo" ? "nombre" : "codigo");
            setProducto(null);
            setResultados([]);
            setNoEncontrado(false);
          }}
          className="bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 px-6 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-soft focus:outline-none focus:ring-2 focus:ring-brand-primary"
        >
          🔄 Cambiar tipo de búsqueda
        </button>
      </div>

      {/* 🔍 MODO CODIGO */}
      {modo === "codigo" && (
        <div className="flex items-center w-full max-w-xl mt-4 gap-3">
          <input
            ref={inputRef}
            type="text"
            placeholder="Escanea o escribe código..."
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full p-4 text-lg rounded-2xl bg-white border-2 border-teal-100 text-slate-900 outline-none focus:border-brand-primary transition-all shadow-soft"
          />

          {codigo && (
            <div className="flex gap-2">
              <button
                onClick={buscarPorCodigo} // Este botón ahora es redundante si el ENTER ya agrega
                className="bg-brand-primary hover:bg-blue-600 px-6 py-4 rounded-2xl transition-all text-white active:scale-90 focus:outline-none focus:ring-2 focus:ring-brand-primary"
              >
                🔍
              </button>
              <button
                onClick={limpiarBusqueda}
                title="Limpiar búsqueda"
                className="bg-red-50 dark:bg-red-900/20 hover:bg-red-100 text-red-500 px-6 py-4 rounded-2xl border-2 border-red-100 dark:border-red-900/50 transition-all active:scale-90 focus:outline-none focus:ring-2 focus:ring-red-300"
              >
                🗑️
              </button>
            </div>
          )}
        </div>
      )}

      {/* 🔎 MODO NOMBRE */}
      {modo === "nombre" && (
        <div className="w-full max-w-xl mt-4">
          <div className="flex items-center gap-3">
            <input
              ref={inputRef}
              type="text"
              placeholder="Buscar por nombre..."
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
                className="w-full p-4 text-lg rounded-2xl bg-white border-2 border-teal-100 text-slate-900 outline-none focus:border-brand-primary transition-all shadow-soft focus:ring-2 focus:ring-brand-primary"
            />
            {nombre && (
              <button
                onClick={limpiarBusqueda}
                title="Limpiar búsqueda"
                className="bg-red-50 dark:bg-red-900/20 hover:bg-red-100 text-red-500 px-6 py-4 rounded-2xl border-2 border-red-100 dark:border-red-900/50 transition-all active:scale-90 focus:outline-none focus:ring-2 focus:ring-red-300"
              >
                🗑️
              </button>
            )}
          </div>

          <div className="bg-white border border-teal-100 mt-2 rounded-3xl shadow-soft">
            {nombre.length > 1 ? (
              // Usuario está buscando por nombre: mostrar todos los resultados
              listaProductos.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-brand-secondary mb-3 italic">No se encontraron productos con ese nombre.</p>
                  {permitirCrear && userRol === 2 && (
                    <button 
                      onClick={() => navigate("/inventario", { state: { openCrear: true } })}
                      className="text-brand-primary font-black text-sm hover:underline"
                    >
                      ➕ Registrar producto nuevo
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {listaProductos.map((p) => (
                    <button
                      key={`${p.id}-${p.precio}-${p.modo_venta || ""}`}
                      type="button"
                        onClick={() => {
                        // Si es por monto, abrimos directamente el modal para ingresar valor
                        if (p.modo_venta === "monto") {
                          setProducto(p);
                          setModalValor("");
                          setModalError("");
                          setMostrarModalAgregar(true);
                          setResultados([]);
                          // enfocamos el input del buscador no es necesario ahora
                          return;
                        }

                        // Si es por unidad, agregamos directo al carrito y limpiamos búsqueda
                        agregarAlCarrito(p, 1);
                        if (onProductAdded) onProductAdded(p.id);
                        setResultados([]);
                        setNombre("");
                        inputRef.current?.focus();
                        if (onGoVentas) onGoVentas();
                      }}
                      className="w-full text-left px-4 py-4 border-b border-teal-50 last:border-b-0 hover:bg-teal-50 transition focus:outline-none focus:bg-teal-100"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="font-bold text-slate-900 text-base">{p.nombre_producto}</p>
                          <p className="text-slate-500 text-sm mt-1">
                            {p.modo_venta === "monto"
                              ? (p.codigo ? "Por monto" : `Por monto - $${Number(p.precio).toLocaleString("es-CL")}`)
                              : `$${Number(p.precio).toLocaleString("es-CL")}`}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-slate-400 font-medium text-sm">{p.codigo ? `Código ${p.codigo}` : "Sin código"}</div>
                          <div className="text-emerald-600 font-black text-sm mt-1">{typeof p.cantidad !== 'undefined' ? `${p.cantidad}` : '-'}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )
            ) : (
              // Campo vacío: mostrar cuadrícula de productos sin código
              productosSinCodigo.length === 0 ? (
                <div className="px-4 py-5 text-slate-500">No hay productos sin código.</div>
              ) : (
                <div className="p-4">
                  <div className="flex items-center justify-between mb-4 border-b border-teal-50 pb-2">
                    <div className="flex items-center gap-2">
                      {categoriaActual && (
                        <button 
                          onClick={() => setCategoriaActual(null)}
                          className="bg-teal-100 text-teal-700 px-3 py-1 rounded-full text-xs font-bold hover:bg-teal-200 transition-colors"
                        >
                          ⬅ Volver
                        </button>
                      )}
                      <p className="text-slate-400 uppercase text-[10px] tracking-[0.3em]">
                        {categoriaActual ? `Carpeta: ${categoriaActual}` : "Categorías y Productos"}
                      </p>
                    </div>
                    <p className="text-slate-500 text-xs">{categoriaActual ? productosFiltradosPorCarpeta.length : (categoriasUnicas.length + productosSueltos.length)} items</p>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {/* Tile destacado (pan) como primera opción */}
                    {!categoriaActual && featuredProduct && (
                      <button
                        key={`featured-${featuredProduct.id}`}
                        type="button"
                        onClick={() => {
                          if (featuredProduct.modo_venta === "monto") {
                            setProducto(featuredProduct);
                            setModalValor("");
                            setModalError("");
                            setMostrarModalAgregar(true);
                            return;
                          }
                          agregarAlCarrito(featuredProduct, 1);
                          if (onProductAdded) onProductAdded(featuredProduct.id);
                          if (onGoVentas) onGoVentas();
                        }}
                        className="group rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/50 p-3 text-slate-900 hover:border-brand-primary hover:bg-white transition text-left flex items-center gap-2 min-h-[72px]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">🥖</span>
                          <div>
                            <p className="font-black text-xs uppercase tracking-tight leading-tight">{featuredProduct.nombre_producto}</p>
                            <p className="text-teal-600 font-black text-[10px] mt-0.5">{featuredProduct.modo_venta === 'monto' ? `MONTO - $${Number(featuredProduct.precio).toLocaleString('es-CL')}` : `$${Number(featuredProduct.precio).toLocaleString('es-CL')}`}</p>
                          </div>
                        </div>
                      </button>
                    )}

                    {/* Render de Carpetas (solo si no estamos dentro de una) */}
                    {!categoriaActual && categoriasUnicas.map((cat) => (
                      <button
                        key={`folder-${cat}`}
                        onClick={() => setCategoriaActual(cat)}
                        className="group rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/50 p-3 text-slate-900 hover:border-brand-primary hover:bg-white transition text-left flex items-center gap-2 min-h-[72px]"
                      >
                        <span className="text-xl">📁</span>
                        <p className="font-black text-xs uppercase tracking-tight break-words leading-tight">{cat}</p>
                      </button>
                    ))}

                    {/* Render de Productos (Sueltos o de la Carpeta) */}
                    

                    {productosFiltradosPorCarpeta.map((p) => (
                      <button
                        key={`${p.id}-${p.precio}-${p.modo_venta || ""}-nocode`}
                        type="button"
                        onClick={() => {
                          if (p.modo_venta === "monto") {
                            setProducto(p);
                            setModalValor("");
                            setModalError("");
                            setMostrarModalAgregar(true);
                          } else {
                            // Venta directa
                            agregarAlCarrito(p, 1);
                            if (onProductAdded) onProductAdded(p.id);
                            if (onGoVentas) onGoVentas();
                          }
                        }}
                        className="group rounded-2xl border border-teal-100 bg-teal-50/30 p-3 text-slate-900 hover:border-brand-primary hover:bg-white transition text-left shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-primary min-h-[72px]"
                      >
                        <p className="font-bold text-sm leading-tight break-words">{p.nombre_producto}</p>
                        <p className="text-teal-600 font-black text-[10px] mt-0.5">{p.modo_venta === "monto" ? `MONTO - $${p.precio}` : `$${p.precio}`}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* 📦 PRODUCTO */}
      {producto && (
        <>
          <div className="mt-6 bg-white p-6 rounded-2xl w-full max-w-xl border border-teal-100 shadow-soft">
            <div className="flex flex-col gap-4 text-slate-900">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-slate-400 text-[10px] uppercase tracking-[0.25em]">{etiquetaModo}</span>
                    <span className="text-slate-400 text-[10px] uppercase tracking-[0.25em]">{etiquetaCodigo}</span>
                  </div>
                  <p className="text-2xl font-black text-white dark:text-white leading-tight">{producto.nombre_producto}</p>
                </div>
                <div className="text-right">
                  <p className="text-slate-500 text-xs uppercase tracking-[0.3em]">Existencia</p>
                  <p className="text-2xl font-black text-emerald-400 dark:text-emerald-400">{producto.cantidad}</p>
                </div>
              </div>
              <p className="text-3xl font-black text-indigo-300 dark:text-indigo-300 mt-2">${producto.precio}</p>
            </div>
          </div>
          {/* Este panel inferior solo se muestra si el producto NO se agregó automáticamente (p.ej. buscando por nombre) */}
          <div className="mt-4 w-full max-w-xl">
            <div className="grid gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-brand-secondary uppercase tracking-[0.2em]">Modo</span>
                <span className="px-4 py-2 rounded-2xl bg-teal-50 text-teal-700 text-sm">
                  {ventaModo === "monto" ? "Por monto (pesos)" : "Por unidad"}
                </span>
              </div>
              <button
                onClick={() => {
                  if (ventaModo === "monto") {
                    setModalValor("");
                    setModalError("");
                    setMostrarModalAgregar(true);
                    return;
                  }
                  agregarAlCarrito(producto, 1);
                  setProducto(null);
                  setResultados([]);
                  if (onGoVentas) onGoVentas();
                }}
                className="w-full bg-brand-accent hover:bg-emerald-500 text-white font-black p-4 rounded-2xl shadow-lg transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                type="button"
              >
                🛒 Agregar producto
              </button>
            </div>
          </div>

          {mostrarModalAgregar && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
              <div className="w-full max-w-md rounded-3xl bg-white border border-teal-200 p-6 shadow-soft">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-2xl font-black text-slate-900">Agregar al carrito</h2>
                    <p className="text-brand-secondary text-sm">
                      {ventaModo === "unidad" ? "Ingresa la cantidad de unidades" : "Ingresa el monto en pesos"}
                    </p>
                  </div>
                  <button
                    onClick={() => setMostrarModalAgregar(false)}
                    className="text-slate-500 hover:text-red-500 text-2xl focus:outline-none focus:ring-2 focus:ring-red-300"
                    type="button"
                  >
                    ×
                  </button>
                </div>

                <label className="block text-slate-900 mb-3">
                  <span className="text-sm uppercase tracking-[0.2em] text-brand-secondary">Valor</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={modalValor}
                    onChange={(e) => setModalValor(e.target.value)}
                    placeholder="Ej. 1000"
                    className="mt-2 w-full rounded-3xl bg-slate-50 border border-slate-200 p-4 text-slate-900 outline-none focus:border-brand-primary transition"
                  />
                </label>

                {modalError && <p className="text-red-500 text-sm mb-3">{modalError}</p>}

                {ventaModo === "monto" && (
                  <p className="text-slate-400 text-sm mb-4">
                    Equivale a: {producto.precio ? (Number(modalValor) / Number(producto.precio)).toFixed(3) : "0"} unidades
                  </p>
                )}

                <button
                  onClick={() => {
                    const valorInput = parseFloat(modalValor?.replace(",", "."));
                    if (!valorInput || valorInput <= 0) {
                      setModalError("Ingresa un monto válido");
                      return;
                    }
                    const productoTemp = { ...producto, precio: valorInput };
                    agregarAlCarrito(productoTemp, 1);
                    if (onProductAdded) onProductAdded(productoTemp.id);
                    setMostrarModalAgregar(false);
                    if (onGoVentas) onGoVentas();
                  }}
                  className="w-full bg-brand-accent hover:bg-emerald-600 text-white font-black py-4 rounded-3xl transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                  type="button"
                >
                  Confirmar y agregar
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ❌ NO ENCONTRADO */}
      {noEncontrado && !producto && (
        <div className="mt-6 bg-white p-10 rounded-3xl w-full max-w-xl border-2 border-dashed border-teal-200 text-center shadow-soft animate-in fade-in zoom-in duration-300">
          <p className="text-brand-secondary mb-4 font-medium italic">
            Producto no encontrado
          </p>
          {/* Solo permitir crear si la prop permitirCrear es true */}
          {permitirCrear && userRol === 2 && (
            <button 
              onClick={() => navigate("/inventario", { state: { openCrear: true } })}
              className="bg-brand-primary hover:bg-blue-600 text-white px-8 py-3 rounded-2xl text-sm font-black transition-all shadow-lg active:scale-95 focus:outline-none focus:ring-2 focus:ring-brand-primary"
            >
              ➕ Registrar
            </button>
          )}
        </div>
      )}
    </div>
  );
}