import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "../services/api";
import { useNavigate } from "react-router-dom";

export default function ReporteBI() {
  const navigate = useNavigate();
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  
  // Filtros de fecha (por defecto hoy)
  const [fechaInicio, setFechaInicio] = useState(new Date().toISOString().split('T')[0]);
  const [fechaFin, setFechaFin] = useState(new Date().toISOString().split('T')[0]);

  // 🆕 Estados de BI: Agrupación y Orden
  const [agrupar, setAgrupar] = useState(false);
  const [ordenQty, setOrdenQty] = useState("desc"); // 'none' | 'asc' | 'desc'

  const cargarVentas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/reporte-detallado", {
        params: { fechaInicio, fechaFin }
      });
      setVentas(res.data);
    } catch (err) {
      console.error("Error al cargar reporte:", err);
    } finally {
      setLoading(false);
    }
  }, [fechaInicio, fechaFin]);

  useEffect(() => {
    cargarVentas();
  }, [cargarVentas]);

  const ventasFiltradas = useMemo(() => {
    if (!busqueda) return ventas;
    return ventas.filter(v => 
      v.nombre_producto.toLowerCase().includes(busqueda.toLowerCase()) ||
      v.codigo?.toLowerCase().includes(busqueda.toLowerCase())
    );
  }, [ventas, busqueda]);

  // 🚀 Lógica de procesamiento de datos: Agrupación y Ordenamiento
  const datosProcesados = useMemo(() => {
    let base = [...ventasFiltradas];

    if (agrupar) {
      const mapa = base.reduce((acc, v) => {
        const key = v.codigo && v.codigo !== 'S/C' ? v.codigo : v.nombre_producto;
        if (!acc[key]) {
          acc[key] = {
            ...v,
            cantidad: 0,
            subtotalAcumulado: 0
          };
        }
        acc[key].cantidad += parseInt(v.cantidad || 0, 10);
        acc[key].subtotalAcumulado += (parseFloat(v.cantidad || 0) * parseFloat(v.precio_unitario || 0));
        return acc;
      }, {});
      base = Object.values(mapa);
    }

    if (ordenQty === "asc") {
      base.sort((a, b) => a.cantidad - b.cantidad);
    } else if (ordenQty === "desc") {
      base.sort((a, b) => b.cantidad - a.cantidad);
    }

    return base;
  }, [ventasFiltradas, agrupar, ordenQty]);

  const totalUnidades = useMemo(() => {
    // Sumamos la cantidad física de cada registro
    return ventasFiltradas.reduce((acc, v) => acc + parseInt(v.cantidad || 0, 10), 0);
  }, [ventasFiltradas]);

  const totalVendido = useMemo(() => {
    return ventasFiltradas.reduce((acc, v) => acc + (parseFloat(v.cantidad || 0) * parseFloat(v.precio_unitario || 0)), 0);
  }, [ventasFiltradas]);

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black italic tracking-tighter text-teal-900">BI / REPORTE DE VENTAS</h1>
            <p className="text-slate-500">Listado detallado de movimientos de inventario.</p>
          </div>
          <button 
            onClick={() => navigate("/historial")}
            className="bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 px-6 py-3 rounded-2xl font-bold transition flex items-center gap-2 shadow-sm active:scale-95"
          >
            ⬅️ Volver
          </button>
        </div>

        {/* Controles de Filtro */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-6 rounded-3xl border border-teal-100 shadow-lg items-end">
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-teal-600 mb-2 font-bold">Desde</label>
            <input 
              type="date" 
              value={fechaInicio} 
              onChange={(e) => { setFechaInicio(e.target.value); }}
              className="w-full bg-gray-50 border border-teal-100 rounded-2xl p-3 outline-none focus:border-teal-500 text-slate-900 font-bold"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-teal-600 mb-2 font-bold">Hasta</label>
            <input 
              type="date" 
              value={fechaFin} 
              onChange={(e) => { setFechaFin(e.target.value); }}
              className="w-full bg-gray-50 border border-teal-100 rounded-2xl p-3 outline-none focus:border-teal-500 text-slate-900 font-bold"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-teal-600 mb-2 font-bold">Filtrar por producto</label>
            <input 
              type="text" 
              placeholder="Ej. Coca Cola o Código..."
              value={busqueda} 
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-gray-50 border border-teal-100 rounded-2xl p-3 outline-none focus:border-teal-500 text-slate-900 font-bold"
            />
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setAgrupar(!agrupar)}
              className={`flex-1 py-3 rounded-2xl font-black text-xs uppercase transition-all ${agrupar ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}
            >
              {agrupar ? "📦 Agrupado" : "📄 Desglosado"}
            </button>
          </div>
        </div>

        {/* Resumen KPI Rápido */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-teal-600 p-6 rounded-3xl shadow-lg shadow-teal-500/20">
                <p className="text-teal-50 text-xs uppercase font-bold tracking-widest mb-1">Monto Total Bruto</p>
                <h2 className="text-4xl font-black text-white">{new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(totalVendido)}</h2>
            </div>
            <div className="bg-white border border-teal-100 p-6 rounded-3xl shadow-md">
                <p className="text-teal-600 text-xs uppercase font-bold tracking-widest mb-1">Unidades Físicas Salientes</p>
                <h2 className="text-4xl font-black text-slate-900">{totalUnidades}</h2>
            </div>
        </div>

        {/* Tabla de Resultados Detallada */}
        <div className="bg-white border border-teal-100 rounded-3xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-teal-50 text-teal-700 text-[10px] font-black uppercase tracking-[0.2em]">
                <tr>
                  {!agrupar && <th className="p-4">Fecha / Hora</th>}
                  <th className="p-4">Producto</th>
                  <th className="p-4 text-center cursor-pointer hover:text-teal-900 transition-colors" onClick={() => setOrdenQty(ordenQty === 'desc' ? 'asc' : 'desc')}>
                    Cant. {ordenQty === 'desc' ? '↓' : '↑'}
                  </th>
                  <th className="p-4">Precio Unit.</th>
                  <th className="p-4">Subtotal</th>
                  {!agrupar && <th className="p-4">Método</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-50">
                {loading ? (
                  <tr><td colSpan="6" className="p-20 text-center animate-pulse text-slate-500">Analizando base de datos...</td></tr>
                ) : datosProcesados.length === 0 ? (
                  <tr><td colSpan="6" className="p-20 text-center text-slate-500 italic">No se encontraron ventas para este rango.</td></tr>
                ) : (
                  datosProcesados.map((v, i) => (
                    <tr key={i} className="hover:bg-teal-50/30 transition-colors">
                      {!agrupar && (
                        <td className="p-4 text-slate-500 text-xs">
                          {v.fecha 
                            ? new Date(v.fecha).toLocaleString("es-CL", { dateStyle: 'short', timeStyle: 'short' }) 
                            : 'S/F'}
                        </td>
                      )}
                      <td className="p-4 font-bold">
                        <span className="text-slate-800">{v.nombre_producto}</span>
                        <span className="block text-[10px] text-slate-500 font-normal uppercase">{v.codigo}</span>
                      </td>
                      <td className="p-4 text-emerald-400 font-black text-center text-lg">{v.cantidad}</td>
                      <td className="p-4 text-slate-400">${Number(v.precio_unitario).toLocaleString("es-CL")}</td>
                      <td className="p-4 font-black text-teal-600">
                        ${(v.subtotalAcumulado || (v.cantidad * v.precio_unitario)).toLocaleString("es-CL")}
                      </td>
                      {!agrupar && (
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-full text-[9px] uppercase font-black border ${
                            String(v.metodo_pago || '').toLowerCase() === 'efectivo' 
                              ? 'bg-orange-100 text-orange-700 border-orange-200' 
                              : (v.metodo_pago ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-gray-100 text-gray-500 border-gray-200')
                          }`}>
                            {v.metodo_pago || '—'}
                          </span>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}