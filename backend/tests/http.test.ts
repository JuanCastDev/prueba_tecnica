import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsultarPoliza } from '../src/application/consultarPoliza.js';
import { RegistrarAviso } from '../src/application/registrarAviso.js';
import { crearApp } from '../src/infraestructure/http/app.js';
import { AvisosMemoria, PolizasMemoria, avisoValido, reloj } from './fixtures.js';

const ASESOR = { Authorization: 'Bearer t-asesor' };
const AJUSTADOR = { Authorization: 'Bearer t-ajustador' };
const SECRETOS = ['valorAsegurado', 'valorReconstruccion', 'reserva', 'deducible', '475000000', '380000000', '3460000'];

let servidor: Server;
let base: string;

beforeAll(async () => {
  const polizas = new PolizasMemoria();
  const avisos = new AvisosMemoria();
  const app = crearApp({
    consultarPoliza: new ConsultarPoliza(polizas, avisos, reloj),
    registrarAviso: new RegistrarAviso(polizas, avisos, reloj),
    tokens: { asesor: 't-asesor', ajustador: 't-ajustador' },
    corsOrigen: 'http://localhost:4200',
    salud: async () => {},
  });
  await new Promise<void>((ok) => {
    servidor = app.listen(0, () => ok());
  });
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((ok) => void servidor.close(() => ok())));

async function llamar(metodo: string, ruta: string, headers: Record<string, string>, body?: unknown) {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const texto = await r.text();
  return { status: r.status, texto, json: texto ? JSON.parse(texto) : null };
}

describe('API', () => {
  it('sin token: 401', async () => {
    expect((await llamar('GET', '/api/polizas/HG-204118', {})).status).toBe(401);
    expect((await llamar('GET', '/api/polizas/HG-204118', { Authorization: 'Bearer otro' })).status).toBe(401);
  });

  it('póliza inexistente o con formato inválido: 404', async () => {
    expect((await llamar('GET', '/api/polizas/HG-999999', ASESOR)).status).toBe(404);
    expect((await llamar('GET', '/api/polizas/xyz', ASESOR)).status).toBe(404);
  });

  it('paginación inválida: 400', async () => {
    const r = await llamar('GET', '/api/polizas/HG-204118?pageSize=101', ASESOR);
    expect(r.status).toBe(400);
    expect(r.json.errores[0].campo).toBe('pageSize');
  });

  it('JSON malformado: 400 sin eco del cuerpo', async () => {
    const r = await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, '{"descripcion": "secreto-123');
    expect(r.status).toBe(400);
    expect(r.texto).not.toContain('secreto-123');
  });

  it('el asesor nunca recibe campos reservados, ni en éxito ni en errores', async () => {
    const respuestas = [
      await llamar('GET', '/api/polizas/HG-204118', ASESOR),
      await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, avisoValido({ perdidaEstimada: 400_000_000 })),
      await llamar('POST', '/api/polizas/HG-204118/avisos?simular=true', ASESOR, avisoValido({ perdidaEstimada: 400_000_000 })),
      await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, avisoValido({ perdidaEstimada: -1 })),
      await llamar('POST', '/api/polizas/HG-221907/avisos', ASESOR, avisoValido({ cobertura: 'edificio_incendio' })),
      await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, avisoValido({ cobertura: 'otra_cosa' })),
      await llamar('GET', '/api/polizas/HG-999999', ASESOR),
    ];
    for (const r of respuestas) for (const s of SECRETOS) expect(r.texto).not.toContain(s);
  });

  it('el ajustador sí ve valores y reservas', async () => {
    const r = await llamar('GET', '/api/polizas/HG-204118', AJUSTADOR);
    expect(r.json.valorReconstruccion).toBe(475_000_000);
    expect(r.json.coberturas.every((c: Record<string, unknown>) => typeof c['valorAsegurado'] === 'number')).toBe(true);
  });

  it('documento y teléfono salen enmascarados (últimos 4 dígitos)', async () => {
    await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, avisoValido({ fechaOcurrencia: '2026-11-20' }));
    const r = await llamar('GET', '/api/polizas/HG-204118', AJUSTADOR);
    expect(r.texto).not.toContain('1020456789');
    expect(r.texto).not.toContain('3104458120');
    expect(r.json.tomador.documento).toBe('****6789');
    expect(r.json.avisos[0].reportante).toMatchObject({ documento: '****6789', telefono: '****8120' });
    expect(r.json.avisos[0].reserva).toBe(3_460_000);
  });

  it('POST: 201 al crear, 200 con el mismo aviso al reenviar', async () => {
    const body = avisoValido({ fechaOcurrencia: '2026-10-01' });
    const a = await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, body);
    const b = await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, body);
    expect(a.status).toBe(201);
    expect(b.status).toBe(200);
    expect(b.json).toEqual(a.json);
    expect(Object.keys(a.json).sort()).toEqual(['estado', 'numeroAviso']);
  });

  it('POST 400 / 422', async () => {
    const e400 = await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, { cobertura: 'edificio_agua' });
    expect(e400.status).toBe(400);
    expect(e400.json.errores[0]).toHaveProperty('campo');
    expect((await llamar('POST', '/api/polizas/HG-221907/avisos', ASESOR, avisoValido({ cobertura: 'edificio_incendio' }))).status).toBe(422);
    expect((await llamar('POST', '/api/polizas/HG-204118/avisos', ASESOR, avisoValido({ fechaOcurrencia: '2026-01-01' }))).status).toBe(422);
  });

  it('listado: más reciente primero y paginado', async () => {
    const r = await llamar('GET', '/api/polizas/HG-204118?page=1&pageSize=1', ASESOR);
    expect(r.json.avisos).toHaveLength(1);
    expect(r.json.paginacion).toMatchObject({ page: 1, pageSize: 1 });
    expect(r.json.paginacion.total).toBeGreaterThan(1);
  });
});
