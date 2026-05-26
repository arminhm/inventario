import { useState } from "react";
import { api } from "../services/api";

export default function Login({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [cargando, setCargando] = useState(false);

  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [alerta, setAlerta] = useState({
    texto: "",
    tipo: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (usuario.length < 3) {
      setAlerta({
        texto: "El usuario debe tener al menos 3 caracteres",
        tipo: "error",
      });
      return;
    }

    setCargando(true);
    try {
      if (isLogin) {
        const res = await api.post("/login", {
          nombre_usuario: usuario,
          contrasena: password,
        });

        localStorage.setItem("token", res.data.token);
        localStorage.setItem("usuario", res.data.usuario);
        localStorage.setItem("rol", res.data.rol);
        
        const userData = res.data;
        setAlerta({
          texto: "Inicio de sesión exitoso",
          tipo: "success",
        });

        setTimeout(() => {
          onLogin(userData);
        }, 800);
      } else {
        await api.post("/register", {
          nombre_usuario: usuario,
          contrasena: password,
        });

        setAlerta({
          texto: "Cuenta creada correctamente, ahora inicia sesión",
          tipo: "success",
        });

        setIsLogin(true);
        setPassword("");
      }
    } catch (err) {
      const resData = err.response?.data;
      const mensajeMostrable = resData?.error || (typeof resData === "string" ? resData : "Error en la operación");

      setAlerta({
        texto: mensajeMostrable,
        tipo: "error",
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-light dark:bg-slate-950 transition-colors duration-300">
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-8 rounded-[2.5rem] shadow-2xl border-2 border-teal-200 dark:border-slate-700 w-80">

        <h2 className="text-2xl font-black text-teal-900 dark:text-white text-center mb-6 uppercase tracking-tight">
          {isLogin ? "Iniciar Sesión" : "Crear Cuenta"}
        </h2>

        {alerta.texto && (
          <div
            className={`mb-4 p-3 rounded text-center text-sm font-semibold ${
              alerta.tipo === "success"
                ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
            }`}
          >
            {alerta.texto}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Usuario"
            className="w-full p-3 mb-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-brand-primary transition-all shadow-inner"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            required
          />

          <div className="relative mb-4">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Contraseña"
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-brand-primary transition-all shadow-inner pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-teal-600 transition-colors text-sm"
              title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? "👁️" : "🙈"}
            </button>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full bg-brand-blue-pastel hover:opacity-90 transition p-3 rounded-2xl text-white font-black active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-md uppercase text-sm tracking-widest"
          >
            {cargando ? "Procesando..." : (isLogin ? "Entrar" : "Registrarse")}
          </button>
        </form>

        <p className="text-slate-400 dark:text-gray-400 text-xs font-bold mt-6 text-center uppercase tracking-tighter">
          {isLogin ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}
        </p>

        <button
          onClick={() => {
            setIsLogin(!isLogin);
            setAlerta({ texto: "", tipo: "" });
          }}
          className="text-teal-600 dark:text-blue-400 font-black hover:underline text-sm w-full mt-1"
        >
          {isLogin ? "Crear cuenta" : "Iniciar sesión"}
        </button>
      </div>
    </div>
  );
}