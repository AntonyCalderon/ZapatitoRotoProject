import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import pool from '../../config/database.js';
import routes, { validarCliente } from './clienteVenta.routes.js';

const datos = { tipo: 'Privado', documento: '20999999991', nombre: 'Cliente de prueba' };
async function servidor(t) {
  const queryAnterior = pool.query.bind(pool);
  t.mock.method(pool, 'query', async (sql, params) => /FROM usuario u/.test(sql)
    ? { rows: [{ id_usuario: 7, activo: true, roles: ['Ventas'], debe_cambiar_password: false }] }
    : queryAnterior(sql, params));
  const app = express();
  app.use(express.json(), (req, _res, next) => {
    req.session = { idUsuario: 7 };
    req.usuario = { id_usuario: 7, roles: ['Ventas'] };
    next();
  }, routes);
  app.use((error, _req, res, _next) => res.status(500).json({ mensaje: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  return async (url, body) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + url,
      body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    return { status: res.status, body: await res.json() };
  };
}

test('acepta borradores sin dirección y rechaza direcciones inválidas antes de consultar la BD', async t => {
  assert.equal(validarCliente(datos), undefined);
  for (const direccion of [23, {}, 'ab', 'x'.repeat(256)]) {
    assert.match(validarCliente({ ...datos, direccion }), /dirección/);
  }
  t.mock.method(pool, 'connect', () => { throw new Error('No debe consultar la BD'); });
  const pedir = await servidor(t);
  assert.equal((await pedir('/borradores', { ...datos, direccion: 'ab' })).status, 400);
});

test('guarda la dirección normalizada del cliente en la misma transacción del borrador', async t => {
  const consultas = [];
  t.mock.method(pool, 'connect', async () => ({
    release() { consultas.push({ sql: 'RELEASE' }); },
    async query(sql, params) {
      consultas.push({ sql, params });
      if (sql.startsWith('SELECT id_tipo_cliente')) return { rows: [{ id_tipo_cliente: 2 }] };
      if (sql.startsWith('SELECT id_cliente')) return { rows: [{ id_cliente: 3, razon_social_nombre: datos.nombre, direccion: 'Dirección anterior' }] };
      if (sql.includes('RETURNING id_orden_venta')) return { rows: [{ id_orden_venta: 18 }] };
      return { rows: [] };
    }
  }));
  const pedir = await servidor(t);
  const respuesta = await pedir('/borradores', { ...datos, direccion: '  Av.  Perú  123  ' });
  assert.equal(respuesta.status, 201);
  assert.equal(respuesta.body.id_orden_venta, 18);
  assert.deepEqual(consultas.find(c => c.sql.startsWith('UPDATE cliente')).params, [3, 'Av. Perú 123']);
  assert.equal(consultas.at(-2).sql, 'COMMIT');
  assert.equal(consultas.at(-1).sql, 'RELEASE');
  assert.equal(consultas.some(c => /comprobante_pago|kardex_movimiento|stock_sku/.test(c.sql)), false);
});

test('el documento y el borrador recuperan la dirección para reutilizarla en la interfaz', async t => {
  t.mock.method(pool, 'query', async sql => {
    assert.match(sql, /c\.direccion/);
    return { rows: [{ ...datos, direccion: 'Av. Perú 123' }] };
  });
  const pedir = await servidor(t);
  assert.equal((await pedir('/clientes/' + datos.documento)).body.cliente.direccion, 'Av. Perú 123');
  assert.equal((await pedir('/borradores/18/cliente')).body.direccion, 'Av. Perú 123');
});
