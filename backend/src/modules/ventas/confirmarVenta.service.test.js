import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirmarVenta } from './confirmarVenta.service.js';

function baseSimulada({ estado = 'Borrador', motivo = null } = {}) {
  const consultas = [];
  const db = {
    release() {},
    async query(sql, parametros) {
      consultas.push({ sql: sql.trim(), parametros });
      if (sql.includes('SELECT estado FROM orden_venta')) return { rows: [{ estado }] };
      if (sql.includes('SELECT s.id_sku FROM stock_sku')) return { rows: [{ id_sku: 4 }] };
      if (sql.includes('SELECT v.id_orden_venta, c.razon_social_nombre')) {
        return { rows: [{ id_orden_venta: 7, cliente: 'Cliente', segmento: 'B2B', tasa: '0.1800', margen: '20.00' }] };
      }
      if (sql.includes('WITH datos AS')) return { rows: [{
        id_detalle_venta: 3, id_sku: 4, codigo_sku: 'THR-NEG-40', modelo: 'Threshold',
        color: 'Negro', talla: '40', cantidad: 2, motivo, costo_unitario: '100.00',
        precio_unitario: motivo ? null : '120.00', importe: motivo ? null : '240.00',
        precio_con_igv: motivo ? null : '141.60'
      }] };
      if (sql.includes("UPDATE orden_venta SET estado = 'Pendiente'")) {
        return { rows: [{ id_orden_venta: 7, estado: 'Pendiente', fecha_confirmacion: '2026-12-02', total: '283.20' }] };
      }
      return { rows: [] };
    }
  };
  return { base: { connect: async () => db }, consultas };
}

test('confirma una venta calculada y reserva sus pares sin mover el Kardex', async () => {
  const { base, consultas } = baseSimulada();
  const resultado = await confirmarVenta(7, 12, base);
  assert.equal(resultado.venta.estado, 'Pendiente');
  assert.match(consultas.find(c => c.sql.includes('SELECT estado FROM orden_venta')).sql,
    /id_usuario_vendedor = \$2 FOR UPDATE/);
  assert.match(consultas.find(c => c.sql.includes('SELECT s.id_sku FROM stock_sku')).sql,
    /ORDER BY s.id_sku FOR UPDATE OF s/);
  assert.equal(consultas.at(-1).sql, 'COMMIT');
  assert.equal(consultas.some(c => c.sql.includes('kardex_movimiento')), false);
});

test('no confirma si el precio o el stock están pendientes', async () => {
  const { base, consultas } = baseSimulada({ motivo: 'Stock insuficiente.' });
  await assert.rejects(confirmarVenta(7, 12, base), error => error.status === 409 &&
    error.message === 'Stock insuficiente.');
  assert.equal(consultas.at(-1).sql, 'ROLLBACK');
  assert.equal(consultas.some(c => c.sql.includes("SET estado = 'Pendiente'")), false);
});

test('una venta ya confirmada no se confirma dos veces', async () => {
  const { base, consultas } = baseSimulada({ estado: 'Pendiente' });
  await assert.rejects(confirmarVenta(7, 12, base), error => error.status === 409);
  assert.equal(consultas.at(-1).sql, 'ROLLBACK');
});
