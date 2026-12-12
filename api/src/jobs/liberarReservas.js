const pool = require('../config/db');

// Cancela las reservas pendientes que llevan demasiado tiempo sin ningún pago aprobado,
// para liberar el horario (flujo alterno del caso de uso CU04).
async function liberarVencidas() {
  const minutos = Number(process.env.RESERVA_MINUTOS_PENDIENTE || 15);
  const { rowCount } = await pool.query(
    `UPDATE reservas SET estado = 'cancelada'
     WHERE estado = 'pendiente'
       AND creado_en < NOW() - ($1 * INTERVAL '1 minute')
       AND NOT EXISTS (SELECT 1 FROM pagos p WHERE p.reserva_id = reservas.id AND p.estado = 'aprobado')`,
    [minutos]
  );
  return rowCount;
}

function iniciar() {
  setInterval(async () => {
    try {
      const liberadas = await liberarVencidas();
      if (liberadas > 0) console.log(`Reservas pendientes liberadas: ${liberadas}`);
    } catch (error) {
      console.error('Error liberando reservas vencidas:', error.message);
    }
  }, 60 * 1000);
}

module.exports = { iniciar, liberarVencidas };
