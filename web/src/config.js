// Configuración de la aplicación. Se puede cambiar con un archivo .env (ver .env.example)
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export const NOMBRE_NEGOCIO = import.meta.env.VITE_NOMBRE_NEGOCIO || 'Canchas Sintéticas';
// Debe coincidir con ABONO_MINIMO de la API
export const ABONO_MINIMO = Number(import.meta.env.VITE_ABONO_MINIMO || 0.5);
