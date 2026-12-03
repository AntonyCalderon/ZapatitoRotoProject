import { inflateSync } from 'node:zlib';

// Lee el texto de los streams reales producidos por PDFKit con las fuentes estándar.
// Solo se utiliza en pruebas: permite verificar montos y contenido sin comparar píxeles.
export function textoPdf(buffer) {
  return [...buffer.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map(match => {
    const raw = Buffer.from(match[1], 'latin1');
    let stream;
    try { stream = inflateSync(raw).toString('latin1'); } catch { stream = raw.toString('latin1'); }
    return [...stream.matchAll(/\[([^\]]*)\]\s*TJ/g)].map(m =>
      [...m[1].matchAll(/<([0-9a-f]+)>/gi)].map(hex => Buffer.from(hex[1], 'hex').toString('latin1')).join('')
    ).join('\n');
  }).join('\n');
}
