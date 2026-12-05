import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import session from 'express-session';
import argon2 from 'argon2';
import pool from '../../config/database.js';
import authRoutes from './auth.routes.js';
import { loginLimiter } from '../../middlewares/loginLimiter.js';

const consultarOriginal = pool.query;
const password = 'Clave-exclusiva-pruebas-123';
let hash, consultas = 0;
const ips = ['127.0.0.1', '203.0.113.10', '203.0.113.20'];

before(async () => { hash = await argon2.hash(password, { type: argon2.argon2id }); });
beforeEach(async () => {
  consultas = 0;
  for (const ip of ips) await loginLimiter.resetKey(ip);
  // Se ejecutan el controlador, servicio, Argon2 y sesiones reales; no se conecta a PostgreSQL.
  pool.query = async (_sql, valores) => {
    consultas++;
    return { rows: valores[0] === 'ventas@qa.invalid' ? [{
      id_usuario: 1, nombre: 'Ventas QA', correo: 'ventas@qa.invalid',
      password_hash: hash, activo: true, roles: ['Ventas'], debe_cambiar_password: false
    }] : [] };
  };
});
after(async () => { pool.query = consultarOriginal; await pool.end(); });

async function servidor(t, { proxy = false } = {}) {
  const app = express();
  // Solo el servidor de esta prueba simula un proxy conocido en loopback.
  if (proxy) app.set('trust proxy', 'loopback');
  app.use(express.json());
  app.use(session({ secret: 'secreto-exclusivo-de-pruebas-login', resave: false, saveUninitialized: false }));
  app.use('/api/auth', authRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/auth`;
  return {
    app,
    pedir: (ruta, opciones) => fetch(url + ruta, opciones),
    login: ({ clave = 'incorrecta', correo = 'ventas@qa.invalid', ip, ipReal } = {}) => fetch(url + '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(ip ? { 'X-Forwarded-For': ip } : {}),
        ...(ipReal ? { 'X-Real-IP': ipReal } : {}) },
      body: JSON.stringify({ correo, password: clave })
    })
  };
}

test('permite cinco fallos por IP y bloquea el sexto antes de consultar credenciales', async t => {
  const { login } = await servidor(t);
  for (let i = 0; i < 5; i++) {
    const respuesta = await login({ correo: i % 2 ? 'otra@qa.invalid' : 'ventas@qa.invalid' });
    assert.equal(respuesta.status, 401);
  }
  const bloqueada = await login();
  assert.equal(bloqueada.status, 429);
  assert.match((await bloqueada.json()).mensaje, /Demasiados intentos de inicio de sesión/);
  assert.ok(Number(bloqueada.headers.get('Retry-After')) > 0);
  assert.ok(Number(bloqueada.headers.get('Retry-After')) <= 900);
  assert.match(bloqueada.headers.get('RateLimit-Policy'), /q=5; w=900/);
  assert.equal(consultas, 5);
  assert.equal((await login({ clave: password })).status, 429);
  assert.equal(consultas, 5);
});

test('los accesos exitosos no consumen intentos ni borran los fallos anteriores', async t => {
  const { login } = await servidor(t);
  for (let i = 0; i < 7; i++) {
    const respuesta = await login({ clave: password });
    assert.equal(respuesta.status, 200);
    assert.match(respuesta.headers.get('Set-Cookie'), /HttpOnly/);
    assert.equal((await respuesta.json()).usuario.roles[0], 'Ventas');
  }
  for (let i = 0; i < 3; i++) assert.equal((await login()).status, 401);
  assert.equal((await login({ clave: password })).status, 200);
  for (let i = 0; i < 2; i++) assert.equal((await login()).status, 401);
  assert.equal((await login()).status, 429);
});

test('el límite expira a los quince minutos y no requiere esperar realmente', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { login } = await servidor(t);
  for (let i = 0; i < 5; i++) assert.equal((await login()).status, 401);
  assert.equal((await login()).status, 429);
  t.mock.timers.tick(15 * 60 * 1000 - 1);
  assert.equal((await login()).status, 429);
  t.mock.timers.tick(2);
  assert.equal((await login()).status, 401);
});

test('el bloqueo no se aplica a consultar sesión, logout ni otras rutas', async t => {
  const { login, pedir } = await servidor(t);
  for (let i = 0; i < 5; i++) await login();
  assert.equal((await login()).status, 429);
  const sesion = await pedir('/me');
  assert.equal(sesion.status, 401);
  assert.equal(sesion.headers.get('RateLimit'), null);
  assert.equal((await pedir('/logout', { method: 'POST' })).status, 200);
  assert.equal((await pedir('/login')).status, 404);
});

test('no permite eludir el límite cambiando X-Forwarded-For sin proxy confiable', async t => {
  const { login, app } = await servidor(t);
  assert.equal(app.get('trust proxy'), false);
  for (let i = 0; i < 5; i++) await login();
  assert.equal((await login({ ip: '203.0.113.10' })).status, 429);
  assert.equal((await login({ ip: '203.0.113.20' })).status, 429);
  assert.equal((await login({ ipReal: '203.0.113.10' })).status, 429);
  assert.equal((await login({ ipReal: '203.0.113.20' })).status, 429);
  assert.equal(consultas, 5);
});

test('con un proxy conocido distingue las IP y mantiene sus contadores separados', async t => {
  const { login } = await servidor(t, { proxy: true });
  for (let i = 0; i < 5; i++) assert.equal((await login({ ip: ips[1] })).status, 401);
  assert.equal((await login({ ip: ips[1] })).status, 429);
  assert.equal((await login({ ip: ips[2] })).status, 401);
  assert.equal((await login({ ip: ips[2], clave: password })).status, 200);
});
