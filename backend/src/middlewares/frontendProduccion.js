import express from 'express';
import { accessSync, constants } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function servirFrontendProduccion(app) {
  const directorio = fileURLToPath(new URL('../../../frontend/dist/', import.meta.url));
  const indice = join(directorio, 'index.html');
  // Fallar al arrancar si se omitió la compilación, en lugar de publicar una web incompleta.
  try { accessSync(indice, constants.R_OK); }
  catch { throw new Error('Falta frontend/dist/index.html. Ejecuta npm run build antes de iniciar producción.'); }

  // Debe instalarse después de las rutas y los errores /api.
  app.use(express.static(directorio, { index: false, dotfiles: 'deny' }));
  // Express 5 exige un comodín con nombre; esta forma también incluye la raíz.
  app.get('/{*ruta}', (req, res, next) => {
    const partes = req.params.ruta ?? [];
    if (!req.accepts('html') || partes[0] === 'assets' ||
        partes.some(parte => parte.startsWith('.')) || extname(req.path)) return next();
    res.set('Cache-Control', 'no-store');
    return res.sendFile(indice);
  });
  app.use((_req, res) => res.status(404).type('text/plain').send('Recurso no encontrado.'));
}
