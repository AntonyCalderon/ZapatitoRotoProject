import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import pool from '../../config/database.js';
import { validarProveedor } from './proveedor.service.js';
import { guardarProveedorPrincipal } from './proveedor.repository.js';
import { crearBorrador } from '../ordenes-compra/ordenCompra.repository.js';
import routes from './proveedor.routes.js';

const datos = { razon_social: 'Proveedor de prueba', ruc: '20999999999', direccion: 'Dirección de prueba', telefono: '', correo: '' };

test('valida campos requeridos, límites y formatos antes de guardar', () => {
  assert.deepEqual(validarProveedor({ ...datos, razon_social: ' Proveedor de prueba ' }), { ...datos, telefono: null, correo: null });
  for (const caso of [null, [], {}, { ...datos, ruc: '123' }, { ...datos, ruc: 'abcdefghijk' },
    { ...datos, direccion: ' ' }, { ...datos, razon_social: 'x'.repeat(161) },
    { ...datos, correo: 'no-es-correo' }, { ...datos, telefono: '1'.repeat(21) }]) {
    assert.throws(() => validarProveedor(caso), { status: 400 });
  }
});

test('reutiliza el proveedor por RUC y reasigna exclusivamente los borradores en una transacción', async () => {
  const llamadas = [], release = () => llamadas.push({ sql: 'RELEASE' });
  const db = { release, async query(sql, params) {
    llamadas.push({ sql, params });
    if (sql.startsWith('SELECT id_proveedor FROM proveedor')) return { rows: [{ id_proveedor: 7 }] };
    if (sql.includes('RETURNING id_proveedor')) return { rows: [{ ...datos, id_proveedor: 7 }] };
    return { rows: [] };
  } };
  const proveedor = await guardarProveedorPrincipal(validarProveedor(datos), { connect: async () => db });
  assert.equal(proveedor.id_proveedor, 7);
  assert.ok(llamadas.some(({ sql }) => sql.includes('pg_advisory_xact_lock')));
  const actualizacion = llamadas.find(({ sql }) => sql.startsWith('UPDATE orden_compra'));
  assert.match(actualizacion.sql, /WHERE estado='BORRADOR'/);
  assert.deepEqual(actualizacion.params, [7]);
  assert.equal(llamadas.at(-2).sql, 'COMMIT');
  assert.equal(llamadas.at(-1).sql, 'RELEASE');
});

test('revierte los cambios y libera la conexión si falla el guardado', async () => {
  const sqls = [];
  const db = { release() { sqls.push('RELEASE'); }, async query(sql) {
    sqls.push(sql);
    if (sql.startsWith('SELECT id_proveedor')) return { rows: [] };
    if (sql.startsWith('INSERT INTO proveedor')) throw new Error('Fallo simulado');
    return { rows: [] };
  } };
  await assert.rejects(guardarProveedorPrincipal(validarProveedor(datos), { connect: async () => db }), /Fallo simulado/);
  assert.deepEqual(sqls.slice(-2), ['ROLLBACK', 'RELEASE']);
  assert.ok(!sqls.some(sql => sql.startsWith('UPDATE orden_compra')));
});

test('crear borrador asigna el proveedor configurado y permite que todavía no exista', async () => {
  for (const idProveedor of [null, 7]) {
    const sqls = [];
    const db = { release() {}, async query(sql, params) {
      sqls.push(sql);
      if (sql.startsWith('INSERT INTO orden_compra')) {
        assert.match(sql, /SELECT id_proveedor FROM proveedor WHERE es_principal/);
        assert.deepEqual(params, [3]);
        return { rows: [{ id_orden_compra: 12, id_proveedor: idProveedor, estado: 'BORRADOR' }] };
      }
      return { rows: [] };
    } };
    const orden = await crearBorrador(3, { connect: async () => db });
    assert.equal(orden.id_proveedor, idProveedor);
    assert.ok(sqls[1].includes('pg_advisory_xact_lock'));
    assert.equal(sqls.at(-1), 'COMMIT');
  }
});

test('API del proveedor exige Administrador y admite consultar sin proveedor configurado', async t => {
  let operaciones = 0;
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.includes('FROM usuario u')) return { rows: [{ id_usuario: params[0], activo: true,
      debe_cambiar_password: false, roles: [params[0] === 1 ? 'Administrador' : 'Compras'] }] };
    operaciones++;
    return { rows: [] };
  });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.session = { idUsuario: Number(req.headers['x-usuario']) }; next(); });
  app.use('/api/proveedores', routes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const solicitar = (usuario, method = 'GET', body) => fetch(`http://127.0.0.1:${server.address().port}/api/proveedores/principal`, {
    method, headers: { 'x-usuario': String(usuario), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });
  assert.equal((await solicitar(0)).status, 401);
  assert.equal((await solicitar(2)).status, 403);
  assert.equal((await solicitar(2, 'PUT', datos)).status, 403);
  assert.equal(operaciones, 0);
  const respuesta = await solicitar(1);
  assert.equal(respuesta.status, 200);
  assert.deepEqual(await respuesta.json(), { proveedor: null });
  assert.equal((await solicitar(1, 'PUT', { ...datos, ruc: '0' })).status, 400);
  assert.equal(operaciones, 1);
});
