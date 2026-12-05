import { rateLimit } from 'express-rate-limit';

// Usa req.ip de Express: no leer X-Forwarded-For directamente ni confiar en cualquier proxy.
// El contador vive en este proceso; varias instancias necesitarán un almacén compartido.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode === 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  statusCode: 429,
  message: {
    mensaje: 'Demasiados intentos de inicio de sesión. Inténtalo nuevamente cuando termine el bloqueo de 15 minutos.'
  }
});
