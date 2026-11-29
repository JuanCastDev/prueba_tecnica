import { describe, expect, it } from 'vitest';
import { calcularReserva, decidirEstado } from '../src/domain/reserva.js';
import { POLIZAS } from './fixtures.js';

const hg = POLIZAS[0]!;
const cobertura = (poliza: typeof hg, codigo: string) => poliza.coberturas.find((c) => c.codigo === codigo)!;

describe('calcularReserva', () => {
  it('valor real con infraseguro: aplica regla proporcional y deducible mínimo (AV-117902)', () => {
    const r = calcularReserva(6_200_000, cobertura(hg, 'edificio_agua'), hg.valorReconstruccion);
    expect(r).toEqual({ perdidaAjustada: 4_960_000, deducible: 1_500_000, reserva: 3_460_000 });
  });

  it('primer riesgo: sin regla proporcional, deducible porcentual mayor al mínimo (AV-118011)', () => {
    const r = calcularReserva(9_800_000, cobertura(hg, 'contenidos_hurto'), hg.valorReconstruccion);
    expect(r).toEqual({ perdidaAjustada: 9_800_000, deducible: 1_470_000, reserva: 8_330_000 });
  });

  it('deducible 0% y sin mínimo: reserva = pérdida ajustada', () => {
    const r = calcularReserva(10_000_000, cobertura(hg, 'edificio_incendio'), hg.valorReconstruccion);
    expect(r).toEqual({ perdidaAjustada: 8_000_000, deducible: 0, reserva: 8_000_000 });
  });

  it('nunca es negativa cuando el deducible supera la pérdida ajustada', () => {
    const r = calcularReserva(1_000_000, cobertura(hg, 'edificio_agua'), hg.valorReconstruccion);
    expect(r.reserva).toBe(0);
  });

  it('no supera el valor asegurado', () => {
    const r = calcularReserva(50_000_000, cobertura(hg, 'contenidos_hurto'), hg.valorReconstruccion);
    expect(r.perdidaAjustada - r.deducible).toBe(42_500_000);
    expect(r.reserva).toBe(40_000_000);
  });

  it('sin infraseguro (asegurado = reconstrucción) no ajusta', () => {
    const p = POLIZAS[2]!;
    const r = calcularReserva(10_000_000, cobertura(p, 'edificio_agua'), p.valorReconstruccion);
    expect(r).toEqual({ perdidaAjustada: 10_000_000, deducible: 1_500_000, reserva: 8_500_000 });
  });

  it('colectiva con infraseguro 7.120/8.900 y deducible mínimo de 5.000.000', () => {
    const p = POLIZAS[3]!;
    const r = calcularReserva(10_000_000, cobertura(p, 'zonas_comunes_agua'), p.valorReconstruccion);
    expect(r).toEqual({ perdidaAjustada: 8_000_000, deducible: 5_000_000, reserva: 3_000_000 });
  });

  it('es exacta con montos grandes (sin errores de coma flotante)', () => {
    const perdida = 999_999_999_999;
    const esperado = Number((BigInt(perdida) * 380_000_000n) / 475_000_000n);
    const r = calcularReserva(perdida, cobertura(hg, 'edificio_incendio'), hg.valorReconstruccion);
    expect(r.perdidaAjustada).toBe(esperado);
    expect(Number.isInteger(r.reserva)).toBe(true);
  });

  it('trunca hacia abajo las fracciones', () => {
    // 1_000_001 * 380 / 475 = 800_000.8 -> 800_000
    const r = calcularReserva(1_000_001, cobertura(hg, 'edificio_incendio'), hg.valorReconstruccion);
    expect(r.perdidaAjustada).toBe(800_000);
  });
});

describe('decidirEstado', () => {
  const c = cobertura(hg, 'contenidos_hurto'); // asegurado 40.000.000
  it('igual al valor asegurado queda registrado', () => expect(decidirEstado(40_000_000, c)).toBe('registrado'));
  it('un peso por encima pasa a ajuste_especial', () => expect(decidirEstado(40_000_001, c)).toBe('ajuste_especial'));
  it('compara la pérdida estimada, no la ajustada', () => {
    const agua = cobertura(hg, 'edificio_agua'); // ajustada 380M*0.8 pero estimada 400M > 380M
    expect(decidirEstado(400_000_000, agua)).toBe('ajuste_especial');
  });
});
