import { MOTIVOS_NOTA_CREDITO } from './comprobante.domain.js';
import { documentoComercial } from '../../shared/pdf/documentoComercial.js';

const LEYENDA = 'REPRESENTACION INTERNA. NO VALIDO COMO COMPROBANTE ELECTRONICO ANTE SUNAT.';

export function pdfComprobante({ tipo, serie, numero, estado, fecha, documento_emitido: doc, referencia, motivo, sustento }) {
  const detalles = [];
  if (doc.documento_respaldo) detalles.push('Documento estatal: ' + (doc.documento_respaldo.tipo ?? '') + ' ' + doc.documento_respaldo.numero);
  if (referencia) detalles.push('Comprobante que modifica: ' + referencia,
    'Motivo: ' + motivo + ' - ' + (MOTIVOS_NOTA_CREDITO[motivo] ?? ''), 'Sustento: ' + sustento);
  detalles.push('Los precios por par y los importes del detalle no incluyen IGV.');
  return documentoComercial({
    titulo: tipo, codigo: serie + '-' + numero, fecha, area: 'Ventas',
    anulado: estado === 'Anulado', leyenda: LEYENDA, detalles,
    destinatario: { etiqueta: 'Cliente / entidad', nombre: doc.cliente.nombre,
      tipoDocumento: doc.cliente.tipo_documento, numeroDocumento: doc.cliente.numero_documento,
      direccion: doc.cliente.direccion },
    lineas: doc.lineas.map(l => ({ sku: l.codigo_sku, modelo: l.modelo, color: l.color,
      talla: Number(l.talla), cantidad: l.cantidad, precio: l.precio_unitario, importe: l.importe })),
    etiquetaPrecio: 'PRECIO / PAR', pares: doc.lineas.reduce((sum, l) => sum + Number(l.cantidad), 0),
    totales: [{ etiqueta: 'Op. gravada', valor: doc.subtotal },
      { etiqueta: 'IGV (' + (Number(doc.tasa_igv) * 100) + ' %)', valor: doc.igv },
      { etiqueta: 'Importe total', valor: doc.total }]
  });
}
