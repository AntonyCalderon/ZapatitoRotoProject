import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararRevision, validarOrigenes } from './emision.domain.js';
import { pdfOrden } from './ordenPdf.js';
import { textoPdf } from '../../../test/helpers/pdfTexto.js';

const proveedor = { razon_social: 'Proveedor (Lima)', ruc: '20123456789', direccion: 'Av. Perú 10' };
const producto = { codigo_sku: 'CAT-01', activo: true, cantidad: 12, costo: '12.34',
  anterior: '11.00', importe: '148.08', nombre_modelo: 'Bota', nombre_color: 'Negro', numero_talla: '42' };

test('consolida solo referencias válidas y admite reposición sin referencia', () => {
  assert.deepEqual(validarOrigenes([{tipo:'Reposicion', referencia:''}]), [{tipo:'Reposicion', referencia:null}]);
  assert.throws(() => validarOrigenes([{tipo:'Contrato', referencia:' '}]), {status:400});
  assert.throws(() => validarOrigenes(null), {status:400});
});

test('emite usando el costo con IGV incluido sin añadir impuesto al total', () => {
  const r = prepararRevision(proveedor, [producto], 12, '0.18');
  assert.deepEqual(r.avisos, []);
  assert.equal(r.subtotal,'125.49');
  assert.equal(r.igv,'22.59');
  assert.equal(r.total,'148.08');
  assert.equal(r.costosIncluyenIgv, true);
  assert.notEqual(r.version, prepararRevision(proveedor, [{ ...producto, costo:'13.00', importe:'156.00' }],12,'0.18').version);
});
test('informa los requisitos pendientes y respeta el mínimo configurable', () => {
  const r = prepararRevision(null, [{ ...producto, activo:false, costo:null, importe:null }], 13, '0.18');
  assert.equal(r.total,null);
  assert.equal(r.avisos.length,4);
  assert.match(prepararRevision(proveedor, [],12,'0.18').avisos.join(' '), /Agrega productos/);
});
test('PDF multipágina conserva importes y excluye información interna', async () => {
  const orden = {codigo:'OC-2026-001', fecha:'19/11/2026', total:'14808.00',
    documento_emitido:{ proveedor, pares:1200, lineas:Array(100).fill(producto), contrato:'PRIVADO' }};
  const buffer = await pdfOrden(orden);
  const pdf = buffer.toString('latin1');
  const texto = textoPdf(buffer);
  assert.ok(pdf.startsWith('%PDF-1.4'));
  const paginas = (pdf.match(/\/Type \/Page\b/g) || []).length;
  assert.ok(paginas > 1);
  assert.equal((texto.match(/CÓDIGO SKU/g) || []).length, paginas);
  assert.equal((texto.match(/CAT-01/g) || []).length, 100);
  assert.ok(texto.includes('S/ 14,808.00'));
  assert.ok(!texto.includes('PRIVADO'));
  const offset = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(offset,offset+4),'xref');
});
