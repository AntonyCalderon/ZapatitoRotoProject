import assert from 'node:assert/strict';
import test from 'node:test';
import { calcularCostoAdquisicion } from './calculoCostoAdquisicion.js';

test('el costo base incluye IGV y el total de compra solo multiplica pares por costo', () => {
  const calcular = (cantidad) => calcularCostoAdquisicion([{ cantidad, costoUnitario: '180.00' }], '0.18');
  assert.deepEqual(calcular(12), {
    lineas: [{ cantidad: 12, costoUnitario: '180.00', importe: '2160.00' }],
    subtotalConocido: '2160.00',
    igv: '329.49',
    total: '2160.00',
    baseImponible: '1830.51',
    costosIncluyenIgv: true
  });
  assert.equal(calcular(13).total, '2340.00');
});

test('conserva los importes conocidos mientras falta un costo', () => {
  const resultado = calcularCostoAdquisicion([
    { idSku: 10, cantidad: 2, costoUnitario: '180.00' },
    { idSku: 11, cantidad: 3, costoUnitario: null }
  ], '0.18');

  assert.deepEqual(resultado.lineas.map((linea) => linea.importe), ['360.00', null]);
  assert.equal(resultado.subtotalConocido, '360.00');
  assert.equal(resultado.igv, null);
  assert.equal(resultado.total, null);
});

test('rechaza costos inválidos antes de calcular', () => {
  for (const costoUnitario of ['0', '0.00', '-5', 'abc', '180.001']) {
    assert.throws(() => calcularCostoAdquisicion([{ cantidad: 1, costoUnitario }], '0.18'), RangeError);
  }
});

test('desglosa el impuesto incluido y redondea sin aumentar el total', () => {
  const resultado = calcularCostoAdquisicion([
    { cantidad: 1, costoUnitario: '0.02' },
    { cantidad: 1, costoUnitario: '0.03' }
  ], '0.1000');

  assert.equal(resultado.subtotalConocido, '0.05');
  assert.equal(resultado.igv, '0.00');
  assert.equal(resultado.total, '0.05');
  assert.equal(resultado.baseImponible, '0.05');
});

test('dos pares de 220 cuestan 440 y cuatro de 200 cuestan 800', () => {
  for (const [cantidad, costoUnitario, total] of [[2, '220.00', '440.00'], [4, '200.00', '800.00']]) {
    const resultado = calcularCostoAdquisicion([{ cantidad, costoUnitario }], '0.18');
    assert.equal(resultado.total, total);
    assert.equal(Number(resultado.baseImponible) + Number(resultado.igv), Number(total));
  }
});
