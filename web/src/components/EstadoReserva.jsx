const TEXTOS = {
  pendiente: 'Pendiente de pago',
  confirmada: 'Confirmada',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
};

export default function EstadoReserva({ estado }) {
  return <span className={`estado estado--${estado}`}>{TEXTOS[estado] || estado}</span>;
}
