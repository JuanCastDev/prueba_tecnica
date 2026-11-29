import type { EstadoAviso } from './aviso.js';
import type { Cobertura, Modalidad } from './poliza.js';

export interface ResultadoReserva {
  perdidaAjustada: number;
  deducible: number;
  reserva: number;
}

/**
 * Toda la aritmética usa BigInt: montos enteros, sin redondeo de coma flotante.
 * Las divisiones se truncan hacia abajo (a favor de una reserva mayor).
 */

type Ajuste = (perdida: bigint, valorAsegurado: bigint, valorReconstruccion: bigint) => bigint;

/** Strategy por modalidad: cómo se obtiene la pérdida ajustada. */
const ajustePorModalidad: Record<Modalidad, Ajuste> = {
  // Regla proporcional (art. 1102 C.Co.) si hay infraseguro.
  valor_real: (perdida, asegurado, reconstruccion) =>
    asegurado < reconstruccion ? (perdida * asegurado) / reconstruccion : perdida,
  primer_riesgo: (perdida) => perdida,
};

type BaseDeducible = 'perdida_ajustada' | 'valor_asegurado';

/** Coberturas cuyo deducible NO se calcula sobre la pérdida ajustada. */
const baseDeduciblePorCobertura: Record<string, BaseDeducible> = {};

export function calcularReserva(
  perdidaEstimada: number,
  cobertura: Cobertura,
  valorReconstruccion: number,
): ResultadoReserva {
  const asegurado = BigInt(cobertura.valorAsegurado);
  const ajustada = ajustePorModalidad[cobertura.modalidad](
    BigInt(perdidaEstimada),
    asegurado,
    BigInt(valorReconstruccion),
  );

  const base =
    (baseDeduciblePorCobertura[cobertura.codigo] ?? 'perdida_ajustada') === 'valor_asegurado'
      ? asegurado
      : ajustada;
  const porcentual = (base * BigInt(cobertura.deduciblePct)) / 100n;
  const minimo = BigInt(cobertura.deducibleMinimo);
  const deducible = porcentual > minimo ? porcentual : minimo;

  let reserva = ajustada - deducible;
  if (reserva < 0n) reserva = 0n;
  if (reserva > asegurado) reserva = asegurado;

  return {
    perdidaAjustada: Number(ajustada),
    deducible: Number(deducible),
    reserva: Number(reserva),
  };
}

export function decidirEstado(perdidaEstimada: number, cobertura: Cobertura): EstadoAviso {
  return perdidaEstimada > cobertura.valorAsegurado ? 'ajuste_especial' : 'registrado';
}
