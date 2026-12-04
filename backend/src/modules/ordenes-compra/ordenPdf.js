import { documentoComercial } from '../../shared/pdf/documentoComercial.js';

export function pdfOrden({ codigo, fecha, total, documento_emitido: doc }) {
  const totales = doc.costosIncluyenIgv || doc.igv == null ? [] : [
    { etiqueta: 'Subtotal', valor: doc.subtotal }, { etiqueta: 'IGV', valor: doc.igv }
  ];
  return documentoComercial({
    titulo: 'Orden de compra', codigo, fecha, area: 'Compras',
    destinatario: { etiqueta: 'Proveedor', nombre: doc.proveedor.razon_social,
      tipoDocumento: 'RUC', numeroDocumento: doc.proveedor.ruc, direccion: doc.proveedor.direccion },
    lineas: doc.lineas.map(l => ({ sku: l.codigo_sku, modelo: l.nombre_modelo,
      color: l.nombre_color, talla: l.numero_talla, cantidad: l.cantidad, precio: l.costo, importe: l.importe })),
    etiquetaPrecio: 'COSTO / PAR', pares: doc.pares,
    detalles: doc.costosIncluyenIgv ? ['Los costos por par y el total de compra incluyen IGV.']
      : doc.igv == null ? [] : ['Los costos por par y los importes del detalle no incluyen IGV.'],
    totales: [...totales, { etiqueta: 'Total', valor: total }],
    leyenda: 'Orden de compra emitida por AyM Shafety. Este documento no es un comprobante de pago.'
  });
}
