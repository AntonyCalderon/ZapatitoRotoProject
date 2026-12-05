import { isIP } from 'node:net';
import { ipKeyGenerator } from 'express-rate-limit';

export function configurarProxy(app) {
  const railway = process.env.NODE_ENV === 'production' && Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
  app.set('railway public ingress', railway);
  // Solo el salto inmediato para reconocer HTTPS. No confiar en toda la cadena.
  app.set('trust proxy', railway ? 1 : false);
}

export function claveLoginPorIp(req) {
  // Railway identifica al visitante mediante X-Real-IP; el número de saltos puede variar.
  // Esto requiere exclusivamente el ingreso HTTP público de Railway y un entorno privado confiable.
  if (req.app.get('railway public ingress')) {
    const ip = req.get('X-Real-IP');
    if (typeof ip === 'string' && isIP(ip)) return ipKeyGenerator(ip);
    // No permitir que una petición sin la IP del edge elija otra mediante X-Forwarded-For.
    return ipKeyGenerator(req.socket.remoteAddress);
  }
  return ipKeyGenerator(req.ip);
}
