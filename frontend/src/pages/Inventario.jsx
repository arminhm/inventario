import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import { useInventario } from "../context/InventarioContext";
import { useCarrito } from "../context/CarritoContext";

export default function Inventario() {
  const { productos, refrescarInventario } = useInventario();
  const { agregarAlCarrito } = useCarrito();

  const [modo, setModo] = useState("nombre");
  const [term, setTerm] = useState("");
  const [ordenStock, setOrdenStock] = useState(null); // null | 'asc' | 'desc'
  const [seleccionado, setSeleccionado] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [mensaje, setMensaje] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCrearNuevo, setShowCrearNuevo] = useState(false);
  const [codigoExistente, setCodigoExistente] = useState(null);

  const [isEditingNombre, setIsEditingNombre] = useState(false);

  const [nuevoProductoForm, setNuevoProductoForm] = useState({
    codigo: "",
    nombre_producto: "",
    precio: "",
    porcentaje: "",
    modo_venta: "unidad",
    es_sin_codigo: false,
    cantidad: "",
    precio_compra: "",
    lugar_compra: "",
    fecha_compra: new Date().toISOString().split("T")[0],
  });

  const [editForm, setEditForm] = useState({
    nombre_producto: "",
    precio: "",
    porcentaje: "",
  });

  const [compraForm, setCompraForm] = useState({
    cantidad: "",
    precio_compra: "",
    lugar_compra: "",
    fecha_compra: "",
  });

  useEffect(() => {
    refrescarInventario();
  }, [refrescarInventario]);

  // Verificar si el código ya existe cuando cambia en el formulario de crear
  useEffect(() => {
    if (nuevoProductoForm.codigo.trim() && !nuevoProductoForm.es_sin_codigo) {
      const existe = productos.find((p) => p.codigo?.toLowerCase() === nuevoProductoForm.codigo.toLowerCase());
      setCodigoExistente(existe || null);
    } else {
      setCodigoExistente(null);
    }
  }, [nuevoProductoForm.codigo, nuevoProductoForm.es_sin_codigo, productos]);

  const syncEditForm = (campo, valor) => {
    const compra = parseFloat(seleccionado?.precio_compra) || 0;
    let updates = { [campo]: valor };

    if (campo === "precio") {
      const venta = parseFloat(valor) || 0;
      if (compra > 0) updates.porcentaje = (((venta - compra) / compra) * 100).toFixed(1);
    } else if (campo === "porcentaje") {
      const perc = parseFloat(valor) || 0;
      if (compra > 0) updates.precio = Math.round(compra * (1 + perc / 100)).toString();
    }
    setEditForm(prev => ({ ...prev, ...updates }));
  };

  const syncNuevoForm = (campo, valor) => {
    let updates = { [campo]: valor };
    const compra = parseFloat(campo === "precio_compra" ? valor : nuevoProductoForm.precio_compra) || 0;
    const venta = parseFloat(campo === "precio" ? valor : nuevoProductoForm.precio) || 0;
    const perc = parseFloat(campo === "porcentaje" ? valor : nuevoProductoForm.porcentaje) || 0;

    if (campo === "precio" || campo === "precio_compra") {
      if (compra > 0) updates.porcentaje = (((venta - compra) / compra) * 100).toFixed(1);
    } else if (campo === "porcentaje") {
      if (compra > 0) updates.precio = Math.round(compra * (1 + perc / 100)).toString();
    }
    setNuevoProductoForm(prev => ({ ...prev, ...updates }));
  };

  useEffect(() => {
    if (!seleccionado) {
      setHistorial([]);
      return;
    }

    const compra = parseFloat(seleccionado.precio_compra) || 0;
    const venta = parseFloat(seleccionado.precio) || 0;
    let perc = "";
    if (compra > 0) perc = (((venta - compra) / compra) * 100).toFixed(1);

    setEditForm({
      nombre_producto: seleccionado.nombre_producto || "",
      precio: seleccionado.precio?.toString() || "",
      porcentaje: perc,
    });
    setCompraForm({
      cantidad: "",
      precio_compra: seleccionado.precio_compra?.toString() || "",
      lugar_compra: seleccionado.lugar_compra || "",
      // Inicializar la fecha de compra con la fecha actual para nuevas entradas
      fecha_compra: new Date().toISOString().split("T")[0],
    });
    cargarHistorial(seleccionado.id);
  }, [seleccionado]);
  useEffect(() => { setIsEditingNombre(false); }, [seleccionado]);

  const productosFiltrados = useMemo(() => {
    const q = term.trim().toLowerCase();
    let base = q 
      ? productos.filter((p) => 
          modo === "codigo" 
            ? p.codigo?.toLowerCase().includes(q) 
            : p.nombre_producto?.toLowerCase().includes(q)
        )
      : [...productos];

    if (ordenStock === "desc") {
      base.sort((a, b) => b.cantidad - a.cantidad);
    } else if (ordenStock === "asc") {
      base.sort((a, b) => a.cantidad - b.cantidad);
    }

    return base;
  }, [productos, term, modo, ordenStock]);

  const proveedores = useMemo(() => {
    return [...new Set(productos.map((p) => p.lugar_compra).filter(Boolean))];
  }, [productos]);

  const cargarHistorial = async (id) => {
    try {
      const res = await api.get(`/productos/${id}/compras`);
      setHistorial(res.data);
    } catch (err) {
      setHistorial([]);
    }
  };

  const handleSeleccionar = (producto) => {
    setSeleccionado(producto);
    setMensaje("");
  };

  const handleActualizarProducto = async () => {
    if (!seleccionado) return;
    setLoading(true);

    try {
      await api.put(`/productos/${seleccionado.id}`, {
        nombre_producto: editForm.nombre_producto,
        precio: parseFloat(editForm.precio) || 0,
      });

      await refrescarInventario();
      setMensaje("Producto actualizado correctamente");
      setSeleccionado((prev) => ({
        ...prev,
        nombre_producto: editForm.nombre_producto,
        precio: parseFloat(editForm.precio) || prev.precio,
      }));
      setIsEditingNombre(false); // Desactivar edición de nombre
    } catch (err) {
      setMensaje("Error al actualizar producto");
    } finally {
      setLoading(false);
    }
  };

  const handleRegistrarCompra = async () => {
    if (!seleccionado) return;
    if (!compraForm.cantidad || Number(compraForm.cantidad) <= 0) {
      setMensaje("Ingresa una cantidad válida para la compra");
      return;
    }
    if (!compraForm.precio_compra || Number(compraForm.precio_compra) <= 0) {
      setMensaje("Ingresa un precio de compra válido");
      return;
    }
    setLoading(true);
    try {
      await api.post(`/productos/${seleccionado.id}/compras`, {
        cantidad: Number(compraForm.cantidad),
        precio_compra: Number(compraForm.precio_compra),
        lugar_compra: compraForm.lugar_compra || null,
        fecha_compra: compraForm.fecha_compra || new Date().toISOString().split("T")[0],
      });

      await refrescarInventario();
      await cargarHistorial(seleccionado.id);
      setMensaje("Compra registrada y stock actualizado");
    } catch (err) {
      setMensaje("Error al registrar compra");
    } finally {
      setLoading(false);
    }
  };

  const handleAjustarStock = async (producto, cantidadAgregar) => {
    const nuevoStock = producto.cantidad + cantidadAgregar;

    setLoading(true);
    try {
      await api.put(`/productos/${producto.id}`, {
        cantidad: nuevoStock,
      });
      await refrescarInventario();
      setMensaje("Stock actualizado");
    } catch (err) {
      setMensaje("Error al actualizar stock");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light dark:bg-slate-950 text-slate-900 dark:text-white p-6 transition-colors duration-300">
      <div className="flex flex-col gap-6 max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row justify-between gap-4 items-start lg:items-center">
          <div>
            
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            
            <button
              onClick={() => setShowCrearNuevo(true)}
              className="bg-brand-accent hover:opacity-90 text-white px-5 py-3 rounded-2xl font-semibold transition shadow-lg"
            >
              ➕ Agregar nuevo producto
            </button>
            
          </div>
        </div>

        <div className="bg-brand-light dark:bg-slate-900 border border-teal-300/50 rounded-3xl p-6 shadow-soft">
          <div className="flex flex-col lg:flex-row gap-4 items-center">
            <div className="flex items-center gap-3 bg-white/40 p-3 rounded-3xl border border-teal-200">
              <button
                onClick={() => setModo(modo === "codigo" ? "nombre" : "codigo")}
                className="px-4 py-2 rounded-full bg-white hover:bg-teal-50 transition shadow-sm text-teal-700 text-sm font-bold"
              >
                {modo === "codigo" ? "Buscar por nombre" : "Buscar por código"}
              </button>
              <span className="text-brand-secondary dark:text-slate-400 text-xs uppercase tracking-[0.25em] font-bold">
                Modo: {modo}
              </span>
            </div>

            <div className="flex-1 flex items-center gap-2">
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder={modo === "codigo" ? "Buscar por código..." : "Buscar por nombre..."}
                className="w-full p-4 rounded-3xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-brand-primary outline-none text-slate-900 dark:text-white"
              />
              <button
                onClick={() => setTerm("")}
                className="px-5 py-3 rounded-3xl bg-slate-100 dark:bg-slate-700 hover:bg-red-500 hover:text-white dark:hover:bg-red-600 transition text-slate-600 dark:text-slate-200"
              >
                🗑️ Limpiar
              </button>
              <button
                onClick={() => {
                  if (ordenStock === null) setOrdenStock("desc");
                  else if (ordenStock === "desc") setOrdenStock("asc");
                  else setOrdenStock(null);
                }}
                className={`px-5 py-3 rounded-3xl transition-all font-black text-[10px] uppercase tracking-widest flex items-center gap-2 shadow-sm active:scale-95 ${
                  ordenStock 
                  ? "bg-teal-600 text-white border border-teal-500" 
                  : "bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-400 border border-teal-100 dark:border-slate-700 hover:bg-teal-50"
                }`}
              >
                📦 Stock {ordenStock === "desc" ? "↓" : ordenStock === "asc" ? "↑" : "•"}
              </button>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
          <div className="space-y-4">
            {productosFiltrados.length === 0 ? (
              <div className="rounded-3xl border border-slate-800 p-10 text-center text-slate-400">
                No hay productos que coincidan con la búsqueda.
              </div>
            ) : (
              productosFiltrados.map((producto) => (
                <div
                  key={producto.id}
                  className="bg-white dark:bg-slate-900 border border-teal-100 dark:border-slate-800 rounded-3xl p-3 sm:p-4 transition hover:border-brand-primary dark:hover:border-indigo-500 cursor-pointer shadow-sm"
                  onClick={() => handleSeleccionar(producto)}
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-brand-secondary dark:text-slate-400 text-[10px] uppercase tracking-[0.25em] font-bold">
                          <span>{producto.codigo ? `Código ${producto.codigo}` : "Sin código"}</span>
                          <span>{producto.modo_venta === "monto" ? "Por monto" : "Por unidad"}</span>
                        </div>
                        <h2 className="text-base sm:text-xl font-black text-slate-900 dark:text-white leading-tight">{producto.nombre_producto}</h2>
                      </div>
                      <div className="text-right">
                        <p className="text-brand-secondary dark:text-slate-500 text-[10px] uppercase tracking-[0.25em] font-bold">Stock</p>
                        <p className="text-lg font-black text-brand-accent">{producto.cantidad}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="rounded-2xl bg-teal-50/80 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 p-3">
                        <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-bold text-brand-secondary dark:text-slate-400">PRECIO VENTA</p>
                        <p className="mt-1 text-sm sm:text-base font-black text-brand-primary dark:text-white">${producto.precio}</p>
                      </div>
                      <div className="rounded-2xl bg-teal-50/80 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 p-3">
                        <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-bold text-brand-secondary dark:text-slate-400">PRECIO COMPRA</p>
                        <p className="mt-1 text-sm sm:text-base font-black text-slate-700 dark:text-white">${producto.precio_compra ?? "-"}</p>
                      </div>
                      <div className="rounded-2xl bg-teal-50/80 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 p-3">
                        <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-bold text-brand-secondary dark:text-slate-400">LUGAR</p>
                        <p className="mt-1 text-sm sm:text-base font-black text-slate-700 dark:text-white">{producto.lugar_compra || "-"}</p>
                      </div>
                      <div className="rounded-2xl bg-teal-50/80 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 p-3">
                        <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-bold text-brand-secondary dark:text-slate-400">FECHA</p>
                        <p className="mt-1 text-sm sm:text-base font-black text-slate-700 dark:text-white">{producto.fecha_compra || "-"}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAjustarStock(producto, 1);
                        }}
                        className="px-3 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-100 font-semibold text-[11px] uppercase tracking-[0.12em] transition-all active:scale-95"
                      >
                        STOCK +1
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAjustarStock(producto, -1);
                        }}
                        className="px-3 py-1 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-100 font-semibold text-[11px] uppercase tracking-[0.12em] transition-all active:scale-95"
                      >
                        STOCK -1
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          agregarAlCarrito(producto, 1);
                        }}
                        className="px-3 py-1 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[11px] uppercase tracking-[0.12em] transition-all active:scale-95"
                      >
                        AÑADIR AL CARRO
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-6 min-h-[500px]">
            {showCrearNuevo ? (
              <div className="rounded-[2.5rem] border-2 border-teal-200 bg-white p-8 shadow-2xl animate-in zoom-in-95 fade-in duration-300">
                <div className="flex items-center justify-between mb-6 border-b border-teal-50 pb-4">
                  <h3 className="text-xl font-black text-teal-900 uppercase tracking-tight">Registrar nuevo producto</h3>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        setNuevoProductoForm({
                          codigo: "",
                          nombre_producto: "",
                          precio: "",
                          porcentaje: "",
                          modo_venta: "unidad",
                          es_sin_codigo: false,
                          cantidad: "",
                          precio_compra: "",
                          lugar_compra: "",
                          fecha_compra: new Date().toISOString().split("T")[0],
                        });
                        setCodigoExistente(null);
                        setMensaje("");
                      }}
                      className="bg-yellow-50 text-yellow-600 hover:bg-yellow-500 hover:text-white p-2 rounded-full transition-all"
                      title="Limpiar formulario"
                    >
                      <span className="text-2xl leading-none">🗑️</span>
                    </button>
                    <button 
                      onClick={() => setShowCrearNuevo(false)} 
                      className="bg-red-50 text-red-500 hover:bg-red-500 hover:text-white p-2 rounded-full transition-all"
                      title="Cerrar"
                    >
                      <span className="text-2xl leading-none">×</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid gap-2">
                    <label className="text-sm text-brand-secondary font-bold">Nombre</label>
                    <input
                      value={codigoExistente ? codigoExistente.nombre_producto : nuevoProductoForm.nombre_producto}
                      onChange={(e) => !codigoExistente && setNuevoProductoForm((p) => ({ ...p, nombre_producto: e.target.value }))}
                      disabled={!!codigoExistente}
                      className={`w-full rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all ${
                        codigoExistente ? 'opacity-50 cursor-not-allowed bg-yellow-50 border-yellow-200' : ''
                      }`}
                      placeholder="Ingresa el nombre..."
                    />
                    {codigoExistente && (
                      <p className="text-xs text-yellow-700 font-bold">⚠️ Código ya existe. Nombre del producto actual: <strong>{codigoExistente.nombre_producto}</strong></p>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm text-brand-secondary font-bold">Código</label>
                    <input
                      value={nuevoProductoForm.codigo}
                      onChange={(e) => setNuevoProductoForm((p) => ({ ...p, codigo: e.target.value }))}
                      disabled={nuevoProductoForm.es_sin_codigo}
                      className={`w-full rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all ${nuevoProductoForm.es_sin_codigo ? 'opacity-50 cursor-not-allowed bg-gray-100' : ''}`}
                      placeholder={nuevoProductoForm.es_sin_codigo ? "Deshabilitado" : "Ingresa el código..."}
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={nuevoProductoForm.es_sin_codigo}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setNuevoProductoForm((p) => ({ 
                            ...p, 
                            es_sin_codigo: checked,
                            codigo: checked ? "" : p.codigo 
                          }));
                        }}
                      />
                      <span className="text-sm text-brand-secondary font-bold">Producto sin código</span>
                    </label>
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm text-brand-secondary font-bold">Modo de venta</label>
                    <select
                      value={nuevoProductoForm.modo_venta}
                      onChange={(e) => setNuevoProductoForm((p) => ({ ...p, modo_venta: e.target.value }))}
                      className="w-full rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all"
                    >
                          <option value="unidad">Por unidad</option>
                          <option value="monto">Por monto</option>
                    </select>
                  </div>

                  {nuevoProductoForm.modo_venta === "unidad" && (
                    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-3">
                      <div className="grid gap-1">
                        <label className="text-[10px] uppercase font-bold text-teal-700 ml-2">Precio Venta</label>
                      <input
                        value={nuevoProductoForm.precio}
                        onChange={(e) => syncNuevoForm("precio", e.target.value)}
                        type="number"
                        placeholder="Precio venta (por unidad)"
                        className="rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all"
                      />
                      </div>
                      <div className="grid gap-1">
                        <label className="text-[10px] uppercase font-bold text-teal-700 ml-2">% Margen</label>
                        <input
                          value={nuevoProductoForm.porcentaje}
                          onChange={(e) => syncNuevoForm("porcentaje", e.target.value)}
                          type="number"
                        step="0.1"
                          className="rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all text-center font-bold"
                        />
                      </div>
                    </div>
                  )}

                  {nuevoProductoForm.modo_venta !== "monto" && (
                    <div className="grid gap-2">
                      <label className="text-sm text-brand-secondary font-bold">Stock inicial</label>
                      <input
                        value={nuevoProductoForm.cantidad}
                        onChange={(e) => setNuevoProductoForm((p) => ({ ...p, cantidad: e.target.value }))}
                        type="number"
                        placeholder="Cantidad inicial..."
                        className="rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all"
                      />
                    </div>
                  )}

                  <div className="grid gap-2">
                    <label className="text-sm text-brand-secondary font-bold">Precio de compra</label>
                    <input
                      value={nuevoProductoForm.precio_compra}
                      onChange={(e) => syncNuevoForm("precio_compra", e.target.value)}
                      type="number"
                      placeholder="Precio pagado por el producto..."
                      className="rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all"
                    />
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm text-brand-secondary font-bold">Lugar de compra</label>
                    <input
                      list="proveedores-list"
                      value={nuevoProductoForm.lugar_compra}
                      onChange={(e) => setNuevoProductoForm((p) => ({ ...p, lugar_compra: e.target.value }))}
                      type="text"
                      placeholder="Proveedor o local de compra..."
                      className="rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all"
                    />
                    <datalist id="proveedores-list">
                      {proveedores.map((prov) => (
                        <option key={prov} value={prov} />
                      ))}
                    </datalist>
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm text-brand-secondary font-bold">Fecha de compra</label>
                    <input
                      value={nuevoProductoForm.fecha_compra}
                      onChange={(e) => setNuevoProductoForm((p) => ({ ...p, fecha_compra: e.target.value }))}
                      type="date"
                      className="rounded-3xl bg-slate-50 border border-slate-200 p-3 outline-none text-slate-900 focus:border-brand-primary transition-all"
                    />
                  </div>

                  <div className="flex items-end justify-end">
                    <button
                      disabled={!!codigoExistente}
                      onClick={async () => {
                        // Validación de código duplicado
                        if (codigoExistente) {
                          setMensaje("❌ Este código ya existe. No se puede crear el producto.");
                          return;
                        }
                        // Validaciones mínimas
                        if (!nuevoProductoForm.nombre_producto) {
                          setMensaje("Ingresa un nombre para el producto");
                          return;
                        }
                        // Validación de código obligatoria si no es "sin código"
                        if (!nuevoProductoForm.es_sin_codigo && !nuevoProductoForm.codigo.trim()) {
                          setMensaje("Debes ingresar un código o marcar como 'Sin código'");
                          return;
                        }
                        // Validación de compra obligatoria
                        if (!nuevoProductoForm.precio_compra || Number(nuevoProductoForm.precio_compra) <= 0) {
                          setMensaje("El precio de compra es obligatorio");
                          return;
                        }
                        if (!nuevoProductoForm.lugar_compra || !nuevoProductoForm.lugar_compra.trim()) {
                          setMensaje("Indica el lugar donde compraste el producto");
                          return;
                        }
                        // Si el modo es unidad, precio es obligatorio
                        if (nuevoProductoForm.modo_venta === "unidad" && (!nuevoProductoForm.precio || Number(nuevoProductoForm.precio) <= 0)) {
                          setMensaje("Ingresa un precio por unidad válido");
                          return;
                        }
                        try {
                          await api.post("/productos", {
                            codigo: nuevoProductoForm.codigo || null,
                            nombre_producto: nuevoProductoForm.nombre_producto,
                            precio: nuevoProductoForm.precio ? parseFloat(nuevoProductoForm.precio) : 0,
                            cantidad: nuevoProductoForm.cantidad ? Number(nuevoProductoForm.cantidad) : 0,
                            precio_compra: parseFloat(nuevoProductoForm.precio_compra),
                            lugar_compra: nuevoProductoForm.lugar_compra,
                            fecha_compra: nuevoProductoForm.fecha_compra,
                            es_sin_codigo: nuevoProductoForm.es_sin_codigo,
                            modo_venta: nuevoProductoForm.modo_venta,
                            precio_por_cantidad: null,
                          });
                          await refrescarInventario();
                          setShowCrearNuevo(false);
                          setNuevoProductoForm({
                            codigo: "",
                            nombre_producto: "",
                            precio: "",
                            porcentaje: "",
                            modo_venta: "unidad",
                            es_sin_codigo: false,
                            cantidad: "",
                            precio_compra: "",
                            lugar_compra: "",
                            fecha_compra: new Date().toISOString().split("T")[0],
                          });
                          setCodigoExistente(null);
                          setMensaje("Producto creado correctamente");
                        } catch (err) {
                          setMensaje("Error al crear producto");
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="w-full bg-brand-blue-pastel hover:opacity-90 text-white font-black py-3 px-6 rounded-3xl transition disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                    >
                      {codigoExistente ? "❌ Código Duplicado" : "➕ Crear producto"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="rounded-3xl border border-teal-200 bg-white p-6 shadow-soft">
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div>
                      <p className="text-brand-secondary uppercase text-[10px] tracking-[0.3em] font-bold">Información de Venta</p>
                      {!isEditingNombre && (
                        <h2 className="text-2xl font-black text-slate-900">{seleccionado ? seleccionado.nombre_producto : "Selecciona un producto"}</h2>
                      )}
                    </div>
                    {mensaje && <span className="text-sm text-emerald-400">{mensaje}</span>}
                  </div>

                  {!seleccionado ? (
                    <div className="text-brand-secondary font-medium">Elige un producto para ver sus detalles.</div>
                  ) : (
                    <div className="space-y-4">
                      {/* Sección de Nombre */}
                      <div className="grid gap-4">
                        <div className="flex items-center justify-between">
                          <label className="block text-brand-secondary text-xs uppercase tracking-[0.2em] font-bold">Nombre del Producto</label>
                          {!isEditingNombre && (
                            <button
                              onClick={() => setIsEditingNombre(true)}
                              className="text-brand-primary text-xs font-bold hover:bg-blue-50 px-2 py-1 rounded-lg transition"
                            >
                              ✏️ Editar Nombre
                            </button>
                          )}
                        </div>
                        {isEditingNombre ? (
                          <div className="flex flex-col gap-2">
                            <input
                              value={editForm.nombre_producto}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, nombre_producto: e.target.value }))}
                              className="w-full rounded-2xl bg-slate-50 border border-slate-200 p-4 outline-none text-slate-900 focus:border-brand-primary transition-all"
                            />
                            <div className="flex gap-2 justify-end">
                              <button onClick={() => { setEditForm(prev => ({ ...prev, nombre_producto: seleccionado.nombre_producto })); setIsEditingNombre(false); }} className="text-slate-500 text-sm font-bold px-4">Cancelar</button>
                              <button onClick={handleActualizarProducto} className="bg-brand-primary hover:bg-blue-600 text-white px-6 py-2 rounded-xl text-sm font-bold shadow-md">Guardar</button>
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div className="grid gap-3">
                        <div className="flex items-center justify-between">
                          <label className="block text-brand-secondary text-xs uppercase tracking-[0.2em] font-bold">Precio de Venta y Margen</label>
                          <span className="text-[10px] text-teal-600 font-bold bg-teal-50 px-2 py-0.5 rounded">Costo: ${seleccionado.precio_compra || 0}</span>
                        </div>
                        <div className="flex gap-3">
                          <div className="relative flex-1">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 pointer-events-none">$</span>
                            <input
                              value={editForm.precio}
                              onChange={(e) => syncEditForm("precio", e.target.value)}
                              type="number"
                              className="w-full rounded-2xl bg-slate-50 border border-slate-200 p-4 pl-8 outline-none text-slate-900 focus:border-brand-primary transition-all font-black text-lg"
                            />
                          </div>
                          <div className="relative w-44">
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-[10px] uppercase tracking-tighter pointer-events-none">% Margen</span>
                            <input
                              value={editForm.porcentaje}
                              onChange={(e) => syncEditForm("porcentaje", e.target.value)}
                              type="number"
                          step="0.1"
                          className="w-full rounded-2xl bg-slate-50 border border-teal-100 p-4 pr-20 outline-none text-teal-800 focus:border-brand-primary transition-all font-black text-lg text-center"
                            />
                          </div>
                          <button
                            onClick={handleActualizarProducto}
                            disabled={loading}
                            className="bg-brand-blue-pastel hover:opacity-90 text-white font-black px-6 rounded-2xl transition disabled:opacity-50 shadow-md"
                          >
                            Actualizar
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 🛒 CAJA 2: REGISTRAR NUEVA COMPRA (STOCK Y COSTO) */}
                {seleccionado && (
                  <div className="rounded-3xl border border-teal-100 bg-teal-50/50 p-6 shadow-soft">
                    <div className="mb-4">
                      <h3 className="text-sm uppercase tracking-[0.25em] text-teal-800 font-bold">🛒 Registrar Ingreso de Mercancía</h3>
                    </div>
                    
                    <div className="grid gap-4">
                      <div className="grid lg:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-teal-700 ml-2">Cantidad</label>
                            <input
                              value={compraForm.cantidad}
                              onChange={(e) => setCompraForm((prev) => ({ ...prev, cantidad: e.target.value }))}
                              type="number"
                              placeholder="0"
                            className="w-full rounded-2xl bg-white border border-teal-100 p-4 outline-none text-slate-900 focus:border-brand-primary shadow-sm"
                            />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-bold text-teal-700 ml-2">Costo Unitario ($)</label>
                          <input
                            value={compraForm.precio_compra}
                            onChange={(e) => setCompraForm((prev) => ({ ...prev, precio_compra: e.target.value }))}
                            type="number"
                            placeholder="0"
                            className="w-full rounded-2xl bg-white border border-teal-100 p-4 outline-none text-slate-900 focus:border-brand-primary shadow-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] uppercase font-bold text-teal-700 ml-2">Proveedor / Lugar</label>
                        <input
                          list="proveedores-list"
                          value={compraForm.lugar_compra}
                          onChange={(e) => setCompraForm((prev) => ({ ...prev, lugar_compra: e.target.value }))}
                          placeholder="Ej: Mayorista Central"
                          className="w-full rounded-2xl bg-white border border-teal-100 p-4 outline-none text-slate-900 focus:border-brand-primary shadow-sm"
                        />
                        <datalist id="proveedores-list">
                          {proveedores.map((prov) => (
                            <option key={prov} value={prov} />
                          ))}
                        </datalist>
                      </div>
                      <button
                        onClick={handleRegistrarCompra}
                        disabled={loading}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-4 rounded-2xl transition disabled:opacity-50 shadow-lg active:scale-95 flex items-center justify-center gap-2"
                      >
                        {loading ? (
                          <>
                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                            </svg>
                            Procesando...
                          </>
                        ) : (
                          '✅ Registrar Compra y Sumar Stock'
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* 📋 CAJA 3: HISTORIAL DE COMPRAS */}
                <div className="rounded-3xl border border-teal-200 bg-white p-6 shadow-soft">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <p className="text-brand-secondary uppercase tracking-[0.3em] text-[10px] font-bold">Historial de compras</p>
                      <h2 className="text-xl font-black text-slate-900">Últimas compras</h2>
                    </div>
                    <span className="text-brand-secondary text-sm font-bold">{historial.length} registros</span>
                  </div>

                  {historial.length === 0 ? (
                    <div className="text-brand-secondary font-medium">Selecciona un producto para ver su historial de compra.</div>
                  ) : (
                    <div className="space-y-3">
                      {historial.map((item) => (
                        <div key={item.id} className="rounded-3xl bg-teal-50/30 p-4 border border-teal-100">
                          <div className="flex justify-between gap-4">
                            <div>
                              <p className="text-brand-secondary text-xs uppercase tracking-[0.2em] font-bold">Fecha compra</p>
                              <p className="font-bold text-slate-700">{item.fecha_compra}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-brand-secondary text-xs uppercase tracking-[0.2em] font-bold">Cantidad</p>
                              <p className="font-bold text-teal-600">{item.cantidad}</p>
                            </div>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <p className="text-brand-secondary uppercase font-bold text-[10px]">Precio compra</p>
                              <p className="font-bold text-slate-700">${item.precio_compra}</p>
                            </div>
                            <div>
                              <p className="text-brand-secondary uppercase font-bold text-[10px]">Lugar</p>
                              <p className="font-bold text-slate-700">{item.lugar_compra || "-"}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
