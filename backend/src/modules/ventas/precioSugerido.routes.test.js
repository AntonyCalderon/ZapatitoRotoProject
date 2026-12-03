import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import pool from '../../config/database.js';
import router from './precioVenta.routes.js';

test('vista previa: protege permisos, valida filtros y devuelve solo precio final sin crear documentos', async t => {
  const consultas = [];
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.includes('FROM usuario u')) return { rows: [{ id_usuario: 1, activo: true, roles: [params[0] === 2 ? 'Almacen' : 'Ventas'] }] };
    consultas.push({ sql, params });
    return { rows: params[0] === 99 ? [] : [{ precio_con_igv: '145.00', motivo: null }] };
  });
  const app = express();
  app.use((req, _res, next) => { req.session = { idUsuario: Number(req.headers['x-usuario']) }; next(); });
  app.use('/api/ventas/precios', router);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const get = (ruta, usuario = 1) => fetch(`http://127.0.0.1:${server.address().port}/api/ventas/precios${ruta}`, { headers: { 'x-usuario': String(usuario) } });
  assert.equal((await get('/productos/1/precio?tipo=Estatal', 0)).status, 401);
  assert.equal((await get('/productos/1/precio?tipo=Estatal', 2)).status, 403);
  assert.equal((await get('/productos/1/precio?tipo=otro')).status, 400);
  assert.equal((await get('/productos/0/precio?tipo=Estatal')).status, 400);
  assert.equal(consultas.length, 0);
  for (const [tipo, segmento] of [['Estatal', 'B2G'], ['Privado', 'B2B'], ['Particular', 'B2C']]) {
    const respuesta = await get(`/productos/1/precio?tipo=${tipo}`);
    assert.equal(respuesta.status, 200);
    assert.deepEqual(await respuesta.json(), { precio_con_igv: '145.00', motivo: null });
    assert.deepEqual(consultas.at(-1).params, [1, segmento]);
    assert.match(consultas.at(-1).sql.trim(), /^SELECT/);
  }
  assert.equal((await get('/productos/99/precio?tipo=Estatal')).status, 404);
});
