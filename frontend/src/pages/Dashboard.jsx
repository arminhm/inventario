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

const colorTopProducto = (index) =>
  `hsl(${(index * 137.508) % 360} 65% ${index % 2 === 0 ? 45 : 55}%)`;

const crearPathTorta = (inicio, fin) => {
  const amplitud = fin - inicio;
  if (amplitud >= 359.999) {
    return "M 100 5 A 95 95 0 1 1 100 195 A 95 95 0 1 1 100 5 Z";
  }

  const inicioRad = ((inicio - 90) * Math.PI) / 180;
  const finRad = ((fin - 90) * Math.PI) / 180;
  const x1 = (100 + 95 * Math.cos(inicioRad)).toFixed(3);
  const y1 = (100 + 95 * Math.sin(inicioRad)).toFixed(3);
  const x2 = (100 + 95 * Math.cos(finRad)).toFixed(3);
  const y2 = (100 + 95 * Math.sin(finRad)).toFixed(3);
  const arcoGrande = amplitud > 180 ? 1 : 0;

  return `M 100 100 L ${x1} ${y1} A 95 95 0 ${arcoGrande} 1 ${x2} ${y2} Z`;
};

export default function Dashboard({ onLogout, children }) {
  const navigate = useNavigate();
  const [ventasDetalladas, setVentasDetalladas] = useState([]);
  const [limiteTop, setLimiteTop] = useState(5);
  const [segmentoActivoNombre, setSegmentoActivoNombre] = useState(null);
  // 🆕 Selector de rango de fechas (por defecto hoy)
  const [fechaInicio, setFechaInicio] = useState(formatLocalDateKey(new Date()));
  const [fechaFin, setFechaFin] = useState(formatLocalDateKey(new Date()));
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const obtenerEstadisticas = async () => {
      setCargando(true);

      try {
        const res = await api.get("/reporte-detallado", { 
          params: { fechaInicio, fechaFin } 
        });
        setVentasDetalladas(res.data || []);
      } catch (err) {
        console.error("Error al cargar estadísticas:", err);
      } finally {
        setCargando(false);
      }
    };

    obtenerEstadisticas();
  }, [fechaInicio, fechaFin]);

  const { totalesGlobales, topProductos } = useMemo(() => {
    const totales = {
      total: 0,
      efectivo: 0,
      debito: 0,
      cantEfectivo: 0,
      cantDebito: 0,
      gananciaBruta: 0,
      margenPromedio: null,
    };
    const productos = new Map();
    const margenesPorProducto = new Map();

    ventasDetalladas.forEach((venta) => {
      const cantidad = Number(venta.cantidad) || 0;
      const precioVenta = Number(venta.precio_unitario) || 0;
      const precioCompra = Number(venta.precio_compra) || 0;
      const monto = cantidad * precioVenta;
      const metodo = String(venta.metodo_pago || "efectivo").toLowerCase();
      const nombre = venta.nombre_producto || "Producto Desconocido";

      totales.total += monto;
      if (metodo === "debito") {
        totales.debito += monto;
        totales.cantDebito += cantidad;
      } else {
        totales.efectivo += monto;
        totales.cantEfectivo += cantidad;
      }

      const modoVenta = String(venta.modo_venta || "").trim().toLowerCase();
      if (modoVenta !== "monto" && precioCompra > 0 && precioVenta > 0) {
        const claveProducto = venta.id_producto || venta.codigo || nombre;
        const margenProducto = margenesPorProducto.get(claveProducto) || { ventas: 0, costos: 0 };
        margenProducto.ventas += monto;
        margenProducto.costos += cantidad * precioCompra;
        margenesPorProducto.set(claveProducto, margenProducto);
        totales.gananciaBruta += cantidad * (precioVenta - precioCompra);
      }

      const producto = productos.get(nombre) || { nombre, monto: 0 };
      producto.monto += monto;
      productos.set(nombre, producto);
    });

    const porcentajesMargen = Array.from(margenesPorProducto.values())
      .map(({ ventas, costos }) => ((ventas - costos) / ventas) * 100)
      .filter((porcentaje) => porcentaje >= 5);
    if (margenesPorProducto.size === 0) {
      totales.gananciaBruta = null;
    }
    if (porcentajesMargen.length > 0) {
      totales.margenPromedio = porcentajesMargen.reduce((total, porcentaje) => total + porcentaje, 0) / porcentajesMargen.length;
    }

    const top = Array.from(productos.values())
      .sort((a, b) => b.monto - a.monto)
      .slice(0, limiteTop);

    return { totalesGlobales: totales, topProductos: top };
  }, [ventasDetalladas, limiteTop]);

  const maximoMontoTop = Math.max(...topProductos.map((producto) => producto.monto), 1);
  const totalMontoTop = topProductos.reduce((total, producto) => total + producto.monto, 0);
  const porcentajeTopDelPeriodo = totalesGlobales.total > 0
    ? (totalMontoTop / totalesGlobales.total) * 100
    : 0;
  const etiquetaTotalPeriodo = fechaInicio && fechaInicio === fechaFin
    ? "del total del día completo"
    : "del total del período completo";
  let anguloActual = 0;
  const segmentosTorta = topProductos.map((producto, index) => {
    const porcentaje = totalMontoTop > 0 ? (producto.monto / totalMontoTop) * 100 : 0;
    const inicio = anguloActual;
    const fin = index === topProductos.length - 1 ? 360 : inicio + (porcentaje / 100) * 360;
    anguloActual = fin;
    return {
      ...producto,
      porcentaje,
      inicio,
      fin,
      color: colorTopProducto(index),
      path: crearPathTorta(inicio, fin),
    };
  });
  const segmentoActivo = segmentosTorta.find((segmento) => segmento.nombre === segmentoActivoNombre);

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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">

          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-teal-100 dark:border-slate-800 shadow-soft">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">📊 Venta Total</p>
            <h4 className="text-2xl font-black text-teal-600">
              {totalesGlobales.total.toLocaleString("es-CL", { style: 'currency', currency: 'CLP', minimumFractionDigits: 0 })}
            </h4>
          </div>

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
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">📈 Ganancia Bruta</p>
            <h4 className="text-2xl font-black text-violet-600">
              {totalesGlobales.gananciaBruta === null
                ? "—"
                : totalesGlobales.gananciaBruta.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 })}
            </h4>
            <p className="mt-1 text-[10px] text-slate-400">Excluye productos por monto y sin costo registrado.</p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-teal-100 dark:border-slate-800 shadow-soft">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">📊 Margen Promedio</p>
            <h4 className="text-2xl font-black text-amber-600">
              {totalesGlobales.margenPromedio === null
                ? "—"
                : `${totalesGlobales.margenPromedio.toFixed(1)}%`}
            </h4>
            <p className="mt-1 text-[10px] text-slate-400">Excluye productos por monto, sin costo y márgenes menores al 5%.</p>
          </div>

        </div>

        {/* TOP DE PRODUCTOS POR VENTAS */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-teal-100 dark:border-slate-800 shadow-soft">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h3 className="text-lg font-black text-teal-900 dark:text-white uppercase tracking-tight">
              🏆 Productos con mayor monto vendido
            </h3>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              Mostrar
              <select
                value={limiteTop}
                onChange={(e) => setLimiteTop(Number(e.target.value))}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
              >
                <option value={3}>Top 3</option>
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={15}>Top 15</option>
                <option value={30}>Top 30</option>
                <option value={50}>Top 50</option>
                <option value={100}>Top 100</option>
              </select>
            </label>
          </div>

          {cargando ? (
            <div className="h-48 flex items-center justify-center text-slate-400 animate-pulse">Cargando gráfico...</div>
          ) : topProductos.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-slate-400 italic">Sin ventas para este período</div>
          ) : (
            <>
              <div className="mb-8">
                <h4 className="text-base font-black text-teal-900 dark:text-white uppercase tracking-tight">
                  Participación dentro del Top {limiteTop}
                </h4>
                <p className="mt-1 mb-5 text-sm text-slate-500 dark:text-slate-400">
                  Pasa el cursor por una porción para ver el monto y su porcentaje dentro del Top.
                </p>
                {totalMontoTop === 0 ? (
                  <div className="h-40 flex items-center justify-center text-slate-400 italic">
                    Sin montos para representar en la torta
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(240px,320px)_1fr] items-center gap-8">
                    <svg
                      viewBox="0 0 200 200"
                      role="group"
                      aria-label={`Gráfico de torta con la participación de los productos del Top ${limiteTop}`}
                      className="mx-auto w-64 h-64 sm:w-72 sm:h-72 drop-shadow-lg"
                    >
                      {segmentosTorta.map((segmento) => (
                        <path
                          key={segmento.nombre}
                          d={segmento.path}
                          fill={segmento.color}
                          stroke="white"
                          strokeWidth="1.5"
                          className={`cursor-pointer transition-all duration-200 hover:brightness-110 ${
                            segmentoActivoNombre === segmento.nombre ? "brightness-110" : ""
                          }`}
                          tabIndex={segmento.porcentaje > 0 ? 0 : -1}
                          role="button"
                          aria-label={`${segmento.nombre}: ${segmento.porcentaje.toFixed(1)}%, ${segmento.monto.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 })}`}
                          onMouseEnter={() => setSegmentoActivoNombre(segmento.nombre)}
                          onMouseLeave={() => setSegmentoActivoNombre(null)}
                          onFocus={() => setSegmentoActivoNombre(segmento.nombre)}
                          onBlur={() => setSegmentoActivoNombre(null)}
                        />
                      ))}
                    </svg>

                    <div className="space-y-5">
                      <div
                        aria-live="polite"
                        className="min-h-[112px] rounded-2xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-5 flex flex-col justify-center"
                      >
                        {segmentoActivo ? (
                          <>
                            <span className="text-xs font-black uppercase tracking-widest text-slate-400">
                              {segmentoActivo.nombre}
                            </span>
                            <span className="mt-1 text-2xl font-black text-teal-700 dark:text-teal-400">
                              {segmentoActivo.porcentaje.toFixed(1)}%
                            </span>
                            <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                              {segmentoActivo.monto.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 })}
                            </span>
                          </>
                        ) : (
                          <span className="text-sm text-slate-500 dark:text-slate-400">
                            Selecciona una porción del gráfico para ver su detalle.
                          </span>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-2">
                        {segmentosTorta.map((segmento) => (
                          <button
                            key={segmento.nombre}
                            type="button"
                            onMouseEnter={() => setSegmentoActivoNombre(segmento.nombre)}
                            onMouseLeave={() => setSegmentoActivoNombre(null)}
                            onFocus={() => setSegmentoActivoNombre(segmento.nombre)}
                            onBlur={() => setSegmentoActivoNombre(null)}
                            className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                          >
                            <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                              <span className="w-3 h-3 shrink-0 rounded-full" style={{ backgroundColor: segmento.color }} />
                              <span className="truncate">{segmento.nombre}</span>
                            </span>
                            <span className="shrink-0 font-black text-slate-500 dark:text-slate-400">
                              {segmento.porcentaje.toFixed(1)}%
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-6">
                <div className="mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <h4 className="text-base font-black text-teal-900 dark:text-white uppercase tracking-tight">
                    Ranking por monto vendido
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800 px-4 py-3">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Monto total Top {limiteTop}
                      </p>
                      <p className="mt-1 font-black text-teal-700 dark:text-teal-400">
                        {totalMontoTop.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 })}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800 px-4 py-3">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        {etiquetaTotalPeriodo}
                      </p>
                      <p className="mt-1 font-black text-teal-700 dark:text-teal-400">
                        {porcentajeTopDelPeriodo.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-5">
                  {topProductos.map((producto, index) => {
                    const porcentaje = totalesGlobales.total > 0
                      ? (producto.monto / totalesGlobales.total) * 100
                      : 0;

                    return (
                      <div key={producto.nombre} className="space-y-2">
                        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                          <span className="font-bold text-slate-700 dark:text-slate-200">{index + 1}. {producto.nombre}</span>
                          <span className="font-black text-brand-blue-pastel">
                            {producto.monto.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 })}
                            <span className="ml-2 text-xs text-slate-400">{porcentaje.toFixed(1)}% del total del período</span>
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
                          <div
                            className="bg-brand-blue-pastel h-full rounded-full transition-all duration-700"
                            style={{ width: `${(producto.monto / maximoMontoTop) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {children}
      </div>
    </div>
  );
}