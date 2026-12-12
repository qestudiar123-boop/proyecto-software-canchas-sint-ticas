const crypto = require('crypto');
const pool = require('../config/db');
const { enTransaccion } = require('../config/transaccion');

const PERSONAL = ['recepcionista', 'administrador'];
const METODOS = ['efectivo', 'tarjeta', 'pse', 'nequi'];
const METODOS_EN_LINEA = ['tarjeta', 'pse', 'nequi'];
const ABONO_MINIMO = Number(process.env.ABONO_MINIMO || 0.5); // 50 % por defecto

// Suma lo pagado y, si alcanza el abono mínimo, confirma la reserva y genera su QR
async function recalcularReserva(cliente, reservaId) {
  const { rows } = await cliente.query(
    `SELECT r.valor_total, r.estado, r.codigo_qr,
            COALESCE((SELECT SUM(valor) FROM pagos
                      WHERE reserva_id = r.id AND estado = 'aprobado'), 0) AS pagado
     FROM reservas r WHERE r.id = $1`,
    [reservaId]
  );
  const r = rows[0];
  const total = Number(r.valor_total);
  const pagado = Number(r.pagado);
  let estado = r.estado;
  let codigo = r.codigo_qr;

  if (estado === 'pendiente' && pagado >= total * ABONO_MINIMO) {
    codigo = codigo || crypto.randomUUID();
    await cliente.query("UPDATE reservas SET estado = 'confirmada', codigo_qr = $2 WHERE id = $1", [
      reservaId,
      codigo,
    ]);
    estado = 'confirmada';
  }
  return { estado, valor_total: total, pagado, saldo: total - pagado, codigo_qr: codigo };
}

// Datos que necesita el widget de Wompi (la firma de integridad se calcula en el servidor)
function datosWompi(referencia, valor) {
  const { WOMPI_PUBLIC_KEY, WOMPI_INTEGRITY_SECRET } = process.env;
  if (!WOMPI_PUBLIC_KEY || !WOMPI_INTEGRITY_SECRET) return null;
  const monto = Math.round(valor * 100); // Wompi trabaja en centavos
  const firma = crypto
    .createHash('sha256')
    .update(`${referencia}${monto}COP${WOMPI_INTEGRITY_SECRET}`)
    .digest('hex');
  return {
    llave_publica: WOMPI_PUBLIC_KEY,
    moneda: 'COP',
    monto_en_centavos: monto,
    referencia,
    firma_integridad: firma,
  };
}

