import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useNavigate } from "react-router-dom";
import { useInventario } from "../context/InventarioContext";

const formateoPesos = (v) => "$" + Number(v || 0).toLocaleString("es-CL", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

// 🔠 Normalizar nombre: Primera Mayúscula, el resto minúscula
const normalizarNombre = (n) => {
  if (!n) return "Sistema";
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
};

export default function HistorialVentas() {
  const navigate = useNavigate();
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [errorConexion, setErrorConexion] = useState(false);
  const [seleccionados, setSeleccionados] = useState({}); // { idVenta: montoTotal }
  // 🆕 Nuevos estados para el filtro de fechas
  const [fechaInicio, setFechaInicio] = useState(""); // Formato YYYY-MM-DD
  const [fechaFin, setFechaFin] = useState("");     // Formato YYYY-MM-DD
  const [modalDetalleVenta, setModalDetalleVenta] = useState(null); // Para mostrar el detalle de una venta

  // ⚙️ Estados para la gestión de carpetas (Subclases)
  const { productos, refrescarInventario } = useInventario();
  const [mostrarPanelCategorias, setMostrarPanelCategorias] = useState(false);
  const [seleccionadosProd, setSeleccionadosProd] = useState([]);
  const [nuevaCatNombre, setNuevaCatNombre] = useState("");
  const [feedbackExito, setFeedbackExito] = useState(false);
  const productosSinCodigo = productos.filter((p) => !p.codigo || p.es_sin_codigo);

  useEffect(() => {
    const fetchVentas = async () => {
      setLoading(true);
      setErrorConexion(false);
      try {
        // 🚀 Enviamos los filtros de fecha como parámetros en la URL
        const params = {
          page: pagina,
          limit: 20,
          fechaInicio: fechaInicio || undefined,
          fechaFin: fechaFin || undefined
        };
        const res = await api.get("/ventas", { params });
        setVentas(res.data.ventas);
        setTotalPaginas(res.data.totalPages);
      } catch (err) {
        console.error("Error cargando historial:", err);
        setErrorConexion(true);
      } finally {
        setLoading(false);
      }
    };

    fetchVentas();
  }, [pagina, fechaInicio, fechaFin]); // 🔄 Ahora reacciona cuando cambias las fechas

  const toggleSeleccion = (venta) => {
    const newSeleccion = { ...seleccionados };
    if (newSeleccion[venta.id]) {
      delete newSeleccion[venta.id];
    } else {
      newSeleccion[venta.id] = parseFloat(venta.total);
    }
    setSeleccionados(newSeleccion);
  };

  // 🚀 Seleccionar todos los items visibles en la tabla
  const seleccionarTodas = () => {
    const newSeleccion = { ...seleccionados };
    ventas.forEach((v) => {
      newSeleccion[v.id] = parseFloat(v.total);
    });
    setSeleccionados(newSeleccion);
  };

  // 💵 Seleccionar solo las ventas pagadas en efectivo
  const seleccionarEfectivo = () => {
    const newSeleccion = { ...seleccionados };
    ventas.forEach((v) => {
      if (v.metodo_pago === "efectivo") {
        newSeleccion[v.id] = parseFloat(v.total);
      }
    });
    setSeleccionados(newSeleccion);
  };

  // 💳 Seleccionar solo las ventas pagadas con débito
  const seleccionarDebito = () => {
    const newSeleccion = { ...seleccionados };
    ventas.forEach((v) => {
      if (v.metodo_pago === "debito") {
        newSeleccion[v.id] = parseFloat(v.total);
      }
    });
    setSeleccionados(newSeleccion);
  };

  const totalSeleccionado = Object.values(seleccionados).reduce((a, b) => a + b, 0);

  if (loading && ventas.length === 0) return <div className="p-10 text-center">Cargando...</div>;

  return (
    <div className="p-6 bg-brand-light dark:bg-slate-950 min-h-[calc(100vh-73px)] text-slate-900 dark:text-white transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        
        <div className="flex flex-col md:flex-row gap-4 mb-6 items-center">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex justify-between items-center shadow-soft">
            <div>
              <p className="text-brand-secondary dark:text-slate-400 text-xs uppercase tracking-widest font-bold">Total Seleccionado</p>
              <p className="text-3xl font-black text-brand-accent">{formateoPesos(totalSeleccionado)}</p>
            </div>
            
          </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-4 shadow-soft">
              <div className="bg-brand-primary/10 p-3 rounded-xl text-brand-primary font-bold text-xl">
              {Object.keys(seleccionados).length}
            </div>
              <p className="text-brand-secondary dark:text-slate-400 text-sm font-medium leading-tight">Total ventas seleccionadas</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* 📊 Botón Dashboard */}
            <button 
              onClick={() => navigate("/dashboard")}
              className="bg-brand-blue-pastel hover:opacity-90 text-white font-bold px-5 py-2 rounded-xl transition-all active:scale-95 shadow-sm flex items-center gap-2 text-sm"
            >
              <span>Gráficas</span>
              <span className="text-base">📊</span>
            </button>

            {/* 📊 Botón BI Reporte */}
            <button 
              onClick={() => navigate("/reporte-bi")}
              className="bg-brand-blue-pastel hover:opacity-90 text-white font-bold px-5 py-2 rounded-xl transition-all active:scale-95 shadow-sm flex items-center gap-2 text-sm"
            >
              <span>BI Reporte</span>
              <span className="text-base">📈</span>
            </button>
            {/* ⚙️ Botón Tuerca (Gestión de Carpetas) */}
            <button
              onClick={() => setMostrarPanelCategorias(true)}
              className="bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 p-2.5 rounded-xl shadow-sm transition-all active:scale-90"
              title="Gestionar Carpetas de Productos"
            >
              <span className="text-xl">⚙️</span>
            </button>
          </div>
        </div>

        {/* 🆕 Filtro de Día y Acciones Masivas */}
        <div className="bg-white dark:bg-slate-900 border border-teal-100 dark:border-slate-800 rounded-3xl p-6 mb-6 flex flex-wrap gap-4 items-end shadow-soft">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-brand-secondary dark:text-slate-400 text-xs font-black uppercase tracking-[0.2em] mb-2">
              Selección de día
            </label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => {
                const val = e.target.value;
                setFechaInicio(val);
                setFechaFin(val); // Sincronizamos ambos para filtrar un día exacto
                setPagina(1);
              }}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 text-slate-900 dark:text-white outline-none focus:border-brand-primary transition-all font-bold shadow-inner"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              disabled={!fechaInicio || ventas.length === 0}
              onClick={seleccionarTodas}
              className="px-5 py-3 bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary disabled:opacity-30 disabled:cursor-not-allowed font-black rounded-xl transition-all active:scale-95 text-[10px] uppercase tracking-widest border border-brand-primary/10"
            >
              Seleccionar todas las ventas
            </button>

            <button
              disabled={!fechaInicio || ventas.length === 0}
              onClick={seleccionarEfectivo}
              className="px-5 py-3 bg-orange-50 hover:bg-orange-100 text-orange-600 disabled:opacity-30 font-black rounded-xl transition-all active:scale-95 text-[10px] uppercase tracking-widest border border-orange-100"
            >
              Seleccionar todas efectivo
            </button>

            <button
              disabled={!fechaInicio || ventas.length === 0}
              onClick={seleccionarDebito}
              className="px-5 py-3 bg-blue-50 hover:bg-blue-100 text-blue-600 disabled:opacity-30 font-black rounded-xl transition-all active:scale-95 text-[10px] uppercase tracking-widest border border-blue-100"
            >
              Seleccionar todas débito
            </button>

            <button
              onClick={() => setSeleccionados({})}
              disabled={Object.keys(seleccionados).length === 0}
              className="px-5 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-500 font-black rounded-xl transition-all active:scale-95 text-[10px] uppercase tracking-widest border border-slate-200"
            >
              🧹 Limpiar Selección
            </button>

            <button
              onClick={() => {
                setFechaInicio("");
                setFechaFin("");
                setPagina(1);
              }}
              className="px-5 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-red-50 text-slate-500 hover:text-red-500 border border-slate-200 font-black rounded-xl transition-all active:scale-95 text-[10px] uppercase tracking-widest"
            >
              📅 Limpiar Día
            </button>
          </div>
        </div>

        {/* Tabla Compacta */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-soft">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-brand-secondary dark:text-slate-400 text-[10px] uppercase tracking-widest border-b border-slate-200 dark:border-slate-800">
                <th className="p-4 w-10"></th>
                <th className="p-4">Fecha / Hora</th>
                <th className="p-4">Usuario</th>
                <th className="p-4">Pago</th>
                <th className="p-4 text-center">Productos</th>
                <th className="p-4 text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {errorConexion && (
                <tr>
                  <td colSpan="5" className="p-10 text-center text-red-400 italic text-sm">
                    ⚠️ Error al conectar con el servidor. Verifica que el backend esté corriendo.
                  </td>
                </tr>
              )}
              {ventas.length === 0 && !loading && !errorConexion && (
                <tr>
                  <td colSpan="5" className="p-10 text-center text-slate-500 italic text-sm">
                    No se encontraron ventas en la base de datos.
                  </td>
                </tr>
              )}
              {ventas.map((v) => {
                // 🛒 Buscamos los detalles en las posibles variantes de nombre que entrega Sequelize
                const detalles = v.DetalleVentas || v.DetalleVenta || v.detalle_ventas || v.detalle_venta || [];
                // 🔢 Sumamos las cantidades asegurando que sean números
                const totalItems = detalles.reduce((acc, item) => acc + Number(item.cantidad || 0), 0);

                return (
                  <tr 
                    key={v.id} 
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${seleccionados[v.id] ? 'bg-brand-primary/5' : ''}`}
                     onClick={() => toggleSeleccion(v)} // Ahora el clic en cualquier parte de la fila selecciona
                  >
                    <td className="p-3 text-center">
                      <input 
                        type="checkbox" 
                        checked={!!seleccionados[v.id]} 
                        onChange={(e) => {
                          e.stopPropagation(); // Evita conflicto con el clic de la fila
                          toggleSeleccion(v);
                        }}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-brand-primary focus:ring-brand-primary bg-white dark:bg-slate-800"
                      />
                    </td>
                    <td className="p-3">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {new Date(v.fecha).toLocaleDateString("es-CL", { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </p>
                      <p className="text-sm font-bold text-brand-primary mt-0.5">
                        {new Date(v.fecha).toLocaleTimeString("es-CL", { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </td>
                    <td className="p-3 text-sm text-brand-secondary dark:text-slate-300 font-medium">
                      {normalizarNombre(v.Usuario?.nombre_usuario || v.usuario?.nombre_usuario)}
                    </td>
                    <td className="p-3">
                      <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-lg ${v.metodo_pago === 'efectivo' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                        {v.metodo_pago || '—'}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation(); // Crucial: evita que se seleccione la fila al ver el detalle
                          setModalDetalleVenta(v);
                        }}
                        className="bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary px-3 py-1 rounded-full text-xs border border-brand-primary/20 transition-all active:scale-90 font-bold"
                        title="Ver detalle de productos"
                      >
                        {totalItems} {totalItems === 1 ? 'item' : 'items'}
                      </button>
                    </td>
                    <td className="p-3 text-right font-black text-slate-900 dark:text-white text-sm">
                      {formateoPesos(v.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Paginación simple */}
        <div className="mt-6 flex justify-center items-center gap-4">
          <button 
            disabled={pagina === 1}
            onClick={() => setPagina(p => p - 1)}
            className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-sm font-bold text-xs uppercase"
          >
            Anterior
          </button>
          <span className="text-brand-secondary text-sm font-bold">
            Página {pagina} de {totalPaginas}
          </span>
          <button 
            disabled={pagina === totalPaginas}
            onClick={() => setPagina(p => p + 1)}
            className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-sm font-bold text-xs uppercase"
          >
            Siguiente
          </button>
        </div>
      </div>

      {/* Modal de Detalle de Venta */}
      {modalDetalleVenta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white">Detalle de Venta</h2>
                <p className="text-brand-secondary text-sm mt-1">
                  Venta #{modalDetalleVenta.id} - {new Date(modalDetalleVenta.fecha).toLocaleString("es-CL", { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              </div>
              <button onClick={() => setModalDetalleVenta(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4 mb-6">
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <p className="text-brand-secondary text-xs uppercase font-bold">Usuario</p>
                <p className="text-slate-900 dark:text-white font-black text-lg">{normalizarNombre(modalDetalleVenta.Usuario?.nombre_usuario || modalDetalleVenta.usuario?.nombre_usuario)}</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <p className="text-brand-secondary text-xs uppercase font-bold">Monto Total</p>
                <p className="text-brand-accent font-black text-2xl">{formateoPesos(modalDetalleVenta.total)}</p>
              </div>
            </div>

            <h3 className="text-sm uppercase tracking-[0.2em] text-brand-secondary font-bold mb-3">Productos Vendidos:</h3>
            <div className="max-h-60 overflow-y-auto custom-scrollbar rounded-xl border border-slate-100 dark:border-slate-800">
              {modalDetalleVenta.DetalleVentas?.length === 0 ? (
                <p className="p-4 text-slate-500 text-sm italic">No hay productos registrados para esta venta.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(modalDetalleVenta.DetalleVentas || modalDetalleVenta.DetalleVenta || modalDetalleVenta.detalle_ventas || modalDetalleVenta.detalle_venta || []).map((item, index) => (
                    <li key={item.id || index} className="flex justify-between items-center p-4 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
                      <div>
                        <p className="text-slate-900 dark:text-white font-bold">{item.Producto?.nombre_producto || item.producto?.nombre_producto || 'Producto Desconocido'}</p>
                        <p className="text-brand-secondary text-xs mt-0.5">
                          {formateoPesos(item.precio_unitario)} x {item.cantidad}
                        </p>
                      </div>
                      <span className="text-brand-accent font-bold">{formateoPesos(item.precio_unitario * item.cantidad)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              onClick={() => setModalDetalleVenta(null)}
              className="w-full bg-brand-primary hover:bg-blue-600 text-white font-black py-3 rounded-2xl transition-all active:scale-95 mt-6 shadow-lg"
              type="button"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* 🛠️ MODAL DE GESTIÓN DE CARPETAS (La "Tuerca") */}
      {mostrarPanelCategorias && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-2xl">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-black text-slate-900 dark:text-white">Organizar Carpetas</h2>
              <button onClick={() => { setMostrarPanelCategorias(false); setSeleccionadosProd([]); }} className="text-slate-400 hover:text-red-500 text-4xl">×</button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mb-8">
              <input 
                className="flex-1 p-4 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:border-brand-primary font-bold text-slate-900 dark:text-white"
                placeholder="Nombre de la carpeta (ej: Frutos Secos)"
                value={nuevaCatNombre}
                onChange={(e) => setNuevaCatNombre(e.target.value)}
              />
              <button 
                onClick={async () => {
                  if (!nuevaCatNombre || seleccionadosProd.length === 0) return;
                  try {
                    await api.put("/productos/bulk/categoria", { ids: seleccionadosProd, categoria: nuevaCatNombre });
                    refrescarInventario();
                    setSeleccionadosProd([]);
                    setNuevaCatNombre("");
                    setFeedbackExito(true);
                    setTimeout(() => setFeedbackExito(false), 3000);
                  } catch (err) { alert("Error al agrupar productos"); }
                }}
                disabled={seleccionadosProd.length === 0}
                className="bg-brand-primary hover:bg-blue-600 text-white px-8 py-4 rounded-2xl font-black disabled:opacity-30 transition-all active:scale-95"
              >
                Mover {seleccionadosProd.length} items
              </button>
            </div>

            {/* 🌟 Notificación de éxito animada */}
            {feedbackExito && (
              <div className="mb-6 p-4 bg-emerald-500/20 border border-emerald-500 text-emerald-400 rounded-2xl flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-4 duration-300">
                <span className="text-xl">✅</span>
                <span className="font-bold uppercase text-xs tracking-widest">Productos organizados con éxito</span>
              </div>
            )}

            <div className="max-h-[45vh] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-3">Selecciona los productos para agrupar:</p>
              {productosSinCodigo.map(p => (
                <label 
                  key={p.id} 
                  className={`flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    seleccionadosProd.includes(p.id) ? 'bg-teal-50/50 border-brand-primary dark:bg-brand-primary/10' : 'border-slate-50 dark:border-slate-800 hover:border-teal-100'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <input 
                      type="checkbox" 
                      checked={seleccionadosProd.includes(p.id)}
                      onChange={() => {
                        setSeleccionadosProd(prev => seleccionadosProd.includes(p.id) ? prev.filter(i => i !== p.id) : [...prev, p.id]);
                      }}
                      className="w-6 h-6 accent-brand-primary"
                    />
                    <span className="font-bold text-slate-700 dark:text-slate-200">{p.nombre_producto}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-3 py-1 rounded-full font-black uppercase tracking-tighter">
                      {p.categoria || "Sin carpeta"}
                    </span>
                    {p.categoria && (
                      <button 
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          await api.put(`/productos/${p.id}`, { categoria: null });
                          refrescarInventario();
                        }}
                        className="text-red-400 hover:text-red-500 font-bold text-xs underline"
                      >Sacar</button>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}