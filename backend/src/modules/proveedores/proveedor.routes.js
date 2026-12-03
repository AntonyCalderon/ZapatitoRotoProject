import { Router } from 'express';
import { requerirAutenticacion, autorizarRoles } from '../../middlewares/autorizarRoles.js';
import { consultarProveedorController, guardarProveedorController } from './proveedor.controller.js';

const router = Router();
router.use(requerirAutenticacion, autorizarRoles('Administrador'));
router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
router.get('/principal', consultarProveedorController);
router.put('/principal', guardarProveedorController);
export default router;
