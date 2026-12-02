import pool from '../../config/database.js';
import { recalcularPreciosVenta } from './precioVenta.repository.js';

const errorVenta = (status, mensaje) => Object.assign(new Error(mensaje), { status, publico: true });

export async function confirmarVenta(idVenta, idVendedor, base = pool) {
  const db = await base.connect();
  try {
    await db.query('BEGIN');
    const { rows: [venta] } = await db.query(`
      SELECT estado FROM orden_venta
      WHERE id_orden_venta = $1 AND id_usuario_vendedor = $2 FOR UPDATE`,
    [idVenta, idVendedor]);
    if (!venta) throw errorVenta(404, 'No se encontró el borrador.');
    if (venta.estado !== 'Borrador') throw errorVenta(409, 'Esta venta ya no es un borrador.');

    // Las confirmaciones concurrentes del mismo SKU consultan el saldo y las reservas en orden estable.
    await db.query(`
      SELECT s.id_sku FROM stock_sku s
      JOIN detalle_orden_venta d ON d.id_sku = s.id_sku
      WHERE d.id_orden_venta = $1 ORDER BY s.id_sku FOR UPDATE OF s`, [idVenta]);

    const calculo = await recalcularPreciosVenta(db, idVenta);
    if (!calculo.lineas.length) throw errorVenta(409, 'Agrega al menos un producto antes de confirmar.');
    const pendiente = calculo.lineas.find(linea => linea.motivo);
    if (pendiente) throw errorVenta(409, pendiente.motivo);
    if (calculo.total === null || calculo.subtotal === null || calculo.igv === null) {
      throw errorVenta(409, 'Completa el precio y el IGV antes de confirmar.');
    }
    const { rows: [confirmada] } = await db.query(`
      UPDATE orden_venta SET estado = 'Pendiente', fecha_confirmacion = now()
      WHERE id_orden_venta = $1
      RETURNING id_orden_venta, estado, fecha_confirmacion, total::text`, [idVenta]);
    await db.query('COMMIT');
    return { venta: confirmada };
  } catch (error) {
    await db.query('ROLLBACK');
    if (error.code === '22003') throw errorVenta(409, 'El importe calculado supera el límite admitido.');
    throw error;
  } finally {
    db.release();
  }
}
