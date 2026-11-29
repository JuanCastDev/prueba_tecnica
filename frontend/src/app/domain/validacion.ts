import type { SolicitudAviso, TipoPoliza } from './poliza';

/**
 * Misma validación que el servidor (backend/src/application/validarAviso.ts):
 * mismas reglas, mismos límites y mismos mensajes. Si se cambia una, se cambia la otra.
 */

export const PERDIDA_MAXIMA = 1_000_000_000_000;
export const TIPOS_DOCUMENTO = ['CC', 'CE', 'TI', 'NIT', 'PA'] as const;

export interface ValoresFormulario {
  cobertura: string;
  unidad: string;
  fechaOcurrencia: string;
  perdidaEstimada: string;
  descripcion: string;
  nombre: string;
  documentoTipo: string;
  documentoNumero: string;
  telefono: string;
}

export const FORMULARIO_VACIO: ValoresFormulario = {
  cobertura: '',
  unidad: '',
  fechaOcurrencia: '',
  perdidaEstimada: '',
  descripcion: '',
  nombre: '',
  documentoTipo: 'CC',
  documentoNumero: '',
  telefono: '',
};

export interface ContextoValidacion {
  /** AAAA-MM-DD en hora de Bogotá. */
  hoy: string;
  tipo: TipoPoliza;
  unidades: number;
  vigenciaDesde: string;
  vigenciaHasta: string;
  coberturas: string[];
}

/** Claves = campo de la API (`reportante.nombre`, ...). */
export type ErroresFormulario = Record<string, string>;

const DOCUMENTO_NUMERO = /^[A-Z0-9-]{4,16}$/;
const TELEFONO = /^\d{7,15}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

export function hoyBogota(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora);
}

function esFechaReal(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number) as [number, number, number];
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** Acepta "6200000" o "6.200.000". Rechaza decimales, signos y cualquier otro carácter. */
export function parsearPesos(texto: string): number | null {
  const t = texto.trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(t)) return null;
  const n = Number(t.replaceAll('.', ''));
  return Number.isSafeInteger(n) ? n : null;
}

export function validarFormulario(
  v: ValoresFormulario,
  ctx: ContextoValidacion,
): { errores: ErroresFormulario; solicitud?: SolicitudAviso } {
  const errores: ErroresFormulario = {};

  if (!v.cobertura) errores['cobertura'] = 'La cobertura es obligatoria.';
  else if (!ctx.coberturas.includes(v.cobertura)) errores['cobertura'] = 'La cobertura no pertenece a la póliza.';

  let unidad: number | undefined;
  const textoUnidad = v.unidad.trim();
  if (ctx.tipo === 'colectiva') {
    if (!textoUnidad) errores['unidad'] = 'La unidad es obligatoria en pólizas colectivas.';
    else if (!/^\d{1,9}$/.test(textoUnidad)) errores['unidad'] = 'La unidad debe ser un entero mayor o igual a 1.';
    else {
      unidad = Number(textoUnidad);
      if (unidad < 1 || unidad > ctx.unidades) {
        errores['unidad'] = `La unidad debe estar entre 1 y ${ctx.unidades}.`;
        unidad = undefined;
      }
    }
  }

  const fecha = v.fechaOcurrencia.trim();
  if (!fecha) errores['fechaOcurrencia'] = 'La fecha de ocurrencia es obligatoria.';
  else if (!esFechaReal(fecha)) errores['fechaOcurrencia'] = 'Use una fecha válida con formato AAAA-MM-DD.';
  else if (fecha > ctx.hoy) errores['fechaOcurrencia'] = 'La fecha de ocurrencia no puede ser posterior a hoy.';
  else if (fecha < ctx.vigenciaDesde || fecha > ctx.vigenciaHasta)
    errores['fechaOcurrencia'] = 'La fecha de ocurrencia está fuera de la vigencia de la póliza.';

  const perdida = parsearPesos(v.perdidaEstimada);
  if (!v.perdidaEstimada.trim()) errores['perdidaEstimada'] = 'La pérdida estimada es obligatoria.';
  else if (perdida === null) errores['perdidaEstimada'] = 'La pérdida estimada debe ser un número entero en pesos.';
  else if (perdida <= 0 || perdida > PERDIDA_MAXIMA)
    errores['perdidaEstimada'] = 'La pérdida estimada debe ser mayor que 0 y no superar 1.000.000.000.000.';

  const descripcion = v.descripcion.trim();
  if (!descripcion) errores['descripcion'] = 'La descripción es obligatoria.';
  else if (descripcion.length < 20 || descripcion.length > 1000)
    errores['descripcion'] = 'La descripción debe tener entre 20 y 1.000 caracteres.';

  const nombre = v.nombre.trim();
  if (!nombre) errores['reportante.nombre'] = 'El nombre del reportante es obligatorio.';
  else if (nombre.length < 2 || nombre.length > 120 || CONTROL.test(nombre))
    errores['reportante.nombre'] = 'El nombre debe tener entre 2 y 120 caracteres.';

  const numeroDoc = v.documentoNumero.trim().toUpperCase();
  if (!numeroDoc) errores['reportante.documento'] = 'El documento del reportante es obligatorio.';
  else if (!(TIPOS_DOCUMENTO as readonly string[]).includes(v.documentoTipo) || !DOCUMENTO_NUMERO.test(numeroDoc))
    errores['reportante.documento'] = 'Use tipo y número, por ejemplo: CC 1020456789.';

  const telefono = v.telefono.trim();
  if (!telefono) errores['reportante.telefono'] = 'El teléfono del reportante es obligatorio.';
  else if (!TELEFONO.test(telefono)) errores['reportante.telefono'] = 'El teléfono debe tener entre 7 y 15 dígitos.';

  if (Object.keys(errores).length > 0) return { errores };
  return {
    errores,
    solicitud: {
      cobertura: v.cobertura,
      ...(unidad === undefined ? {} : { unidad }),
      fechaOcurrencia: fecha,
      perdidaEstimada: perdida as number,
      descripcion,
      reportante: { nombre, documento: `${v.documentoTipo} ${numeroDoc}`, telefono },
    },
  };
}
