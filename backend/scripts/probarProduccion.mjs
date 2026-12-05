import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import argon2 from 'argon2';
import pool from '../src/config/database.js';

// Prueba HTTP real del ensamblado de producción, con PostgreSQL sustituido solo en esta prueba.
// No consulta, migra ni modifica la base local. Requiere npm run build antes de ejecutarse.
process.env.NODE_ENV = 'production';
process.env.RAILWAY_ENVIRONMENT_ID = 'entorno-railway-exclusivo-de-prueba';
process.env.SESSION_SECRET = 'secreto-exclusivo-para-pruebas-de-produccion-2026';
const sesiones = new Map();
const consultarOriginal = pool.query;
let servidor, base, hash, app;
const password = 'Clave-exclusiva-QA-produccion-2026';
const indice = readFileSync(new URL('../../frontend/dist/index.html', import.meta.url), 'utf8');

before(async () => {
  hash = await argon2.hash(password, { type: argon2.argon2id });
  pool.query = async (sql, valores = []) => {
    if (sql.includes('to_regclass')) return { rows: [{ to_regclass: 'session' }] };
    if (sql.startsWith('DELETE FROM "session"')) {
      sesiones.delete(valores[0]); return { rows: [] };
    }
    if (sql.startsWith('INSERT INTO "session"')) {
      sesiones.set(valores[2], structuredClone(valores[0])); return { rows: [{ sid: valores[2] }] };
    }
    if (sql.startsWith('SELECT sess FROM "session"')) {
      const sess = sesiones.get(valores[0]); return { rows: sess ? [{ sess }] : [] };
    }
    if (sql.startsWith('UPDATE "session"')) return { rows: [] };
    if (sql.includes('FROM usuario u')) return { rows: valores[0] === 'ventas@qa.invalid' || valores[0] === 1 ? [{
      id_usuario: 1, nombre: 'Ventas QA', correo: 'ventas@qa.invalid', activo: true,
      password_hash: hash, roles: ['Ventas'], debe_cambiar_password: false
    }] : [] };
    throw new Error('Consulta no prevista en la prueba de producción.');
  };
  app = (await import('../src/app.js')).default;
  servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(async () => {
  if (servidor) await new Promise(resolve => servidor.close(resolve));
  pool.query = consultarOriginal;
  await pool.end();
});

const pedir = (ruta, opciones) => fetch(base + ruta, opciones);
const login = (ip, clave = 'incorrecta', encabezados = {}) => pedir('/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Real-IP': ip,
    'X-Forwarded-Proto': 'https', ...encabezados },
  body: JSON.stringify({ correo: 'ventas@qa.invalid', password: clave })
});

test('sirve la compilación real y permite recargar rutas profundas de React Router', async () => {
  for (const ruta of ['/', '/login', '/ventas', '/ventas/confirmadas/1', '/compras/historico']) {
    const res = await pedir(ruta, { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200, ruta);
    assert.match(res.headers.get('Content-Type'), /text\/html/);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.equal(await res.text(), indice);
  }
  const recurso = indice.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
  const res = await pedir(recurso);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Content-Type'), /javascript/);
  assert.notEqual(await res.text(), indice);
});

test('mantiene los errores y las rutas /api separados del fallback HTML', async () => {
  for (const metodo of ['GET', 'POST']) {
    const res = await pedir('/api/no-existe', { method: metodo, headers: { Accept: 'text/html' } });
    assert.equal(res.status, 404);
    assert.match(res.headers.get('Content-Type'), /application\/json/);
    assert.equal((await res.json()).mensaje, 'La ruta solicitada no existe.');
  }
  const sinSesion = await pedir('/api/auth/me');
  assert.equal(sinSesion.status, 401);
  assert.match(sinSesion.headers.get('Content-Type'), /application\/json/);
  const jsonInvalido = await pedir('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{'
  });
  assert.equal(jsonInvalido.status, 400);
  assert.match(jsonInvalido.headers.get('Content-Type'), /application\/json/);
  assert.equal(jsonInvalido.headers.get('X-Content-Type-Options'), 'nosniff');
});

test('no sirve archivos privados ni devuelve HTML por recursos ausentes', async () => {
  for (const ruta of ['/.env', '/%2eenv', '/.git/config', '/backend/.env', '/package.json', '/assets/ausente.js']) {
    const res = await pedir(ruta);
    assert.equal(res.status, 404, ruta);
    assert.notEqual(await res.text(), indice);
  }
});

test('conserva Helmet, CSP y HSTS en el HTML publicado', async () => {
  const res = await pedir('/');
  assert.equal(res.headers.get('X-Powered-By'), null);
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.match(res.headers.get('Content-Security-Policy'), /script-src 'self'/);
  assert.match(res.headers.get('Content-Security-Policy'), /upgrade-insecure-requests/);
  assert.match(res.headers.get('Strict-Transport-Security'), /max-age=31536000/);
});

test('reconoce HTTPS del proxy y guarda la cookie Secure, HttpOnly y SameSite=Lax', async () => {
  assert.equal(app.get('trust proxy'), 1);
  const res = await login('203.0.113.50', password);
  assert.equal(res.status, 200);
  const cookie = res.headers.get('Set-Cookie');
  assert.match(cookie, /; Secure/);
  assert.match(cookie, /; HttpOnly/);
  assert.match(cookie, /; SameSite=Lax/);
  const sesion = await pedir('/api/auth/me', {
    headers: { Cookie: cookie.split(';')[0], 'X-Forwarded-Proto': 'https' }
  });
  assert.equal(sesion.status, 200);
  assert.deepEqual((await sesion.json()).usuario.roles, ['Ventas']);
  const directo = await login('203.0.113.51', password, { 'X-Forwarded-Proto': 'http' });
  assert.equal(directo.status, 200);
  assert.equal(directo.headers.get('Set-Cookie'), null);
});

test('el limitador usa X-Real-IP del edge y no cambia al variar la cadena de proxies', async () => {
  for (let i = 0; i < 5; i++) {
    const res = await login('203.0.113.60', 'incorrecta', { 'X-Forwarded-For': `192.0.2.${i + 1}, 10.0.0.1` });
    assert.equal(res.status, 401);
  }
  const bloqueada = await login('203.0.113.60', 'incorrecta', { 'X-Forwarded-For': '192.0.2.99' });
  assert.equal(bloqueada.status, 429);
  assert.match((await bloqueada.json()).mensaje, /Demasiados intentos/);
  assert.ok(Number(bloqueada.headers.get('Retry-After')) > 0);
  assert.equal((await login('203.0.113.61', password)).status, 200);
});

test('una cabecera X-Real-IP inválida no permite elegir la clave mediante X-Forwarded-For', async () => {
  for (let i = 0; i < 5; i++) {
    assert.equal((await login('no-es-una-ip', 'incorrecta', { 'X-Forwarded-For': `192.0.2.${i + 1}` })).status, 401);
  }
  assert.equal((await login('otra-ip-invalida', 'incorrecta', { 'X-Forwarded-For': '192.0.2.99' })).status, 429);
});
