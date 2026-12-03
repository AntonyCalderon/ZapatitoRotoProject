import { PDFDocument } from 'pdfkit';

const C = { tinta: '#17213B', tenue: '#66738A', acento: '#5545DE',
  fondo: '#F5F6FB', borde: '#E2E6F0', blanco: '#FFFFFF', rojo: '#B42336', rosa: '#FFF0F2' };
const M = 40, W = 515.28, LIMITE = 741;
const COLUMNAS = [100, 127, 48, 42, 98, 100.28];
const limpiar = valor => String(valor ?? '').replace(/\s+/gu, ' ').trim();
const soles = valor => 'S/ ' + Number(valor).toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});

/** Plantilla de impresión compartida: recibe la copia guardada, sin consultar ni recalcular la BD. */
export function documentoComercial({ titulo, codigo, fecha, area, destinatario, detalles = [],
  lineas, etiquetaPrecio, totales, pares, leyenda, anulado = false }) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: M, bufferPages: true, pdfVersion: '1.4',
      info: { Title: titulo + ' ' + codigo, Author: 'AyM Shafety', Subject: area } });
    const partes = [];
    pdf.on('data', parte => partes.push(parte));
    pdf.on('error', reject);
    pdf.on('end', () => resolve(Buffer.concat(partes)));
    const fuente = (size = 9, bold = false, color = C.tinta) =>
      pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
    function texto(valor, x, y, width, { size = 9, bold = false, color = C.tinta, ...resto } = {}) {
      fuente(size, bold, color).text(limpiar(valor), x, y, { width, lineGap: 2, ...resto });
    }
    const alto = (valor, width, size = 9, bold = false) =>
      fuente(size, bold).heightOfString(limpiar(valor), { width, lineGap: 2 });
    const raya = y => pdf.moveTo(M, y).lineTo(M + W, y).lineWidth(0.6).stroke(C.borde);
    let y;
    function encabezado() {
      pdf.rect(0, 0, pdf.page.width, 7).fill(C.acento);
      texto('AyM Shafety', M, 35, 270, { size: 23, bold: true });
      texto('GESTIÓN COMERCIAL', M, 66, 270, { size: 8, color: C.tenue });
      texto(area.toUpperCase(), M, 86, 270, { size: 8, color: C.acento, bold: true });
      pdf.roundedRect(335, 30, 220.28, 73, 8).fill(C.fondo);
      texto(titulo.toUpperCase(), 349, 42, 192, { size: 11, bold: true });
      texto(codigo, 349, 64, 192, { size: 15, bold: true, color: C.acento });
      texto('Fecha de emisión: ' + fecha, 349, 87, 192, { size: 8, color: C.tenue });
      y = 123;
      if (anulado) {
        pdf.roundedRect(M, y, W, 28, 5).fill(C.rosa);
        texto('ANULADO - Este comprobante fue anulado con una nota de crédito.', M + 12, y + 9,
          W - 24, { size: 8, bold: true, color: C.rojo });
        y += 40;
      }
    }
    function nuevaPagina() { pdf.addPage(); encabezado(); }
    function cabeceraTabla(continuacion = false) {
      texto(continuacion ? 'DETALLE DE PRODUCTOS / CONTINUACIÓN' : 'DETALLE DE PRODUCTOS',
        M, y, W, { size: 8, bold: true, color: C.tenue });
      y += 20;
      pdf.rect(M, y, W, 29).fill(C.tinta);
      let x = M;
      ['CÓDIGO SKU', 'PRODUCTO / COLOR', 'TALLA', 'PARES', etiquetaPrecio, 'IMPORTE'].forEach((label, i) => {
        texto(label, x + 8, y + 10, COLUMNAS[i] - 16, { size: 7, color: C.blanco, bold: true });
        x += COLUMNAS[i];
      });
      y += 29;
    }
    try {
      encabezado();
      const anchoNombre = W - 155;
      const altoNombre = alto(destinatario.nombre, anchoNombre, 11, true);
      const direccion = 'Dirección: ' + (destinatario.direccion || 'No registrada');
      const altoTarjeta = 50 + altoNombre + alto(direccion, W - 28);
      pdf.roundedRect(M, y, W, altoTarjeta, 8).fill(C.fondo);
      texto(destinatario.etiqueta.toUpperCase(), M + 14, y + 13, anchoNombre,
        { size: 7.5, color: C.tenue, bold: true });
      texto(destinatario.nombre, M + 14, y + 32, anchoNombre, { size: 11, bold: true });
      texto(destinatario.tipoDocumento, 425, y + 13, 116, { size: 7.5, color: C.tenue, bold: true });
      texto(destinatario.numeroDocumento, 425, y + 32, 116, { size: 10, bold: true });
      texto(direccion, M + 14, y + 39 + altoNombre, W - 28, { color: C.tenue });
      y += altoTarjeta + 15;
      for (const detalle of detalles) {
        const altura = alto(detalle, W, 8.5);
        if (y + altura > LIMITE - 60) nuevaPagina();
        texto(detalle, M, y, W, { size: 8.5, color: C.tenue });
        y += altura + 6;
      }
      y += 8;
      cabeceraTabla();
      lineas.forEach((linea, indice) => {
        const valores = [linea.sku, linea.modelo, linea.talla, linea.cantidad,
          soles(linea.precio), soles(linea.importe)];
        const alturas = valores.map((v, i) => alto(v, COLUMNAS[i] - 16, i === 0 ? 8 : 9, i === 1));
        alturas[1] += 5 + alto(linea.color, COLUMNAS[1] - 16, 8);
        const alturaFila = Math.max(43, ...alturas.map(h => h + 22));
        if (y + alturaFila > LIMITE) { nuevaPagina(); cabeceraTabla(true); }
        if (indice % 2 === 0) pdf.rect(M, y, W, alturaFila).fill('#FAFBFE');
        let x = M;
        valores.forEach((valor, i) => {
          texto(valor, x + 8, y + 11, COLUMNAS[i] - 16, { size: i === 0 ? 8 : 9, bold: i === 1 });
          if (i === 1) texto(linea.color, x + 8, y + 16 + alto(linea.modelo, COLUMNAS[1] - 16, 9, true),
            COLUMNAS[1] - 16, { size: 8, color: C.tenue });
          x += COLUMNAS[i];
        });
        y += alturaFila;
        raya(y);
      });
      const alturaTotales = 28 + totales.length * 29;
      y += 20;
      if (y + alturaTotales > LIMITE) nuevaPagina();
      texto('RESUMEN DEL DOCUMENTO', M, y + 8, 230, { size: 8, bold: true, color: C.tenue });
      texto(pares + ' pares en total', M, y + 29, 230, { size: 12, bold: true });
      texto('Moneda: soles (PEN)', M, y + 50, 230, { color: C.tenue });
      const tx = M + W - 253;
      pdf.roundedRect(tx, y, 253, alturaTotales, 8).fill(C.fondo);
      totales.forEach((total, i) => {
        const ultimo = i === totales.length - 1, ty = y + 14 + i * 29;
        if (ultimo && i > 0) pdf.moveTo(tx + 14, ty - 7).lineTo(M + W - 14, ty - 7).stroke(C.borde);
        texto(total.etiqueta, tx + 14, ty, 103,
          { size: ultimo ? 11 : 9, bold: ultimo, color: ultimo ? C.acento : C.tenue });
        texto(soles(total.valor), tx + 117, ty, 122,
          { size: ultimo ? 11 : 9, bold: ultimo, align: 'right', color: ultimo ? C.acento : C.tinta });
      });
      const paginas = pdf.bufferedPageRange();
      for (let pagina = paginas.start; pagina < paginas.start + paginas.count; pagina++) {
        pdf.switchToPage(pagina);
        raya(768);
        texto(leyenda, M, 779, 407, { size: 7, color: C.tenue });
        texto('Página ' + (pagina + 1) + ' de ' + paginas.count, 467, 779, 88,
          { size: 7.5, color: C.tenue, align: 'right' });
      }
      pdf.end();
    } catch (error) { pdf.destroy(); reject(error); }
  });
}
