import { useEffect, useState, useMemo } from "react";
import { api } from "../services/api";
import { useNavigate } from "react-router-dom";

const formatLocalDateKey = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function Dashboard({ onLogout, children }) {
  const navigate = useNavigate();
  const [datosVentas, setDatosVentas] = useState([]);
  const [topProductos, setTopProductos] = useState([]);
  // 🆕 Selector de rango de fechas (por defecto hoy)
  const [fechaInicio, setFechaInicio] = useState(new Date().toISOString().split('T')[0]);
  const [fechaFin, setFechaFin] = useState(new Date().toISOString().split('T')[0]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const obtenerEstadisticas = async () => {
      setCargando(true);

      try {
        // 🚀 Usamos el endpoint detallado para tener acceso a los costos de compra
        const res = await api.get("/reporte-detallado", { 
          params: { fechaInicio, fechaFin } 
        });
        
        const ventas = res.data || [];
        const mapaDias = {};
        const mapaProductos = {};

        // Generar rango de días para el mapa
        const d_inicio = new Date(fechaInicio + 'T12:00:00');
        const d_fin = new Date(fechaFin + 'T12:00:00');
        const diffTime = Math.abs(d_fin - d_inicio);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

        for (let i = 0; i < diffDays; i++) {
          const d = new Date(d_inicio);
          d.setDate(d.getDate() + i);
          mapaDias[formatLocalDateKey(d)] = { debito: 0, efectivo: 0, total: 0, cantDebito: 0, cantEfectivo: 0 };
        }

        // Procesar totales por día y acumular ventas por producto
        ventas.forEach(v => {
          const d = new Date(v.fecha);
          const fecha = formatLocalDateKey(d);
          const montoVenta = parseFloat(v.cantidad) * parseFloat(v.precio_unitario);
          const cant = parseInt(v.cantidad || 0, 10);

          if (mapaDias[fecha] !== undefined) {
            const metodo = String(v.metodo_pago || 'efectivo').toLowerCase();
            if (metodo === 'debito') {
              mapaDias[fecha].debito += montoVenta;
              mapaDias[fecha].cantDebito += cant;
            } else {
              mapaDias[fecha].efectivo += montoVenta;
              mapaDias[fecha].cantEfectivo += cant;
            }
            mapaDias[fecha].total += montoVenta;
          }

          const nombre = v.nombre_producto || "Producto Desconocido";
          mapaProductos[nombre] = (mapaProductos[nombre] || 0) + Number(v.cantidad);
        });

        const datosBarras = Object.keys(mapaDias).map(fecha => ({
          fecha,
          label: new Date(fecha + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric' }),
          total: mapaDias[fecha].total,
          efectivo: mapaDias[fecha].efectivo,
          debito: mapaDias[fecha].debito,
          cantEfectivo: mapaDias[fecha].cantEfectivo,
          cantDebito: mapaDias[fecha].cantDebito
        }));

        const top = Object.entries(mapaProductos)
          .map(([nombre, cantidad]) => ({ nombre, cantidad }))
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 30); // 🏆 Ahora Top 30

        setDatosVentas(datosBarras);
        setTopProductos(top);
      } catch (err) {
        console.error("Error al cargar estadísticas:", err);
      } finally {
        setCargando(false);
      }
    };

    obtenerEstadisticas();
  }, [fechaInicio, fechaFin]);

  // 🚀 Cálculo de totales globales para las tarjetas KPI
  const totalesGlobales = useMemo(() => {
    return datosVentas.reduce((acc, dia) => ({
      total: acc.total + dia.total,
      efectivo: acc.efectivo + dia.efectivo,
      debito: acc.debito + dia.debito,
      cantEfectivo: acc.cantEfectivo + (dia.cantEfectivo || 0),
      cantDebito: acc.cantDebito + (dia.cantDebito || 0),
    }), { total: 0, efectivo: 0, debito: 0, cantEfectivo: 0, cantDebito: 0 });
  }, [datosVentas]);

  const maximoVenta = Math.max(...datosVentas.map(d => d.total), 1);
  const maximoCantidadTop = Math.max(...topProductos.map(p => p.cantidad), 1);

  return (
    <div className="min-h-screen bg-brand-light dark:bg-slate-950 text-slate-900 dark:text-white transition-colors duration-300">
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        
        {/* 🛠️ NAVEGACIÓN Y FILTROS */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="w-full sm:w-auto">
            <button 
              onClick={() => navigate("/historial")}
              className="bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 px-6 py-3 rounded-2xl font-bold transition flex items-center gap-2 shadow-sm text-sm active:scale-95"
            >
              ⬅️ Volver
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-teal-100 dark:border-slate-800 shadow-soft flex flex-wrap gap-4 items-center">
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-black uppercase text-slate-400">Desde</label>
              <input 
                type="date" 
                value={fechaInicio} 
                onChange={(e) => setFechaInicio(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-xs font-bold p-2 focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-black uppercase text-slate-400">Hasta</label>
              <input 
                type="date" 
                value={fechaFin} 
                onChange={(e) => setFechaFin(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-xs font-bold p-2 focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* 🚀 TARJETAS DE TOTALES KPI */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-teal-100 dark:border-slate-800 shadow-soft">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">💵 Total Efectivo</p>
            <div className="flex items-baseline gap-2">
              <h4 className="text-2xl font-black text-emerald-500">
                {totalesGlobales.efectivo.toLocaleString("es-CL", { style: 'currency', currency: 'CLP', minimumFractionDigits: 0 })}
              </h4>
              <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                {totalesGlobales.cantEfectivo} un.
              </span>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-teal-100 dark:border-slate-800 shadow-soft">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">💳 Total Débito</p>
            <div className="flex items-baseline gap-2">
              <h4 className="text-2xl font-black text-blue-500">
                {totalesGlobales.debito.toLocaleString("es-CL", { style: 'currency', currency: 'CLP', minimumFractionDigits: 0 })}
              </h4>
              <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                {totalesGlobales.cantDebito} un.
              </span>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-teal-100 dark:border-slate-800 shadow-soft">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">📊 Venta Total</p>
            <h4 className="text-2xl font-black text-teal-600">
              {totalesGlobales.total.toLocaleString("es-CL", { style: 'currency', currency: 'CLP', minimumFractionDigits: 0 })}
            </h4>
          </div>
        </div>

        {/* GRÁFICOS Y TOP 30 */}
        <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6">
          <div className="space-y-6">
            {/* 📊 GRÁFICO DE BARRAS DE FLUJO */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-teal-100 dark:border-slate-800 shadow-soft">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-black text-teal-900 dark:text-white uppercase tracking-tight">
                    📈 Flujo de Ingresos Diarios
                </h3>
                <div className="flex gap-3">
                  <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase"><div className="w-2 h-2 bg-emerald-500 rounded-full"/> Efectivo</span>
                  <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase"><div className="w-2 h-2 bg-blue-500 rounded-full"/> Débito</span>
                </div>
              </div>
              
              {cargando ? (
                <div className="h-48 flex items-center justify-center text-slate-400 animate-pulse">Cargando gráfico...</div>
              ) : (
                <div className="flex items-end justify-between h-56 gap-2 px-2">
                  {datosVentas.map((dia) => (
                    <div key={dia.fecha} className="flex-1 flex flex-col items-center gap-3 h-full justify-end group">
                      <div className="relative w-full flex justify-center items-end h-full">
                        <div className="absolute -top-24 bg-teal-900 text-white text-[9px] p-3 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10 shadow-xl border border-teal-700">
                          <p className="text-emerald-300 mb-1">💵 Efectivo: {dia.efectivo.toLocaleString("es-CL", { style: 'currency', currency: 'CLP' })}</p>
                          <p className="text-blue-300 mb-1">💳 Débito: {dia.debito.toLocaleString("es-CL", { style: 'currency', currency: 'CLP' })}</p>
                          <div className="h-px bg-teal-700 my-1" />
                          <p className="font-black text-xs">Total: {dia.total.toLocaleString("es-CL", { style: 'currency', currency: 'CLP' })}</p>
                        </div>
                        <div className="w-full max-w-[32px] flex flex-col justify-end transition-all duration-700 ease-out group-hover:brightness-110 shadow-sm" style={{ height: `${Math.max((dia.total / maximoVenta) * 100, 2)}%` }}>
                          <div 
                            className="bg-emerald-500 w-full rounded-t-lg transition-all" 
                            style={{ height: `${dia.total > 0 ? (dia.efectivo / dia.total) * 100 : 0}%` }}
                          />
                          <div 
                            className="bg-blue-500 w-full transition-all" 
                            style={{ height: `${dia.total > 0 ? (dia.debito / dia.total) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter text-center">{dia.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 📊 GRÁFICO DE PROPORCIÓN */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-teal-100 dark:border-slate-800 shadow-soft">
              <h3 className="text-lg font-black text-teal-900 dark:text-white uppercase tracking-tight mb-6">📊 Proporción de Pago</h3>
              {totalesGlobales.total === 0 ? (
                <div className="h-20 flex items-center justify-center text-slate-400 italic">Sin datos</div>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-between text-xs font-black uppercase">
                    <span className="text-emerald-500">💵 {((totalesGlobales.efectivo / totalesGlobales.total) * 100).toFixed(1)}%</span>
                    <span className="text-blue-500">💳 {((totalesGlobales.debito / totalesGlobales.total) * 100).toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-10 bg-slate-100 dark:bg-slate-800 rounded-2xl overflow-hidden flex shadow-inner border dark:border-slate-700">
                    <div className="bg-emerald-500 h-full transition-all duration-1000 flex items-center justify-center text-[10px] text-white font-black" style={{ width: `${(totalesGlobales.efectivo / totalesGlobales.total) * 100}%` }}>
                      {totalesGlobales.efectivo > 0 && `${((totalesGlobales.efectivo / totalesGlobales.total) * 100).toFixed(0)}%`}
                    </div>
                    <div className="bg-blue-500 h-full transition-all duration-1000 flex items-center justify-center text-[10px] text-white font-black" style={{ width: `${(totalesGlobales.debito / totalesGlobales.total) * 100}%` }}>
                      {totalesGlobales.debito > 0 && `${((totalesGlobales.debito / totalesGlobales.total) * 100).toFixed(0)}%`}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 🏆 TOP 30 PRODUCTOS */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-teal-100 dark:border-slate-800 shadow-soft">
            <h3 className="text-lg font-black text-teal-900 dark:text-white uppercase tracking-tight mb-6">🏆 Top 30 Productos</h3>
            {cargando ? (
              <div className="space-y-4">
                {[1,2,3,4,5,6].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />)}
              </div>
            ) : topProductos.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 italic">Sin datos</div>
            ) : (
              <div className="space-y-5 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {topProductos.map((prod, index) => (
                  <div key={prod.nombre} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-bold text-slate-700 dark:text-slate-200 truncate pr-4">{index + 1}. {prod.nombre}</span>
                      <span className="font-black text-brand-blue-pastel shrink-0">{prod.cantidad} un.</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-brand-blue-pastel h-full transition-all duration-1000" style={{ width: `${(prod.cantidad / maximoCantidadTop) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}