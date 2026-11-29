import type { AvisoRepositorio, PolizaRepositorio, Reloj } from '../src/application/puertos.js';
import type { Aviso, NuevoAviso } from '../src/domain/aviso.js';
import type { Cobertura, Poliza } from '../src/domain/poliza.js';

export const HOY = '2026-11-29';
export const reloj: Reloj = { hoy: () => HOY };

const cob = (codigo: string, modalidad: Cobertura['modalidad'], valorAsegurado: number, deduciblePct: number, deducibleMinimo: number): Cobertura =>
  ({ codigo, modalidad, valorAsegurado, deduciblePct, deducibleMinimo });

export const POLIZAS: Poliza[] = [
  {
    numero: 'HG-204118', tipo: 'individual', unidades: 1, vigenciaDesde: '2026-03-01', vigenciaHasta: '2027-03-01',
    tomador: { nombre: 'Laura Méndez Ríos', documento: 'CC 1020456789' }, inmueble: { tipo: 'Apartamento', ciudad: 'Bogotá' },
    valorReconstruccion: 475_000_000,
    coberturas: [
      cob('edificio_incendio', 'valor_real', 380_000_000, 0, 0),
      cob('edificio_agua', 'valor_real', 380_000_000, 10, 1_500_000),
      cob('contenidos_hurto', 'primer_riesgo', 40_000_000, 15, 1_000_000),
    ],
  },
  {
    numero: 'HG-221907', tipo: 'individual', unidades: 1, vigenciaDesde: '2025-10-10', vigenciaHasta: '2026-10-10',
    tomador: { nombre: 'Jorge Iván Lozano', documento: 'CC 16789432' }, inmueble: { tipo: 'Casa', ciudad: 'Cali' },
    valorReconstruccion: 350_000_000,
    coberturas: [cob('edificio_incendio', 'valor_real', 350_000_000, 0, 0)],
  },
  {
    numero: 'HG-150007', tipo: 'individual', unidades: 1, vigenciaDesde: '2025-12-01', vigenciaHasta: '2026-12-01',
    tomador: { nombre: 'Marcela Quintero Gil', documento: 'CC 43872001' }, inmueble: { tipo: 'Apartamento', ciudad: 'Medellín' },
    valorReconstruccion: 298_000_000,
    coberturas: [cob('edificio_agua', 'valor_real', 298_000_000, 10, 1_500_000)],
  },
  {
    numero: 'PC-000412', tipo: 'colectiva', unidades: 3100, vigenciaDesde: '2026-05-01', vigenciaHasta: '2027-05-01',
    tomador: { nombre: 'Conjunto Residencial Bosque de Niza P.H.', documento: 'NIT 830112233' }, inmueble: { tipo: 'Conjunto', ciudad: 'Bogotá' },
    valorReconstruccion: 8_900_000_000,
    coberturas: [cob('zonas_comunes_agua', 'valor_real', 7_120_000_000, 10, 5_000_000)],
  },
];

export class PolizasMemoria implements PolizaRepositorio {
  async obtener(numero: string) {
    return POLIZAS.find((p) => p.numero === numero) ?? null;
  }
}

export class AvisosMemoria implements AvisoRepositorio {
  readonly guardados: (NuevoAviso & { id: number })[] = [];
  private siguiente = 200_000;

  async listarPorPoliza(numero: string, page: number, pageSize: number) {
    const todos = this.guardados
      .filter((a) => a.polizaNumero === numero)
      .sort((a, b) => b.fechaOcurrencia.localeCompare(a.fechaOcurrencia) || b.id - a.id);
    const items: Aviso[] = todos.slice((page - 1) * pageSize, page * pageSize).map((a) => ({
      numeroAviso: `AV-${a.id}`, fechaOcurrencia: a.fechaOcurrencia, cobertura: a.cobertura, unidad: a.unidad,
      estado: a.estado, reportante: a.reportante, reserva: a.reserva,
    }));
    return { items, total: todos.length };
  }

  async crear(n: NuevoAviso) {
    const previo = this.guardados.find((a) => a.claveDeduplicacion === n.claveDeduplicacion);
    if (previo) return { numeroAviso: `AV-${previo.id}`, estado: previo.estado, creado: false };
    const id = this.siguiente++;
    this.guardados.push({ ...n, id });
    return { numeroAviso: `AV-${id}`, estado: n.estado, creado: true };
  }
}

export function avisoValido(sobrescribir: Record<string, unknown> = {}) {
  return {
    cobertura: 'edificio_agua',
    fechaOcurrencia: '2026-11-10',
    perdidaEstimada: 6_200_000,
    descripcion: 'Rotura de tubería en el baño principal',
    reportante: { nombre: 'Laura Méndez Ríos', documento: 'CC 1020456789', telefono: '3104458120' },
    ...sobrescribir,
  };
}
