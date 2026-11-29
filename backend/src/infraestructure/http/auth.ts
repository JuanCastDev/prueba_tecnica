import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type Rol = 'asesor' | 'ajustador';

const huella = (s: string) => createHash('sha256').update(s).digest();

/**
 * Autenticación simulada: token Bearer fijo por rol (variables de entorno).
 * En producción se reemplaza por la validación del JWT/sesión del directorio corporativo;
 * el resto del sistema solo consume `res.locals.rol`.
 */
export function autenticar(tokens: Record<Rol, string>) {
  const esperados = (Object.entries(tokens) as [Rol, string][]).map(([rol, t]) => [rol, huella(t)] as const);
  return (req: Request, res: Response, next: NextFunction) => {
    const m = /^Bearer (.+)$/.exec(req.header('authorization') ?? '');
    const recibido = m?.[1] ? huella(m[1]) : null;
    const rol = recibido ? esperados.find(([, h]) => timingSafeEqual(h, recibido))?.[0] : undefined;
    if (!rol) {
      res.status(401).json({ codigo: 'no_autenticado', mensaje: 'Credenciales ausentes o inválidas.' });
      return;
    }
    res.locals['rol'] = rol;
    next();
  };
}
