export type TipoPoliza = 'individual' | 'colectiva';
export type Modalidad = 'valor_real' | 'primer_riesgo';
export type EstadoPoliza = 'vigente' | 'vencida';

export interface Cobertura {
  codigo: string;
  modalidad: Modalidad;
  valorAsegurado: number;
  deduciblePct: number;
  deducibleMinimo: number;
}

export interface Poliza {
  numero: string;
  tipo: TipoPoliza;
  unidades: number;
  /** Fechas ISO AAAA-MM-DD (hora de Bogotá). */
  vigenciaDesde: string;
  vigenciaHasta: string;
  tomador: { nombre: string; documento: string };
  inmueble: { tipo: string; ciudad: string };
  valorReconstruccion: number;
  coberturas: Cobertura[];
}

/** Las fechas ISO se comparan como texto. La vigencia incluye ambos extremos. */
export function estadoPoliza(
  p: Pick<Poliza, 'vigenciaDesde' | 'vigenciaHasta'>,
  hoy: string,
): EstadoPoliza {
  return hoy >= p.vigenciaDesde && hoy <= p.vigenciaHasta ? 'vigente' : 'vencida';
}
