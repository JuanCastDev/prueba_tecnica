import express, { type NextFunction, type Request, type Response } from 'express';
import type { ConsultarPoliza } from '../../application/consultarPoliza.js';
import type { RegistrarAviso } from '../../application/registrarAviso.js';
import { ErrorValidacion, FechaFueraVigencia, PolizaNoEncontrada, PolizaVencida } from '../../domain/errores.js';
import { autenticar, type Rol } from './auth.js';
import { presentarPoliza } from './presentadores.js';

export interface DependenciasHttp {
  consultarPoliza: ConsultarPoliza;
  registrarAviso: RegistrarAviso;
  tokens: Record<Rol, string>;
  corsOrigen: string;
  /** Verifica la base de datos para /api/salud. */
  salud: () => Promise<void>;
}

const NUMERO_POLIZA = /^[A-Z]{2}-\d{6}$/;
const CODIGOS_DB_NO_DISPONIBLE = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_SEQUENCE_TIMEOUT', 'POOL_ENQUEUELIMIT', 'ER_CON_COUNT_ERROR']);

export function crearApp(d: DependenciasHttp) {
  const app = express();
  app.disable('x-powered-by');

  // CORS y cabeceras de seguridad
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', d.corsOrigen);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Registro de acceso: solo método, patrón de ruta, estado y duración. Nunca cuerpo ni query.
  app.use((req, res, next) => {
    const t0 = process.hrtime.bigint();
    res.on('finish', () => {
      console.log(
        JSON.stringify({
          evento: 'http',
          metodo: req.method,
          ruta: req.route?.path ?? 'sin_ruta',
          estado: res.statusCode,
          rol: res.locals['rol'] ?? null,
          dur_ms: Number((process.hrtime.bigint() - t0) / 1_000_000n),
        }),
      );
    });
    next();
  });

  app.get('/api/salud', async (_req, res) => {
    try {
      await d.salud();
      res.json({ estado: 'ok' });
    } catch {
      res.status(503).json({ estado: 'db_no_disponible' });
    }
  });

  app.use('/api/polizas', autenticar(d.tokens), express.json({ limit: '16kb' }));

  app.get('/api/polizas/:numero', async (req, res) => {
    const numero = req.params['numero'] ?? '';
    if (!NUMERO_POLIZA.test(numero)) throw new PolizaNoEncontrada();
    const resultado = await d.consultarPoliza.ejecutar(numero, req.query);
    res.json(presentarPoliza(resultado, res.locals['rol'] as Rol));
  });

  app.post('/api/polizas/:numero/avisos', async (req, res) => {
    const numero = req.params['numero'] ?? '';
    if (!NUMERO_POLIZA.test(numero)) throw new PolizaNoEncontrada();
    const simular = req.query['simular'] === 'true';
    const r = await d.registrarAviso.ejecutar(numero, req.body, { simular });
    if (r.simulado) {
      res.status(200).json({ estado: r.estado, simulado: true });
      return;
    }
    // 201 al crear; 200 con el mismo cuerpo si es un reenvío del mismo aviso.
    res.status(r.duplicado ? 200 : 201).json({ numeroAviso: r.numeroAviso, estado: r.estado });
  });

  app.use((_req, res) => {
    res.status(404).json({ codigo: 'ruta_no_encontrada', mensaje: 'Recurso no encontrado.' });
  });

  // Manejo de errores: mensajes genéricos, sin datos del cuerpo ni de la base de datos.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ErrorValidacion) {
      res.status(400).json({ errores: err.errores });
    } else if (err instanceof PolizaNoEncontrada) {
      res.status(404).json({ codigo: 'poliza_no_encontrada', mensaje: 'La póliza no existe.' });
    } else if (err instanceof PolizaVencida) {
      res.status(422).json({ codigo: 'poliza_vencida', mensaje: 'La póliza no está vigente.' });
    } else if (err instanceof FechaFueraVigencia) {
      res.status(422).json({ codigo: 'fecha_fuera_vigencia', mensaje: 'La fecha de ocurrencia está fuera de la vigencia de la póliza.' });
    } else if ((err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ errores: [{ campo: 'cuerpo', codigo: 'json_invalido', mensaje: 'El cuerpo no es un JSON válido.' }] });
    } else if ((err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ codigo: 'cuerpo_muy_grande', mensaje: 'El cuerpo excede el tamaño permitido.' });
    } else {
      const codigo = (err as { code?: string }).code ?? 'desconocido';
      console.error(JSON.stringify({ evento: 'error', codigo, nombre: (err as Error).name }));
      if (CODIGOS_DB_NO_DISPONIBLE.has(codigo)) {
        res.status(503).json({ codigo: 'servicio_no_disponible', mensaje: 'Servicio temporalmente no disponible. Intente de nuevo.' });
      } else {
        res.status(500).json({ codigo: 'error_interno', mensaje: 'Error interno.' });
      }
    }
  });

  return app;
}
