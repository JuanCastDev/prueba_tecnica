import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RowDataPacket } from 'mysql2/promise';
import { config } from '../config.js';
import { conexionMigracion } from './pool.js';

const dirMigraciones = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../db/migrations');
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function conectarConReintentos() {
  for (let intento = 1; ; intento++) {
    try {
      return await conexionMigracion();
    } catch (e) {
      if (intento >= 30) throw e;
      console.log(JSON.stringify({ evento: 'esperando_db', intento }));
      await pausa(2000);
    }
  }
}

export async function migrar(): Promise<void> {
  const conn = await conectarConReintentos();
  try {
    await conn.query(
      'CREATE TABLE IF NOT EXISTS migraciones (nombre VARCHAR(100) PRIMARY KEY, aplicada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    );
    const [hechas] = await conn.query<RowDataPacket[]>('SELECT nombre FROM migraciones');
    const aplicadas = new Set(hechas.map((r) => r['nombre'] as string));

    const archivos = (await readdir(dirMigraciones)).filter((f) => f.endsWith('.sql')).sort();
    for (const archivo of archivos) {
      if (aplicadas.has(archivo)) continue;
      await conn.query(await readFile(path.join(dirMigraciones, archivo), 'utf8'));
      await conn.query('INSERT INTO migraciones (nombre) VALUES (?)', [archivo]);
      console.log(JSON.stringify({ evento: 'migracion_aplicada', archivo }));
    }

    if (config.sembrarVolumen) await sembrarVolumen(conn);
  } finally {
    await conn.end();
  }
}

type Conexion = Awaited<ReturnType<typeof conexionMigracion>>;

/**
 * Datos sintéticos para medir rendimiento: las dos pólizas colectivas con el volumen de avisos del
 * enunciado (≈31.000 y ≈20.000). Idempotente: no hace nada si ya existen.
 */
async function sembrarVolumen(conn: Conexion): Promise<void> {
  const objetivos = [
    { numero: 'PC-000731', avisos: 31000, unidades: 4800, desde: '2026-02-01', dias: 280, num: 12250000000, den: 12250000000 },
    { numero: 'PC-000412', avisos: 20000, unidades: 3100, desde: '2026-05-01', dias: 200, num: 7120000000, den: 8900000000 },
  ];
  await conn.query('SET SESSION cte_max_recursion_depth = 100000');
  for (const o of objetivos) {
    const [filas] = await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM avisos WHERE poliza_numero = ?', [o.numero]);
    if (Number(filas[0]?.['n']) >= o.avisos) continue;
    await conn.query(
      `INSERT INTO avisos
         (poliza_numero, cobertura, unidad, fecha_ocurrencia, perdida_estimada, descripcion, reportante_nombre,
          reportante_documento, reportante_telefono, estado, perdida_ajustada, deducible, reserva, dedupe_key)
       WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < ?)
       SELECT ?, 'zonas_comunes_agua', s.unidad, s.fecha, s.perdida, 'Aviso sintético para pruebas de volumen',
              s.nombre, s.doc, s.tel, 'registrado', s.ajustada,
              GREATEST(FLOOR(s.ajustada / 10), 5000000),
              GREATEST(s.ajustada - GREATEST(FLOOR(s.ajustada / 10), 5000000), 0),
              SHA2(CONCAT_WS('|', ?, 'zonas_comunes_agua', s.unidad, s.fecha, s.doc), 256)
       FROM (
         SELECT 1 + (n % ?) AS unidad,
                DATE_ADD(CAST(? AS DATE), INTERVAL (n % ?) DAY) AS fecha,
                2000000 + (n % 50) * 5000000 AS perdida,
                FLOOR((2000000 + (n % 50) * 5000000) * ? / ?) AS ajustada,
                CONCAT('Reportante ', n) AS nombre,
                CONCAT('CC ', 10000000 + n) AS doc,
                CONCAT('3', LPAD(n, 9, '0')) AS tel
         FROM seq
       ) s`,
      [o.avisos, o.numero, o.numero, o.unidades, o.desde, o.dias, o.num, o.den],
    );
    console.log(JSON.stringify({ evento: 'volumen_sembrado', poliza: o.numero, avisos: o.avisos }));
  }
}
