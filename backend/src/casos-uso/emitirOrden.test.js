import test from 'node:test';
import assert from 'node:assert/strict';
import pool from '../config/database.js';
import { procesarEmision } from './emitirOrden.js';

function simularBase(t, estado = 'BORRADOR') {
  const consultas = [];
  t.mock.method(pool, 'connect', async () => ({
    release() {},
    async query(sql, params) {
      consultas.push({ sql, params });
      if (sql.includes('SELECT estado, id_proveedor')) return { rows: [{ estado, id_proveedor: 3 }] };
      if (sql.startsWith('SELECT id_proveedor')) return { rows: [{ razon_social: 'Proveedor de prueba', ruc: '20999999991', direccion: 'Av. Perú 123' }] };
      if (sql.includes('FROM detalle_orden_compra d')) return { rows: [{ id_sku: 1, codigo_sku: 'COL-MAR-39',
        nombre_modelo: 'Colorado', nombre_color: 'Marrón', numero_talla: '39', cantidad: 12,
        activo: true, anterior: '220.00', costo: '220.00' }] };
      if (sql.includes("clave='LOTE_MINIMO_PARES'")) return { rows: [{ valor: '12' }] };
      if (sql.includes('FROM parametro_sistema')) return { rows: [{ tasa: '0.1800' }] };
      if (sql.includes('INSERT INTO correlativo_documento')) return { rows: [{ anio: 2026, ultimo_numero: 1 }] };
      return { rows: [] };
    }
  }));
  return consultas;
}

test('la emisión guarda la versión con IGV incluido y conserva subtotal más impuesto igual a total', async t => {
  const consultas = simularBase(t);
  const revision = await procesarEmision(7, 3, null);
  assert.equal(revision.total, '2640.00');
  await procesarEmision(7, 3, { version: revision.version, origenes: [] });
  const actualizacion = consultas.find(c => c.sql.startsWith('UPDATE orden_compra SET estado'));
  const documento = JSON.parse(actualizacion.params[4]);
  assert.equal(documento.costosIncluyenIgv, true);
  assert.equal(documento.lineas[0].importe, '2640.00');
  assert.equal(documento.subtotal, '2237.29');
  assert.equal(documento.igv, '402.71');
  assert.equal(actualizacion.params[3], '2640.00');
  assert.equal(consultas.some(c => /stock_sku|kardex_movimiento/.test(c.sql)), false);
});

test('una orden ya emitida se rechaza antes de actualizar importes o su copia histórica', async t => {
  const consultas = simularBase(t, 'EMITIDA');
  await assert.rejects(procesarEmision(7, 3, { version: 'anterior', origenes: [] }), { status: 409 });
  assert.equal(consultas.some(c => c.sql.startsWith('UPDATE')), false);
  assert.equal(consultas.at(-1).sql, 'ROLLBACK');
});
