import type { Aviso, EstadoAviso, NuevoAviso } from '../domain/aviso.js';
import type { Poliza } from '../domain/poliza.js';

export interface PolizaRepositorio {
  obtener(numero: string): Promise<Poliza | null>;
}

export interface AvisoRepositorio {
  /** Del más reciente al más antiguo. */
  listarPorPoliza(
    numero: string,
    page: number,
    pageSize: number,
  ): Promise<{ items: Aviso[]; total: number }>;
  /** Idempotente: si la clave de deduplicación ya existe devuelve el aviso original con creado=false. */
  crear(nuevo: NuevoAviso): Promise<{ numeroAviso: string; estado: EstadoAviso; creado: boolean }>;
}

export interface Reloj {
  /** Fecha de hoy en hora de Bogotá, AAAA-MM-DD. */
  hoy(): string;
}
