
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  rol_id INT NOT NULL REFERENCES roles(id),
  nombre VARCHAR(100) NOT NULL,
  correo VARCHAR(120) NOT NULL UNIQUE,
  telefono VARCHAR(20),
  contrasena_hash VARCHAR(255) NOT NULL,
  estado BOOLEAN NOT NULL DEFAULT TRUE,
  intentos_fallidos INT NOT NULL DEFAULT 0,
  bloqueado_hasta TIMESTAMP,
  acepto_politicas_en TIMESTAMP,    -- consentimiento de tratamiento de datos (Ley 1581 de 2012)
  acepto_politicas_ip VARCHAR(45),
  creado_en TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE canchas (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('futbol5', 'futbol7', 'futbol8')),
  descripcion TEXT,
  estado BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE tarifas (
  id SERIAL PRIMARY KEY,
  cancha_id INT NOT NULL REFERENCES canchas(id),
  dia_semana SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  valor NUMERIC(10,2) NOT NULL CHECK (valor >= 0),
  CHECK (hora_fin > hora_inicio),
  -- dos franjas de la misma cancha y el mismo día no pueden cruzarse
  CONSTRAINT tarifas_sin_cruce EXCLUDE USING gist (
    cancha_id WITH =, dia_semana WITH =,
    tsrange(date '2000-01-01' + hora_inicio, date '2000-01-01' + hora_fin) WITH &&
  )
);

CREATE TABLE reservas (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  cancha_id INT NOT NULL REFERENCES canchas(id),
  fecha DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  valor_total NUMERIC(10,2) NOT NULL CHECK (valor_total >= 0),
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'confirmada', 'cancelada', 'finalizada')),
  codigo_qr VARCHAR(100) UNIQUE,
  creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (hora_fin > hora_inicio),
  -- impide dos reservas activas que se crucen en la misma cancha
  EXCLUDE USING gist (
    cancha_id WITH =,
    tsrange(fecha + hora_inicio, fecha + hora_fin) WITH &&
  ) WHERE (estado <> 'cancelada')
);

CREATE TABLE cajas (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  fecha_apertura TIMESTAMP NOT NULL DEFAULT NOW(),
  fecha_cierre TIMESTAMP,
  monto_inicial NUMERIC(10,2) NOT NULL DEFAULT 0,
  monto_final NUMERIC(10,2)
);

CREATE TABLE pagos (
  id SERIAL PRIMARY KEY,
  reserva_id INT NOT NULL REFERENCES reservas(id),
  valor NUMERIC(10,2) NOT NULL CHECK (valor > 0),
  metodo VARCHAR(20) NOT NULL CHECK (metodo IN ('efectivo', 'tarjeta', 'pse', 'nequi')),
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  referencia VARCHAR(100),
  fecha TIMESTAMP NOT NULL DEFAULT NOW(),
  caja_id INT REFERENCES cajas(id)  -- caja donde se recibió el pago (NULL si fue en línea)
);

CREATE TABLE asistencias (
  id SERIAL PRIMARY KEY,
  reserva_id INT NOT NULL UNIQUE REFERENCES reservas(id),
  encargado_id INT NOT NULL REFERENCES usuarios(id),
  asistio BOOLEAN NOT NULL,
  fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE productos (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  categoria VARCHAR(30) NOT NULL DEFAULT 'Otros',
  CONSTRAINT productos_categoria_valida CHECK (categoria IN ('Bebidas', 'Snacks', 'Alquiler', 'Otros'))
);

CREATE TABLE ventas (
  id SERIAL PRIMARY KEY,
  caja_id INT NOT NULL REFERENCES cajas(id),
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  total NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  fecha TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE detalle_ventas (
  id SERIAL PRIMARY KEY,
  venta_id INT NOT NULL REFERENCES ventas(id),
  producto_id INT NOT NULL REFERENCES productos(id),
  cantidad INT NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0)
);

-- Pedidos de productos que hacen los clientes durante su reserva
CREATE TABLE pedidos (
  id SERIAL PRIMARY KEY,
  reserva_id INT NOT NULL REFERENCES reservas(id),
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'entregado', 'cancelado')),
  total NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  nota VARCHAR(200),
  venta_id INT REFERENCES ventas(id),   -- venta que se genera al entregar y cobrar el pedido
  creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
  entregado_en TIMESTAMP
);

CREATE TABLE pedido_items (
  id SERIAL PRIMARY KEY,
  pedido_id INT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id INT NOT NULL REFERENCES productos(id),
  cantidad INT NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0)
);

-- Índices para las consultas más frecuentes
CREATE INDEX idx_reservas_fecha ON reservas (fecha, cancha_id);
CREATE INDEX idx_reservas_usuario ON reservas (usuario_id);
CREATE INDEX idx_pagos_reserva ON pagos (reserva_id);
CREATE INDEX idx_pagos_caja ON pagos (caja_id);
-- No puede haber dos productos con el mismo nombre (sin importar mayúsculas ni espacios)
CREATE UNIQUE INDEX uq_productos_nombre ON productos (lower(btrim(nombre)));
CREATE INDEX idx_pedidos_reserva ON pedidos (reserva_id);
CREATE INDEX idx_pedidos_estado ON pedidos (estado);
-- Un usuario solo puede tener una caja abierta a la vez
CREATE UNIQUE INDEX uq_caja_abierta_usuario ON cajas (usuario_id) WHERE fecha_cierre IS NULL;

-- Datos iniciales
INSERT INTO roles (nombre) VALUES ('administrador'), ('recepcionista'), ('cliente'), ('encargado');
