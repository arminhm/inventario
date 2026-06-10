import axios from "axios";

export const api = axios.create({
  baseURL: "http://localhost:3001/api",
});

// 🛡️ Interceptor para adjuntar el Token JWT en cada petición.
// La sesión se mantiene mientras el usuario no cierre sesión manualmente.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Manejo global de respuestas 401 para redirigir a login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      localStorage.removeItem('rol');
      alert('No autorizado. Inicia sesión nuevamente.');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);