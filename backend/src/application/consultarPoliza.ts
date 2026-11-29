import type { Aviso } from '../domain/aviso.js';
import { ErrorValidacion, PolizaNoEncontrada, type ErrorCampo } from '../domain/errores.js';
import { estadoPoliza, type EstadoPoliza, type Poliza } from '../domain/poliza.js';
import type { AvisoRepositorio, PolizaRepositorio, Reloj } from './puertos.js';

export const PAGE_SIZE_POR_DEFECTO = 50;
export const PAGE_SIZE_MAXIMO = 100;

export interface ResultadoConsulta {
  poliza: Poliza;
  estado: EstadoPoliza;
  avisos: Aviso[];
  paginacion: { page: number; pageSize: number; total: number };
}

function entero(valor: unknown, porDefecto: number, campo: string, min: number, max: number, errores: ErrorCampo[]) {
  if (valor === undefined) return porDefecto;
  const n = typeof valor === 'string' && /^\d{1,9}$/.test(valor) ? Number(valor) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) {
    errores.push({ campo, codigo: 'fuera_de_rango', mensaje: `${campo} debe ser un entero entre ${min} y ${max}.` });
    return porDefecto;
  }
  return n;
}

export class ConsultarPoliza {
  constructor(
    private readonly polizas: PolizaRepositorio,
    private readonly avisos: AvisoRepositorio,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(numero: string, query: { page?: unknown; pageSize?: unknown }): Promise<ResultadoConsulta> {
    const errores: ErrorCampo[] = [];
    const page = entero(query.page, 1, 'page', 1, 1_000_000, errores);
    const pageSize = entero(query.pageSize, PAGE_SIZE_POR_DEFECTO, 'pageSize', 1, PAGE_SIZE_MAXIMO, errores);
    if (errores.length) throw new ErrorValidacion(errores);

    const [poliza, pagina] = await Promise.all([
      this.polizas.obtener(numero),
      this.avisos.listarPorPoliza(numero, page, pageSize),
    ]);
    if (!poliza) throw new PolizaNoEncontrada();

    return {
      poliza,
      estado: estadoPoliza(poliza, this.reloj.hoy()),
      avisos: pagina.items,
      paginacion: { page, pageSize, total: pagina.total },
    };
  }
}
