/*
@file app.js
@description Punto de entrada del backend AyM Shafety.

Configura Express, registra las rutas HTTP e inicia el servidor.
*/

import express from 'express';
import helmet from 'helmet';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { configurarProxy } from './config/proxy.js';
import { servirFrontendProduccion } from './middlewares/frontendProduccion.js';
import inventarioRoutes from './modules/almacen/inventario.routes.js';
import recepcionRoutes from './modules/almacen/recepcion.routes.js';
import { instalarErroresApi } from './middlewares/erroresApi.js';
import 'dotenv/config';

import margenRoutes from './modules/margenes/margen.routes.js';

import pendientesRoutes from './modules/almacen/pendientes.routes.js';
import ordenCompraRoutes from './modules/ordenes-compra/ordenCompra.routes.js';

import costoBaseRoutes from './modules/costos-base/costoBase.routes.js';

import authRoutes from './modules/auth/auth.routes.js';
import usuarioRoutes from './modules/usuarios/usuario.routes.js';
import { sessionMiddleware } from './config/session.js';

// import para el seleccionar y agregar de modelos
import modeloRoutes from './modules/modelos/modelo.routes.js';
import tallaRoutes from './modules/tallas/talla.routes.js';
import colorRoutes from './modules/colores/color.routes.js';
import productoSkuRoutes from './modules/productos-sku/productoSku.routes.js';
import costoAdquisicionRoutes from './modules/compras/costoAdquisicion.routes.js';
import despachoRoutes from './modules/almacen/despacho.routes.js';
import salidaRoutes from './modules/almacen/salida.routes.js';
import clienteVentaRoutes from './modules/ventas/clienteVenta.routes.js';
import precioVentaRoutes from './modules/ventas/precioVenta.routes.js';
import ventaConfirmadaRoutes from './modules/ventas/ventaConfirmada.routes.js';
import proveedorRoutes from './modules/proveedores/proveedor.routes.js';


// HU02: selección de modelos, colores y tallas dentro de un borrador de compra.
import lineaCompraRoutes from './modules/lineas-compra/lineaCompra.routes.js';

const app = express();
const esProduccion = process.env.NODE_ENV === 'production';
configurarProxy(app);

app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      upgradeInsecureRequests: esProduccion ? [] : null
    }
  },
  strictTransportSecurity: esProduccion
    ? { maxAge: 31536000, includeSubDomains: false }
    : false
}));

// Permite interpretar solicitudes que contienen JSON.
app.use(express.json());


// para el inicio de sesion este pertenece a modulos perooooo especificamente a auth
// Primero habilitamos las sesiones.
app.use(sessionMiddleware);

// Después registramos las rutas de autenticación.
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/proveedores', proveedorRoutes);

// Registra las rutas del módulo de costos base.
app.use('/api/costos-base', costoBaseRoutes);


// API de márgenes de utilidad por tipo de cliente (Administrador).
app.use('/api/margenes', margenRoutes);

app.use('/api/compras', costoAdquisicionRoutes);
app.use('/api/ventas/precios', precioVentaRoutes);
// HU14 y HU15: comprobante de pago y envío a despacho de las ventas confirmadas.
app.use('/api/ventas/confirmadas', ventaConfirmadaRoutes);
app.use('/api/ventas', clienteVentaRoutes);
app.use('/api/almacen/pendientes-despacho', despachoRoutes);

// API de administración del catálogo de modelos.
app.use('/api/modelos', modeloRoutes);

// API administrativa del catálogo de tallas.
app.use('/api/tallas', tallaRoutes);

// API administrativa del catálogo de colores.
app.use('/api/colores', colorRoutes);

// API administrativa de variantes SKU.
app.use('/api/productos-sku', productoSkuRoutes);


// API de líneas de compra: productos y cantidades de un borrador (rol Compras).
app.use('/api/lineas-compra', lineaCompraRoutes);

// API de Compras: borradores de órdenes de compra.
app.use('/api/almacen/pendientes', pendientesRoutes);
app.use('/api/ordenes-compra', ordenCompraRoutes);

// Consultas de existencias y Kardex físico de Almacén.
app.use('/api/almacen/recepciones', recepcionRoutes);

// HU19: salida física de un despacho pendiente (rol Almacén). // NUEVO
app.use('/api/almacen/despachos', salidaRoutes); // NUEVO

app.use('/api/almacen', inventarioRoutes);

instalarErroresApi(app);

if (esProduccion) servirFrontendProduccion(app);

export default app;

// Puerto donde escuchará el backend.
const PORT = Number(process.env.PORT || 3000);

// Importar la aplicación en una prueba no abre un puerto ni inicia otro servidor.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend escuchando en 0.0.0.0:${PORT}`);
  });
}
