import mysql from 'mysql2/promise';
import { config } from '../config.js';

const opcionesBase = {
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  charset: 'utf8mb4',
  dateStrings: true,
  supportBigNumbers: true,
  bigNumberStrings: false,
  connectTimeout: 3000,
};

/** Pool acotado: si se llena, las peticiones fallan rápido (503) en lugar de acumularse. */
export function crearPool() {
  return mysql.createPool({
    ...opcionesBase,
    waitForConnections: true,
    connectionLimit: config.db.conexiones,
    queueLimit: 50,
  });
}

export type Pool = ReturnType<typeof crearPool>;

/** Conexión dedicada para migraciones (admite varias sentencias por archivo). */
export function conexionMigracion() {
  return mysql.createConnection({ ...opcionesBase, multipleStatements: true });
}
