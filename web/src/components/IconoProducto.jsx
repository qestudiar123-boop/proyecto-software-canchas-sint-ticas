import { tipoDeCategoria } from '../lib/productos.js';

// Íconos sencillos por tipo de categoría (bebida, snack, equipo u otro)
const DIBUJOS = {
  bebida: (
    <>
      <path d="M9 2h6v3l1.5 2.5V21a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V7.5L9 5V2Z" />
      <path d="M7.5 12h9" />
    </>
  ),
  snack: (
    <>
      <path d="M5 4h14l-1 3 1 3-1 3 1 3-1 3H6l-1-3 1-3-1-3 1-3-1-3Z" />
      <path d="M9 12h6" />
    </>
  ),
  equipo: (
    <>
      <path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c-.6 1.3-1.9 2-4 2s-3.4-.7-4-2Z" />
    </>
  ),
  otro: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5 15.5 10l-1.3 4.2H9.8L8.5 10 12 7.5Z" />
    </>
  ),
};

export default function IconoProducto({ categoria }) {
  return (
    <span className="producto__icono" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {DIBUJOS[tipoDeCategoria(categoria)]}
      </svg>
    </span>
  );
}
