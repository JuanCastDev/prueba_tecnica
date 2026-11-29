// Mide p50/p95/p99 contra la API en ejecución. Uso: npm run perf  (BASE_URL y TOKEN_ASESOR opcionales)
// Los POST insertan avisos con documento "PA PERF<n>"; limpiar con:
//   DELETE FROM avisos WHERE reportante_documento LIKE 'PA PERF%';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const TOKEN = process.env.TOKEN_ASESOR ?? 'asesor-dev-token-cambiar';
const N = Number(process.env.N ?? 300);
const CONCURRENCIA = Number(process.env.CONCURRENCIA ?? 10);
const LIMITES = { GET: 300, POST: 500 };

const cabeceras = { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' };
const percentil = (xs, p) => xs[Math.min(xs.length - 1, Math.ceil((p / 100) * xs.length) - 1)];

async function medir(nombre, limite, hacer, concurrencia = 1) {
  const tiempos = [];
  let errores = 0;
  let i = 0;
  const trabajador = async () => {
    while (i < N) {
      const n = i++;
      const t = performance.now();
      const r = await hacer(n);
      tiempos.push(performance.now() - t);
      if (r.status >= 400) errores++;
      await r.arrayBuffer();
    }
  };
  await Promise.all(Array.from({ length: concurrencia }, trabajador));
  tiempos.sort((a, b) => a - b);
  const p95 = percentil(tiempos, 95);
  const ok = p95 <= limite && errores === 0;
  console.log(
    `${ok ? 'OK  ' : 'FALLA'} ${nombre.padEnd(46)} n=${N} conc=${concurrencia} ` +
      `p50=${percentil(tiempos, 50).toFixed(0)}ms p95=${p95.toFixed(0)}ms p99=${percentil(tiempos, 99).toFixed(0)}ms (límite ${limite}ms) errores=${errores}`,
  );
  return ok;
}

const get = (ruta) => () => fetch(BASE + ruta, { headers: cabeceras });
const post = (poliza, cuerpo) => (n) =>
  fetch(`${BASE}/api/polizas/${poliza}/avisos`, { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo(n)) });

const cuerpoColectiva = (n) => ({
  cobertura: 'zonas_comunes_agua',
  unidad: (n % 4800) + 1,
  fechaOcurrencia: '2026-11-10',
  perdidaEstimada: 25_000_000,
  descripcion: 'Filtración en zona común reportada por el administrador',
  reportante: { nombre: 'Prueba Rendimiento', documento: `PA PERF${Date.now() % 100000}${n}`, telefono: '3000000000' },
});

// Calentamiento (conexiones del pool, caché de MySQL)
await Promise.all([get('/api/polizas/PC-000731')(), get('/api/polizas/HG-204118')()]);

const resultados = [
  await medir('GET PC-000731 (≈31.000 avisos)', LIMITES.GET, get('/api/polizas/PC-000731')),
  await medir('GET PC-000731 página 100', LIMITES.GET, get('/api/polizas/PC-000731?page=100&pageSize=50')),
  await medir('GET PC-000412 (≈20.000 avisos)', LIMITES.GET, get('/api/polizas/PC-000412')),
  await medir('GET HG-204118 (individual)', LIMITES.GET, get('/api/polizas/HG-204118')),
  await medir('GET PC-000731 concurrente', LIMITES.GET, get('/api/polizas/PC-000731'), CONCURRENCIA),
  await medir('POST PC-000731 (inserción real)', LIMITES.POST, post('PC-000731', cuerpoColectiva)),
  await medir('POST PC-000731 concurrente', LIMITES.POST, post('PC-000731', (n) => cuerpoColectiva(n + 100000)), CONCURRENCIA),
];
process.exit(resultados.every(Boolean) ? 0 : 1);
