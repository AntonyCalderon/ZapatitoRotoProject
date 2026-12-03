import { obtenerProveedor, registrarProveedor } from './proveedor.service.js';

function responderError(res, error) {
  if (error.status === 400) return res.status(400).json({ mensaje: error.message });
  if (error.code === '23505') return res.status(409).json({ mensaje: 'El RUC ya fue registrado. Actualiza la pantalla e inténtalo nuevamente.' });
  console.error('Error al gestionar el proveedor:', error);
  return res.status(500).json({ mensaje: 'No se pudo procesar el proveedor.' });
}

export async function consultarProveedorController(_req, res) {
  try { return res.json({ proveedor: await obtenerProveedor() }); }
  catch (error) { return responderError(res, error); }
}

export async function guardarProveedorController(req, res) {
  try {
    const proveedor = await registrarProveedor(req.body);
    return res.json({ mensaje: 'Proveedor guardado correctamente.', proveedor });
  } catch (error) { return responderError(res, error); }
}
