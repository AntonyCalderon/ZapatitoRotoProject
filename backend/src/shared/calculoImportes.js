function aCentimos(importe) {
  if (typeof importe !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(importe)) {
    throw new RangeError('El importe debe expresarse en soles con hasta dos decimales.');
  }
  const [soles, decimales = ''] = importe.split('.');
  const centimos = BigInt(soles) * 100n + BigInt(decimales.padEnd(2, '0'));
  if (centimos === 0n) throw new RangeError('El importe debe ser mayor que cero.');
  return centimos;
}

function aSoles(centimos) {
  return `${centimos / 100n}.${(centimos % 100n).toString().padStart(2, '0')}`;
}

// Importes monetarios exactos. Compras desglosa el IGV incluido; Ventas lo agrega a su subtotal.
export function calcularImportes(lineas, tasaIgv, { igvIncluido = false } = {}) {
  if (typeof tasaIgv !== 'string' || !/^(?:0(?:\.\d{1,4})?|1(?:\.0{1,4})?)$/.test(tasaIgv)) {
    throw new RangeError('La tasa de IGV debe ser una fracción entre 0 y 1 con hasta cuatro decimales.');
  }
  const [entero, decimales = ''] = tasaIgv.split('.');
  const tasa = BigInt(entero) * 10_000n + BigInt(decimales.padEnd(4, '0'));
  let suma = 0n;
  let faltaCosto = false;
  const calculadas = lineas.map(linea => {
    if (!Number.isSafeInteger(linea.cantidad) || linea.cantidad < 1) {
      throw new RangeError('La cantidad de cada línea debe ser un entero positivo.');
    }
    if (linea.costoUnitario === null) {
      faltaCosto = true;
      return { ...linea, importe: null };
    }
    const importe = BigInt(linea.cantidad) * aCentimos(linea.costoUnitario);
    suma += importe;
    return { ...linea, importe: aSoles(importe) };
  });
  const divisor = 10_000n + tasa;
  const base = igvIncluido ? (suma * 10_000n + divisor / 2n) / divisor : suma;
  const igv = igvIncluido ? suma - base : (suma * tasa + 5_000n) / 10_000n;
  return {
    lineas: calculadas,
    subtotalConocido: aSoles(suma),
    igv: faltaCosto ? null : aSoles(igv),
    total: faltaCosto ? null : aSoles(igvIncluido ? suma : suma + igv),
    ...(igvIncluido ? { baseImponible: faltaCosto ? null : aSoles(base), costosIncluyenIgv: true } : {})
  };
}
