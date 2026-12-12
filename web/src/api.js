import { API_URL } from './config.js';

let token = null;
let alVencerLaSesion = null;

export const setToken = (nuevo) => {
  token = nuevo;
};
export const alVencerSesion = (funcion) => {
  alVencerLaSesion = funcion;
};

export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
  }
}

async function pedir(metodo, ruta, cuerpo) {
  const cabeceras = {};
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(
      'No se pudo conectar con el servidor. Revisa que la API esté encendida (npm run dev en la carpeta api).',
      0
    );
  }

  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    // Un 401 con sesión iniciada significa que el token venció o la cuenta se desactivó
    if (respuesta.status === 401 && token && alVencerLaSesion) alVencerLaSesion();
    throw new ErrorApi(datos?.mensaje || 'Algo salió mal. Intenta de nuevo.', respuesta.status);
  }
  return datos;
}

export const api = {
  get: (ruta) => pedir('GET', ruta),
  post: (ruta, cuerpo) => pedir('POST', ruta, cuerpo ?? {}),
  patch: (ruta, cuerpo) => pedir('PATCH', ruta, cuerpo ?? {}),
};
