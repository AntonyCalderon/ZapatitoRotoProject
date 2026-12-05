import { rateLimit } from 'express-rate-limit';
import { claveLoginPorIp } from '../config/proxy.js';

// En local usa req.ip; en Railway usa la IP validada del ingreso público.
// El contador vive en este proceso; varias instancias necesitarán un almacén compartido.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: claveLoginPorIp,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode === 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  statusCode: 429,
  message: {
    mensaje: 'Demasiados intentos de inicio de sesión. Inténtalo nuevamente cuando termine el bloqueo de 15 minutos.'
  }
});
