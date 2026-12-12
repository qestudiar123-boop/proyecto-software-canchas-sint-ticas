// Las mismas categorías que permite la API (Bebidas, Snacks, Alquiler, Otros), en el orden en que se muestran
export const CATEGORIAS = ['Bebidas', 'Snacks', 'Alquiler', 'Otros'];

// Reconoce el tipo de categoría para elegir el ícono
export function tipoDeCategoria(categoria = '') {
  const c = categoria.toLowerCase();
  if (/beb|agua|jug|gaseos|energ|hidrat/.test(c)) return 'bebida';
  if (/snack|mekato|comid|paquete|dulce|golosin/.test(c)) return 'snack';
  if (/alquil|equipo|peto|bal[oó]n|guante/.test(c)) return 'equipo';
  return 'otro';
}

const posicion = (categoria) => {
  const i = CATEGORIAS.indexOf(categoria);
  return i === -1 ? CATEGORIAS.length : i;
};

// Agrupa por categoría en el orden de CATEGORIAS; dentro de cada una, por nombre
export function agruparPorCategoria(productos) {
  const grupos = new Map();
  for (const p of productos) {
    if (!grupos.has(p.categoria)) grupos.set(p.categoria, []);
    grupos.get(p.categoria).push(p);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => posicion(a) - posicion(b) || a.localeCompare(b, 'es'))
    .map(([categoria, items]) => ({ categoria, items: items.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }));
}
