import type {
  AvisoResumen,
  EstadoAviso,
  PolizaDetalle,
  ResultadoRegistro,
  ResultadoSimulacion,
  SolicitudAviso,
} from '../app/domain/poliza';
import { ErrorApi } from '../app/services/polizas-api';

export const AVISOS: AvisoResumen[] = [
  {
    numeroAviso: 'AV-118150',
    fechaOcurrencia: '2026-11-02',
    cobertura: 'edificio_agua',
    unidad: null,
    estado: 'registrado',
    reportante: { nombre: 'Tomás Méndez Ríos', documento: '****1234', telefono: '****1209' },
  },
  {
    numeroAviso: 'AV-118011',
    fechaOcurrencia: '2026-08-21',
    cobertura: 'contenidos_hurto',
    unidad: null,
    estado: 'ajuste_especial',
    reportante: { nombre: 'Laura Méndez Ríos', documento: '****6789', telefono: '****8120' },
  },
];

export const POLIZA_INDIVIDUAL: PolizaDetalle = {
  numero: 'HG-204118',
  tipo: 'individual',
  unidades: 1,
  vigenciaDesde: '2026-03-01',
  vigenciaHasta: '2027-03-01',
  estado: 'vigente',
  inmueble: { tipo: 'Apartamento', ciudad: 'Bogotá' },
  tomador: { nombre: 'Laura Méndez Ríos', documento: '****6789' },
  coberturas: [
    { codigo: 'contenidos_hurto', modalidad: 'primer_riesgo' },
    { codigo: 'edificio_agua', modalidad: 'valor_real' },
  ],
  avisos: AVISOS,
  paginacion: { page: 1, pageSize: 50, total: 2 },
};

export const POLIZA_COLECTIVA: PolizaDetalle = {
  ...POLIZA_INDIVIDUAL,
  numero: 'PC-000412',
  tipo: 'colectiva',
  unidades: 3100,
  vigenciaDesde: '2026-05-01',
  vigenciaHasta: '2027-05-01',
  coberturas: [{ codigo: 'zonas_comunes_agua', modalidad: 'valor_real' }],
  avisos: AVISOS.map((a) => ({ ...a, unidad: 12 })),
};

/** Doble de PolizasApi: sin red, con respuestas configurables y registro de llamadas. */
export class ApiFalsa {
  poliza: PolizaDetalle | ErrorApi = POLIZA_INDIVIDUAL;
  estadoSimulado: EstadoAviso = 'registrado';
  errorSimular: ErrorApi | null = null;
  errorRegistrar: ErrorApi | null = null;
  readonly consultas: string[] = [];
  readonly simulaciones: SolicitudAviso[] = [];
  readonly registros: SolicitudAviso[] = [];

  async consultar(numero: string): Promise<PolizaDetalle> {
    this.consultas.push(numero);
    if (this.poliza instanceof ErrorApi) throw this.poliza;
    return this.poliza;
  }
  async simular(_numero: string, s: SolicitudAviso): Promise<ResultadoSimulacion> {
    this.simulaciones.push(s);
    if (this.errorSimular) throw this.errorSimular;
    return { estado: this.estadoSimulado };
  }
  async registrar(_numero: string, s: SolicitudAviso): Promise<ResultadoRegistro> {
    this.registros.push(s);
    if (this.errorRegistrar) throw this.errorRegistrar;
    return { numeroAviso: 'AV-200001', estado: this.estadoSimulado };
  }
}

/** Escribe en un control como lo haría una persona y notifica a Angular. */
export function escribir(el: HTMLElement | null, valor: string, evento: 'input' | 'change' = 'input'): void {
  if (!el) throw new Error('Control no encontrado');
  (el as HTMLInputElement).value = valor;
  el.dispatchEvent(new Event(evento, { bubbles: true }));
}
