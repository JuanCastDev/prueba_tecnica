export type EstadoAviso = 'registrado' | 'ajuste_especial';

export interface Reportante {
  nombre: string;
  documento: string;
  telefono: string;
}

export interface Aviso {
  numeroAviso: string;
  fechaOcurrencia: string;
  cobertura: string;
  unidad: number | null;
  estado: EstadoAviso;
  reportante: Reportante;
  reserva: number;
}

export interface NuevoAviso {
  polizaNumero: string;
  cobertura: string;
  unidad: number | null;
  fechaOcurrencia: string;
  perdidaEstimada: number;
  descripcion: string;
  reportante: Reportante;
  estado: EstadoAviso;
  perdidaAjustada: number;
  deducible: number;
  reserva: number;
  claveDeduplicacion: string;
}
