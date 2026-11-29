function requerida(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta la variable de entorno ${nombre}`);
  return v;
}

export const config = {
  puerto: Number(process.env['PORT'] ?? 3000),
  corsOrigen: process.env['CORS_ORIGIN'] ?? 'http://localhost:4200',
  sembrarVolumen: process.env['SEED_PERF'] === 'true',
  db: {
    host: process.env['DB_HOST'] ?? 'localhost',
    port: Number(process.env['DB_PORT'] ?? 3306),
    user: requerida('DB_USER'),
    password: requerida('DB_PASSWORD'),
    database: requerida('DB_NAME'),
    conexiones: Number(process.env['DB_POOL'] ?? 10),
  },
  /** Usuarios simulados: reemplazar por el directorio corporativo (ver DECISIONES.md). */
  tokens: {
    asesor: requerida('TOKEN_ASESOR'),
    ajustador: requerida('TOKEN_AJUSTADOR'),
  },
};
