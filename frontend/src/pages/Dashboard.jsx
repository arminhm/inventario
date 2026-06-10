import { useEffect, useState } from "react";
import { api } from "../services/api";

const formatLocalDateKey = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function Dashboard({ onLogout, children }) {
  const [datosVentas, setDatosVentas] = useState([]);
  const [topProductos, setTopProductos] = useState([]);
  const [rangoDias, setRangoDias] = useState(7);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const obtenerEstadisticas = async () => {
      setCargando(true);
      const hoy = new Date();
      const inicio = new Date();
      inicio.setDate(hoy.getDate() - (rangoDias - 1));

      const fechaInicio = formatLocalDateKey(inicio);
      const fechaFin = formatLocalDateKey(hoy);

      try {
        const res = await api.get("/ventas", { 
          params: { fechaInicio, fechaFin, limit: 2000 } 
        });
        
        const ventas = res.data.ventas || [];
        const mapaDias = {};
        const mapaProductos = {};

        // Inicializar mapa de días
        for (let i = 0; i < rangoDias; i++) {
          const d = new Date(inicio);
          d.setDate(d.getDate() + i);
          mapaDias[formatLocalDateKey(d)] = 0;
        }

        // Procesar totales por día y acumular ventas por producto
        ventas.forEach(v => {
          const d = new Date(v.fecha);
          const fecha = formatLocalDateKey(d);
          if (mapaDias[fecha] !== undefined) {
            mapaDias[fecha] += parseFloat(v.total);
          }

          const detalles = v.DetalleVentas || v.DetalleVenta || v.detalle_ventas || v.detalle_venta || [];
          detalles.forEach(d => {
            const nombre = d.Producto?.nombre_producto || "Producto Desconocido";
            mapaProductos[nombre] = (mapaProductos[nombre] || 0) + Number(d.cantidad);
          });
        });

        const datosBarras = Object.keys(mapaDias).map(fecha => ({
          fecha,
          label: new Date(fecha + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric' }),
          total: mapaDias[fecha]
        }));

        const top = Object.entries(mapaProductos)
          .map(([nombre, cantidad]) => ({ nombre, cantidad }))
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 15);

        setDatosVentas(datosBarras);
        setTopProductos(top);
      } catch (err) {
        console.error("Error al cargar estadísticas:", err);
      } finally {
        setCargando(false);
      }
    };

    obtenerEstadisticas();
  }, [rangoDias]);

  const maximoVenta = Math.max(...datosVentas.map(d => d.total), 1);
  const maximoCantidadTop = Math.max(...topProductos.map(p => p.cantidad), 1);

  return (
    <div className="min-h-screen bg-brand-light dark:bg-gray-900 text-slate-900 dark:text-white transition-colors duration-300">

      {/*  CONTENIDO */}
      <div className="p-6 bg-brand-light dark:bg-gray-900 min-h-[calc(100vh-73px)]">
        
        <div className="max-w-7xl mx-auto space-y-6">
          
          {/* 🛠️ FILTROS DE TIEMPO */}
          <div className="flex justify-end">
            <div className="bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-teal-100 dark:border-slate-700 shadow-soft flex gap-1">
              {[1, 2, 7, 15, 30].map((d) => (
                <button
                  key={d}
                  onClick={() => setRangoDias(d)}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${rangoDias === d ? 'bg-brand-blue-pastel text-white shadow-md' : 'text-slate-400 hover:bg-teal-50 dark:hover:bg-slate-700'}`}
                >
                  {d === 1 ? 'Hoy' : `${d} días`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6">
            {/* 📊 GRÁFICO DE BARRAS */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-[2.5rem] border border-teal-100 dark:border-slate-700 shadow-soft">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-teal-900 dark:text-white uppercase tracking-tight">
                  📈 Flujo de Ingresos
              </h3>
              <span className="text-[10px] font-black bg-teal-50 text-teal-600 px-3 py-1 rounded-full uppercase">
                  Monto Total
              </span>
            </div>

            {cargando ? (
              <div className="h-48 flex items-center justify-center text-slate-400 animate-pulse"> Cargando gráfico... </div>
            ) : (
              <div className="flex items-end justify-between h-56 gap-2 px-2">
                {datosVentas.map((dia, idx) => (
                  <div key={dia.fecha} className="flex-1 flex flex-col items-center gap-3 h-full justify-end group">
                    <div className="relative w-full flex justify-center items-end h-full">
                      {/* Tooltip con el monto */}
                      <div className="absolute -top-8 bg-teal-900 text-white text-[10px] font-bold py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                        ${dia.total.toLocaleString("es-CL")}
                      </div>
                      {/* Barra */}
                      <div 
                        className="w-full max-w-[40px] bg-brand-blue-pastel rounded-t-xl transition-all duration-700 ease-out group-hover:brightness-110 shadow-sm"
                        style={{ height: `${Math.max((dia.total / maximoVenta) * 100, 5)}%` }}
                      />
                    </div>
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter text-center">
                      {dia.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
            </div>

            {/* 🏆 TOP PRODUCTOS */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-[2.5rem] border border-teal-100 dark:border-slate-700 shadow-soft">
              <h3 className="text-lg font-black text-teal-900 dark:text-white uppercase tracking-tight mb-6">
                🏆 Top 15 Productos
              </h3>
              
              {cargando ? (
                <div className="space-y-4">
                  {[1,2,3,4,5,6,7,8].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-slate-700 rounded-xl animate-pulse" />)}
                </div>
              ) : topProductos.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-slate-400 italic text-sm">Sin datos en este rango</div>
              ) : (
                <div className="space-y-5">
                  {topProductos.map((prod, index) => (
                    <div key={prod.nombre} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-slate-700 dark:text-slate-200 truncate pr-4">{index + 1}. {prod.nombre}</span>
                        <span className="font-black text-brand-blue-pastel shrink-0">{prod.cantidad} un.</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-brand-blue-pastel h-full transition-all duration-1000 ease-out" 
                          style={{ width: `${(prod.cantidad / maximoCantidadTop) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {children}
      </div>

    </div>
  );
}