/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Colores para mejorar la claridad
        brand: {
          light: '#f0fdfa', // Mint Cream: Verde agua crema pastel muy suave
          primary: '#3b82f6', // Azul brillante para acciones principales
          secondary: '#64748b', // Gris azulado para textos secundarios
          accent: '#10b981', // Verde para indicar stock o éxito
          navbar: '#f0fdfa', // Barra superior en tono crema
          'blue-pastel': '#5a7db5', // Azul oscuro pastel para Inventario
        },
        surface: {
          DEFAULT: '#ffffff',
          dark: '#1e293b', // Para elementos que necesiten contraste, pero no negro puro
        }
      },
      spacing: {
        '18': '4.5rem',
      },
      boxShadow: {
        'soft': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
      },
      keyframes: {
        'subtle-glow': {
          '0%, 100%': { 'box-shadow': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)' }, // Sombra normal
          '50%': { 'box-shadow': '0 0 15px rgba(16, 185, 129, 0.4), 0 4px 6px -1px rgba(0, 0, 0, 0.05)' }, // Brillo verdoso
        }
      },
      animation: {
        'subtle-glow': 'subtle-glow 0.8s ease-in-out', // Animación corta y sutil
      }
    },
  },
  plugins: [],
};