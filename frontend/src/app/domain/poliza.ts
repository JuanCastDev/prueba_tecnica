export type TipoPoliza = 'individual' | 'colectiva';
export type EstadoAviso = 'registrado' | 'ajuste_especial';

export interface CoberturaResumen {
  codigo: string;
  modalidad: string;
  /** Solo en la respuesta del rol ajustador. */
  valorAsegurado?: number;
}

export interface ReportanteResumen {
  nombre: string;
  /** Llega enmascarado desde la API (****1234). */
  documento: string;
  telefono: string;
}

export interface AvisoResumen {
  numeroAviso: string;
  fechaOcurrencia: string;
  cobertura: string;
  unidad: number | null;
  estado: EstadoAviso;
  reportante: ReportanteResumen;
  /** Solo en la respuesta del rol ajustador. */
  reserva?: number;
}

export interface Paginacion {
  page: number;
  pageSize: number;
  total: number;
}

/** Respuesta del rol asesor: no incluye valores asegurados, reconstrucción ni reservas. */
export interface PolizaDetalle {
  numero: string;
  tipo: TipoPoliza;
  unidades: number;
  vigenciaDesde: string;
  vigenciaHasta: string;
  estado: 'vigente' | 'vencida';
  inmueble: { tipo: string; ciudad: string };
  tomador: { nombre: string; documento: string };
  valorReconstruccion?: number;
  coberturas: CoberturaResumen[];
  avisos: AvisoResumen[];
  paginacion: Paginacion;
}

export interface SolicitudAviso {
  cobertura: string;
  unidad?: number;
  fechaOcurrencia: string;
  perdidaEstimada: number;
  descripcion: string;
  reportante: { nombre: string; documento: string; telefono: string };
}

export interface ResultadoSimulacion {
  estado: EstadoAviso;
}

export interface ResultadoRegistro {
  numeroAviso: string;
  estado: EstadoAviso;
}

export interface ErrorCampoApi {
  campo: string;
  codigo: string;
  mensaje: string;
}
