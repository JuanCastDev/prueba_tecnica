import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AvisoRepositorio } from '../../application/puertos.js';
import type { Aviso, EstadoAviso, NuevoAviso } from '../../domain/aviso.js';
import type { Pool } from './pool.js';

const TIMEOUT_MS = 2000;
const ER_DUP_ENTRY = 1062;

export class MysqlAvisoRepositorio implements AvisoRepositorio {
  constructor(private readonly pool: Pool) {}

  async listarPorPoliza(numero: string, page: number, pageSize: number) {
    const [lista, conteo] = await Promise.all([
      this.pool.query<RowDataPacket[]>({
        sql: `SELECT id, cobertura, unidad, fecha_ocurrencia, estado, reportante_nombre,
                     reportante_documento, reportante_telefono, reserva
                FROM avisos
               WHERE poliza_numero = ?
               ORDER BY fecha_ocurrencia DESC, id DESC
               LIMIT ? OFFSET ?`,
        values: [numero, pageSize, (page - 1) * pageSize],
        timeout: TIMEOUT_MS,
      }),
      this.pool.query<RowDataPacket[]>({
        sql: 'SELECT COUNT(*) AS total FROM avisos WHERE poliza_numero = ?',
        values: [numero],
        timeout: TIMEOUT_MS,
      }),
    ]);
    const items: Aviso[] = lista[0].map((r) => ({
      numeroAviso: `AV-${r['id']}`,
      fechaOcurrencia: r['fecha_ocurrencia'] as string,
      cobertura: r['cobertura'] as string,
      unidad: r['unidad'] === null ? null : Number(r['unidad']),
      estado: r['estado'] as EstadoAviso,
      reportante: {
        nombre: r['reportante_nombre'] as string,
        documento: r['reportante_documento'] as string,
        telefono: r['reportante_telefono'] as string,
      },
      reserva: Number(r['reserva']),
    }));
    return { items, total: Number(conteo[0][0]?.['total'] ?? 0) };
  }

  async crear(n: NuevoAviso) {
    try {
      const [res] = await this.pool.query<ResultSetHeader>({
        sql: `INSERT INTO avisos
               (poliza_numero, cobertura, unidad, fecha_ocurrencia, perdida_estimada, descripcion,
                reportante_nombre, reportante_documento, reportante_telefono,
                estado, perdida_ajustada, deducible, reserva, dedupe_key)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values: [
          n.polizaNumero, n.cobertura, n.unidad, n.fechaOcurrencia, n.perdidaEstimada, n.descripcion,
          n.reportante.nombre, n.reportante.documento, n.reportante.telefono,
          n.estado, n.perdidaAjustada, n.deducible, n.reserva, n.claveDeduplicacion,
        ],
        timeout: TIMEOUT_MS,
      });
      return { numeroAviso: `AV-${res.insertId}`, estado: n.estado, creado: true };
    } catch (e) {
      if ((e as { errno?: number }).errno !== ER_DUP_ENTRY) throw e;
      const [filas] = await this.pool.query<RowDataPacket[]>({
        sql: 'SELECT id, estado FROM avisos WHERE dedupe_key = ?',
        values: [n.claveDeduplicacion],
        timeout: TIMEOUT_MS,
      });
      const f = filas[0];
      if (!f) throw e;
      return { numeroAviso: `AV-${f['id']}`, estado: f['estado'] as EstadoAviso, creado: false };
    }
  }
}
