import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfOrden } from '../../modules/ordenes-compra/ordenPdf.js';
import { pdfComprobante } from '../../modules/ventas/comprobantePdf.js';
import { textoPdf } from '../../../test/helpers/pdfTexto.js';

const doc = {
  cliente: { nombre: 'Municipalidad Provincial de Demostración (Prueba)',
    tipo_documento: 'RUC', numero_documento: '20999999991', direccion: 'Av. Perú 123, Lima' },
  documento_respaldo: { tipo: 'O/C', numero: 'OC-DEMO-001' },
  lineas: [{ codigo_sku: 'COL-MAR-39', modelo: 'Colorado (Edición Perú)', color: 'Marrón',
    talla: '39.0', cantidad: 6, precio_unitario: '250.00', importe: '1500.00' }],
  subtotal: '1500.00', tasa_igv: '0.18', igv: '270.00', total: '1770.00'
};
const venta = { tipo: 'Factura', serie: 'F001', numero: '00000001', fecha: '02/12/2026',
  estado: 'Emitido', documento_emitido: doc };

test('factura y boleta mantienen importes congelados, datos y acentos sin exponer costos', async () => {
  for (const tipo of ['Factura', 'Boleta']) {
    const copia = structuredClone(venta);
    copia.tipo = tipo;
    if (tipo === 'Boleta') {
      copia.serie = 'B001';
      copia.documento_emitido.documento_respaldo = null;
      copia.documento_emitido.cliente = { ...doc.cliente, tipo_documento: 'DNI', numero_documento: '00000000' };
    }
    copia.documento_emitido.lineas[0].costo = 'COSTO_CONFIDENCIAL';
    const original = structuredClone(copia);
    const texto = textoPdf(await pdfComprobante(copia));
    assert.match(texto, /Colorado \(Edición Perú\)/);
    assert.match(texto, /Marrón/);
    assert.match(texto, /S\/ 250\.00/);
    assert.match(texto, /Importe total\s+S\/ 1,770\.00/);
    assert.equal(texto.includes('COSTO_CONFIDENCIAL'), false);
    assert.equal(texto.includes('Documento estatal'), tipo === 'Factura');
    assert.deepEqual(copia, original);
  }
});

test('una nota conserva referencia, motivo y sustento; un comprobante anulado lo advierte', async () => {
  const texto = textoPdf(await pdfComprobante({ ...venta, tipo: 'Nota de crédito', serie: 'FC01',
    referencia: 'Factura F001-00000001', motivo: '02', sustento: 'RUC equivocado por error de registro.' }));
  assert.match(texto, /NOTA DE CRÉDITO/);
  assert.match(texto, /Comprobante que modifica: Factura F001-00000001/);
  assert.match(texto, /Anulación por error en el RUC/);
  assert.match(texto, /RUC equivocado por error de registro/);
  const anulado = textoPdf(await pdfComprobante({ ...venta, estado: 'Anulado' }));
  assert.match(anulado, /ANULADO/);
  assert.match(anulado, /NO VALIDO COMO COMPROBANTE ELECTRONICO ANTE SUNAT/);
});

test('las órdenes anteriores sin desglose de IGV conservan su total sin inventar impuestos', async () => {
  const pdf = await pdfOrden({ codigo: 'OC-ANTERIOR', fecha: '01/11/2026', total: '1500.00',
    documento_emitido: { proveedor: { razon_social: 'Proveedor de prueba', ruc: '20999999991', direccion: 'Av. Perú 123' },
      pares: 6, lineas: [{ codigo_sku: 'COL-MAR-39', nombre_modelo: 'Colorado', nombre_color: 'Marrón',
        numero_talla: '39', cantidad: 6, costo: '250.00', importe: '1500.00' }] } });
  const texto = textoPdf(pdf);
  assert.match(texto, /Total\s+S\/ 1,500\.00/);
  assert.equal(texto.includes('Subtotal'), false);
  assert.equal(texto.includes('IGV'), false);
});

test('una compra nueva muestra solo su total incluido y una antigua conserva su desglose', async () => {
  const orden = { codigo: 'OC-PRUEBA', fecha: '04/12/2026', total: '440.00', documento_emitido: {
    proveedor: { razon_social: 'Proveedor de prueba', ruc: '20999999991', direccion: 'Av. Perú 123' },
    pares: 2, costosIncluyenIgv: true, subtotal: '372.88', igv: '67.12',
    lineas: [{ codigo_sku: 'COL-MAR-39', nombre_modelo: 'Colorado', nombre_color: 'Marrón',
      numero_talla: '39', cantidad: 2, costo: '220.00', importe: '440.00' }]
  } };
  const copia = structuredClone(orden);
  const nuevo = textoPdf(await pdfOrden(orden));
  assert.match(nuevo, /incluyen IGV/);
  assert.match(nuevo, /Total\s+S\/ 440\.00/);
  assert.equal(nuevo.includes('S/ 67.12'), false);
  assert.equal(nuevo.includes('Subtotal'), false);
  const anterior = structuredClone(orden);
  delete anterior.documento_emitido.costosIncluyenIgv;
  anterior.total = '519.20';
  anterior.documento_emitido.subtotal = '440.00';
  anterior.documento_emitido.igv = '79.20';
  const legado = textoPdf(await pdfOrden(anterior));
  assert.match(legado, /Total\s+S\/ 519\.20/);
  assert.match(legado, /IGV\s+S\/ 79\.20/);
  assert.deepEqual(orden, copia);
});
