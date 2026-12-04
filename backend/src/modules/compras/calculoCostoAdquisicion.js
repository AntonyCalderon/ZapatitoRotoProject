import { calcularImportes } from '../../shared/calculoImportes.js';

// El costo registrado en Administración ya incluye IGV: el total de compra no aumenta.
export function calcularCostoAdquisicion(lineas, tasaIgv) {
  return calcularImportes(lineas, tasaIgv, { igvIncluido: true });
}
