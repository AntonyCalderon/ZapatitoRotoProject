import pool from '../../config/database.js';

const campos = 'id_proveedor, razon_social, ruc, direccion, telefono, correo';

export async function consultarProveedorPrincipal(conexion = pool) {
  const { rows: [proveedor] } = await conexion.query(`SELECT ${campos} FROM proveedor WHERE es_principal`);
  return proveedor ?? null;
}

export async function guardarProveedorPrincipal(datos, base = pool) {
  const db = await base.connect();
  try {
    await db.query('BEGIN');
    await db.query("SELECT pg_advisory_xact_lock(hashtext('proveedor_principal'))");
    const { rows: [existente] } = await db.query(
      'SELECT id_proveedor FROM proveedor WHERE ruc = $1 FOR UPDATE', [datos.ruc]
    );
    await db.query('UPDATE proveedor SET es_principal = FALSE WHERE es_principal');
    const valores = [datos.razon_social, datos.ruc, datos.direccion, datos.telefono, datos.correo];
    const { rows: [proveedor] } = existente
      ? await db.query(`UPDATE proveedor SET razon_social=$1, ruc=$2, direccion=$3, telefono=$4, correo=$5,
          es_principal=TRUE WHERE id_proveedor=$6 RETURNING ${campos}`, [...valores, existente.id_proveedor])
      : await db.query(`INSERT INTO proveedor (razon_social, ruc, direccion, telefono, correo, es_principal)
          VALUES ($1,$2,$3,$4,$5,TRUE) RETURNING ${campos}`, valores);
    // La configuración se aplica a los borradores; las compras emitidas conservan su proveedor.
    await db.query(`UPDATE orden_compra SET id_proveedor=$1
      WHERE estado='BORRADOR' AND id_proveedor IS DISTINCT FROM $1`, [proveedor.id_proveedor]);
    await db.query('COMMIT');
    return proveedor;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}
