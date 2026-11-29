import { ConsultarPoliza } from './application/consultarPoliza.js';
import type { Reloj } from './application/puertos.js';
import { RegistrarAviso } from './application/registrarAviso.js';
import { config } from './infraestructure/config.js';
import { crearApp } from './infraestructure/http/app.js';
import { MysqlAvisoRepositorio } from './infraestructure/persistence/MysqlAvisoRepositorio.js';
import { MysqlPolizaRepositorio } from './infraestructure/persistence/MysqlPolizaRepositorio.js';
import { migrar } from './infraestructure/persistence/migrar.js';
import { crearPool } from './infraestructure/persistence/pool.js';

const relojBogota: Reloj = {
  hoy: () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()),
};

await migrar();

const pool = crearPool();
const polizas = new MysqlPolizaRepositorio(pool);
const avisos = new MysqlAvisoRepositorio(pool);

const app = crearApp({
  consultarPoliza: new ConsultarPoliza(polizas, avisos, relojBogota),
  registrarAviso: new RegistrarAviso(polizas, avisos, relojBogota),
  tokens: config.tokens,
  corsOrigen: config.corsOrigen,
  salud: async () => {
    await pool.query('SELECT 1');
  },
});

const servidor = app.listen(config.puerto, () => {
  console.log(JSON.stringify({ evento: 'servidor_iniciado', puerto: config.puerto }));
});

const apagar = () => {
  servidor.close(() => void pool.end().then(() => process.exit(0)));
};
process.on('SIGTERM', apagar);
process.on('SIGINT', apagar);
