import BuscadorProducto from "../componentes/BuscadorProducto";

export default function Buscar({ userRol }) {
  return (
    <div className="min-h-[calc(100vh-73px)] bg-brand-light dark:bg-slate-950 text-slate-900 dark:text-white pb-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <BuscadorProducto permitirCrear={true} userRol={userRol} />
      </div>
    </div>
  );
}
