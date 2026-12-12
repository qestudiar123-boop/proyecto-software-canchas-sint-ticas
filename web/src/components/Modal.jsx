import { useEffect, useRef } from 'react';

// Ventana modal sencilla: se cierra con Escape, devuelve el foco al cerrar y atrapa el tabulador.
export default function Modal({ titulo, onCerrar, children }) {
  const caja = useRef(null);

  useEffect(() => {
    const anterior = document.activeElement;
    const foco = caja.current?.querySelector('input, button, select, [tabindex]');
    foco?.focus();

    const alTeclear = (e) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === 'Tab' && caja.current) {
        const elementos = caja.current.querySelectorAll('a[href], button:not([disabled]), input, select, textarea');
        if (!elementos.length) return;
        const primero = elementos[0];
        const ultimo = elementos[elementos.length - 1];
        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero.focus();
        }
      }
    };
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      anterior?.focus?.();
    };
  }, [onCerrar]);

  return (
    <div className="modal__fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo" ref={caja}>
        <h2 id="modal-titulo">{titulo}</h2>
        {children}
      </div>
    </div>
  );
}
