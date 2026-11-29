import type { RowDataPacket } from 'mysql2/promise';
import type { PolizaRepositorio } from '../../application/puertos.js';
import type { Modalidad, Poliza, TipoPoliza } from '../../domain/poliza.js';
import type { Pool } from './pool.js';

const TIMEOUT_MS = 2000;

export class MysqlPolizaRepositorio implements PolizaRepositorio {
  constructor(private readonly pool: Pool) {}

  async obtener(numero: string): Promise<Poliza | null> {
    const [polizas, coberturas] = await Promise.all([
      this.pool.query<RowDataPacket[]>({
        sql: 'SELECT * FROM polizas WHERE numero = ?',
        values: [numero],
        timeout: TIMEOUT_MS,
      }),
      this.pool.query<RowDataPacket[]>({
        sql: 'SELECT codigo, modalidad, valor_asegurado, deducible_pct, deducible_minimo FROM coberturas WHERE poliza_numero = ? ORDER BY codigo',
        values: [numero],
        timeout: TIMEOUT_MS,
      }),
    ]);
    const p = polizas[0][0];
    if (!p) return null;
    return {
      numero: p['numero'] as string,
      tipo: p['tipo'] as TipoPoliza,
      unidades: Number(p['unidades']),
      vigenciaDesde: p['vigencia_desde'] as string,
      vigenciaHasta: p['vigencia_hasta'] as string,
      tomador: { nombre: p['tomador_nombre'] as string, documento: p['tomador_documento'] as string },
      inmueble: { tipo: p['inmueble_tipo'] as string, ciudad: p['inmueble_ciudad'] as string },
      valorReconstruccion: Number(p['valor_reconstruccion']),
      coberturas: coberturas[0].map((c) => ({
        codigo: c['codigo'] as string,
        modalidad: c['modalidad'] as Modalidad,
        valorAsegurado: Number(c['valor_asegurado']),
        deduciblePct: Number(c['deducible_pct']),
        deducibleMinimo: Number(c['deducible_minimo']),
      })),
    };
  }
}
