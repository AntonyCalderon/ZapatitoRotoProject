import assert from 'node:assert/strict';
import test from 'node:test';
import { calcularImportes } from './calculoImportes.js';

test('Ventas conserva el IGV adicional: dos pares a 275 sin IGV suman 649', () => {
  const resultado = calcularImportes([{ cantidad: 2, costoUnitario: '275.00' }], '0.18', { igvIncluido: false });
  assert.deepEqual([resultado.subtotalConocido, resultado.igv, resultado.total], ['550.00', '99.00', '649.00']);
  assert.equal(resultado.costosIncluyenIgv, undefined);
});

test('la tasa cero y los costos faltantes conservan el contrato en ambos modos', () => {
  for (const igvIncluido of [false, true]) {
    assert.equal(calcularImportes([{ cantidad: 2, costoUnitario: '220.00' }], '0', { igvIncluido }).total, '440.00');
    const parcial = calcularImportes([{ cantidad: 2, costoUnitario: '220.00' }, { cantidad: 1, costoUnitario: null }], '0.18', { igvIncluido });
    assert.equal(parcial.subtotalConocido, '440.00');
    assert.equal(parcial.total, null);
    assert.equal(parcial.igv, null);
  }
});

test('rechaza tasas y cantidades inválidas sin producir totales', () => {
  for (const tasa of [null, '-0.18', '1.01', '0.12345']) {
    assert.throws(() => calcularImportes([{ cantidad: 2, costoUnitario: '220.00' }], tasa), RangeError);
  }
  for (const cantidad of [0, -1, 1.5, '2']) {
    assert.throws(() => calcularImportes([{ cantidad, costoUnitario: '220.00' }], '0.18'), RangeError);
  }
});