// POST /api/pagos
// Recepción/administración: registra un pago recibido en caja (queda aprobado).
// Cliente: inicia un pago en línea (queda pendiente hasta que Wompi lo apruebe).
async function registrar(req, res, next) {
  try {
    const { reserva_id, metodo } = req.body;
    const esPersonal = PERSONAL.includes(req.usuario.rol);

    if (!reserva_id || !METODOS.includes(metodo)) {
      return res.status(400).json({ mensaje: `Envía reserva_id y un método válido: ${METODOS.join(', ')}` });
    }
    if (!esPersonal && !METODOS_EN_LINEA.includes(metodo)) {
      return res.status(400).json({ mensaje: 'En línea solo puedes pagar con tarjeta, PSE o Nequi' });
    }

    const resultado = await enTransaccion(async (cliente) => {
      const { rows } = await cliente.query(
        `SELECT r.id, r.usuario_id, r.estado, r.valor_total,
                COALESCE((SELECT SUM(valor) FROM pagos
                          WHERE reserva_id = r.id AND estado = 'aprobado'), 0) AS pagado
         FROM reservas r WHERE r.id = $1 FOR UPDATE`,
        [reserva_id]
      );
      const reserva = rows[0];
      if (!reserva) return { codigo: 404, cuerpo: { mensaje: 'Reserva no encontrada' } };
      if (!esPersonal && reserva.usuario_id !== req.usuario.id) {
        return { codigo: 403, cuerpo: { mensaje: 'Esta reserva no es tuya' } };
      }
      if (!['pendiente', 'confirmada'].includes(reserva.estado)) {
        return { codigo: 400, cuerpo: { mensaje: `No se puede pagar una reserva ${reserva.estado}` } };
      }

      const saldo = Number(reserva.valor_total) - Number(reserva.pagado);
      if (saldo <= 0) return { codigo: 400, cuerpo: { mensaje: 'La reserva ya está pagada por completo' } };

      const valor = req.body.valor === undefined ? saldo : Number(req.body.valor);
      if (!Number.isFinite(valor) || valor <= 0 || valor > saldo) {
        return { codigo: 400, cuerpo: { mensaje: `El valor debe ser mayor a 0 y máximo el saldo pendiente (${saldo})` } };
      }

      if (esPersonal) {
        // Los pagos recibidos en el mostrador se asocian a la caja abierta de quien los registra
        const caja = await cliente.query(
          'SELECT id FROM cajas WHERE usuario_id = $1 AND fecha_cierre IS NULL',
          [req.usuario.id]
        );
        if (!caja.rows[0]) {
          return { codigo: 409, cuerpo: { mensaje: 'Abre tu caja antes de registrar pagos' } };
        }
        const pago = await cliente.query(
          `INSERT INTO pagos (reserva_id, valor, metodo, estado, caja_id)
           VALUES ($1, $2, $3, 'aprobado', $4)
           RETURNING id, reserva_id, valor, metodo, estado, caja_id`,
          [reserva_id, valor, metodo, caja.rows[0].id]
        );
        const resumen = await recalcularReserva(cliente, reserva_id);
        return { codigo: 201, cuerpo: { mensaje: 'Pago registrado', pago: pago.rows[0], reserva: resumen } };
      }

      const referencia = `RES${reserva_id}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const pago = await cliente.query(
        `INSERT INTO pagos (reserva_id, valor, metodo, estado, referencia) VALUES ($1, $2, $3, 'pendiente', $4)
         RETURNING id, reserva_id, valor, metodo, estado, referencia`,
        [reserva_id, valor, metodo, referencia]
      );
      const wompi = datosWompi(referencia, valor);
      return {
        codigo: 201,
        cuerpo: {
          mensaje: 'Pago iniciado; queda pendiente hasta que Wompi lo apruebe',
          pago: pago.rows[0],
          wompi,
          ...(wompi ? {} : { aviso: 'Faltan las llaves WOMPI_* en el archivo .env' }),
        },
      };
    });

    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

// GET /api/pagos/reserva/:id
async function listarPorReserva(req, res, next) {
  try {
    const { rows } = await pool.query('SELECT usuario_id, valor_total, estado FROM reservas WHERE id = $1', [
      req.params.id,
    ]);
    const reserva = rows[0];
    if (!reserva) return res.status(404).json({ mensaje: 'Reserva no encontrada' });
    if (!PERSONAL.includes(req.usuario.rol) && reserva.usuario_id !== req.usuario.id) {
      return res.status(403).json({ mensaje: 'Esta reserva no es tuya' });
    }

    const pagos = await pool.query(
      'SELECT id, valor, metodo, estado, referencia, fecha FROM pagos WHERE reserva_id = $1 ORDER BY fecha',
      [req.params.id]
    );
    const pagado = pagos.rows
      .filter((p) => p.estado === 'aprobado')
      .reduce((suma, p) => suma + Number(p.valor), 0);

    res.json({
      reserva: {
        estado: reserva.estado,
        valor_total: Number(reserva.valor_total),
        pagado,
        saldo: Number(reserva.valor_total) - pagado,
      },
      pagos: pagos.rows,
    });
  } catch (error) {
    next(error);
  }
}

// ---- Wompi ----

function valorEn(objeto, ruta) {
  return ruta.split('.').reduce((o, clave) => (o == null ? undefined : o[clave]), objeto);
}

// Valida el checksum del evento: SHA256(valores de signature.properties + timestamp + secreto de eventos)
function checksumValido(cuerpo) {
  const secreto = process.env.WOMPI_EVENTS_SECRET;
  const { signature, timestamp, data } = cuerpo || {};
  if (!secreto || !signature || !Array.isArray(signature.properties) || !signature.checksum) return false;
  if (timestamp === undefined) return false;

  // El checksum debe cubrir los campos que usamos para decidir
  const obligatorias = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  if (!obligatorias.every((p) => signature.properties.includes(p))) return false;

  const concatenado = signature.properties.map((p) => valorEn(data, p)).join('') + timestamp + secreto;
  const esperado = crypto.createHash('sha256').update(concatenado).digest('hex').toUpperCase();
  const recibido = String(signature.checksum).toUpperCase();
  return esperado.length === recibido.length && crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(recibido));
}

// POST /api/pagos/webhook/wompi  (público: lo llama Wompi; se protege con el checksum)
async function webhookWompi(req, res, next) {
  try {
    if (!process.env.WOMPI_EVENTS_SECRET) {
      return res.status(503).json({ mensaje: 'Webhook sin configurar (falta WOMPI_EVENTS_SECRET)' });
    }
    if (!checksumValido(req.body)) {
      return res.status(400).json({ mensaje: 'Firma del evento no válida' });
    }
    if (req.body.event !== 'transaction.updated') {
      return res.json({ mensaje: 'Evento ignorado' });
    }

    const transaccion = req.body.data.transaction;
    await enTransaccion(async (cliente) => {
      const { rows } = await cliente.query('SELECT * FROM pagos WHERE referencia = $1 FOR UPDATE', [
        transaccion.reference,
      ]);
      const pago = rows[0];
      if (!pago || pago.estado !== 'pendiente') return; // desconocido o ya procesado (idempotente)

      if (Math.round(Number(pago.valor) * 100) !== Number(transaccion.amount_in_cents)) {
        console.warn(`Wompi: el monto del evento no coincide con el pago ${pago.id}`);
        return;
      }

      if (transaccion.status === 'APPROVED') {
        await cliente.query("UPDATE pagos SET estado = 'aprobado', fecha = NOW() WHERE id = $1", [pago.id]);
        const resumen = await recalcularReserva(cliente, pago.reserva_id);
        if (resumen.estado === 'cancelada') {
          console.warn(`Pago aprobado sobre una reserva cancelada (reserva ${pago.reserva_id}): revisar reembolso`);
        }
      } else if (['DECLINED', 'VOIDED', 'ERROR'].includes(transaccion.status)) {
        await cliente.query("UPDATE pagos SET estado = 'rechazado' WHERE id = $1", [pago.id]);
      }
    });

    res.json({ mensaje: 'Evento procesado' }); // Wompi reintenta si no recibe 200
  } catch (error) {
    next(error);
  }
}

// POST /api/pagos/:id/simular
// SOLO DESARROLLO (WOMPI_SIMULAR=true): aprueba un pago en línea sin pasar por Wompi.
async function simularAprobacion(req, res, next) {
  try {
    if (process.env.WOMPI_SIMULAR !== 'true' || process.env.NODE_ENV === 'production') {
      return res.status(404).json({ mensaje: 'Ruta no encontrada' });
    }
    const resultado = await enTransaccion(async (cliente) => {
      const { rows } = await cliente.query(
        `SELECT p.*, r.usuario_id FROM pagos p JOIN reservas r ON r.id = p.reserva_id
         WHERE p.id = $1 FOR UPDATE OF p`,
        [req.params.id]
      );
      const pago = rows[0];
      if (!pago) return { codigo: 404, cuerpo: { mensaje: 'Pago no encontrado' } };
      if (!PERSONAL.includes(req.usuario.rol) && pago.usuario_id !== req.usuario.id) {
        return { codigo: 403, cuerpo: { mensaje: 'Este pago no es tuyo' } };
      }
      if (pago.estado !== 'pendiente') {
        return { codigo: 400, cuerpo: { mensaje: `El pago ya está ${pago.estado}` } };
      }
      await cliente.query("UPDATE pagos SET estado = 'aprobado', fecha = NOW() WHERE id = $1", [pago.id]);
      const resumen = await recalcularReserva(cliente, pago.reserva_id);
      return { codigo: 200, cuerpo: { mensaje: 'Pago aprobado (simulado)', reserva: resumen } };
    });
    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

module.exports = { registrar, listarPorReserva, webhookWompi, simularAprobacion };
