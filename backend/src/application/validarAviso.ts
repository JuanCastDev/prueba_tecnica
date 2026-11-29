import type { Reportante } from '../domain/aviso.js';
import type { ErrorCampo } from '../domain/errores.js';

export interface ComandoAviso {
  cobertura: string;
  unidad: number | null;
  fechaOcurrencia: string;
  perdidaEstimada: number;
  descripcion: string;
  reportante: Reportante;
}

export const PERDIDA_MAXIMA = 1_000_000_000_000;

const CONTROL = /[\u0000-\u001f\u007f]/;
const DOCUMENTO = /^(CC|CE|TI|NIT|PA) [A-Z0-9-]{4,16}$/;
const TELEFONO = /^\d{7,15}$/;
const COBERTURA = /^[a-z][a-z_]{1,48}$/;

function esFechaReal(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number) as [number, number, number];
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

function texto(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

/**
 * Validación de forma (sin consultar la póliza). Debe mantenerse idéntica a la del cliente.
 * Los mensajes nunca incluyen valores asegurados ni datos del cuerpo.
 */
export function validarAviso(
  body: unknown,
  hoy: string,
): { errores: ErrorCampo[]; comando?: ComandoAviso } {
  const errores: ErrorCampo[] = [];
  const err = (campo: string, codigo: string, mensaje: string) => errores.push({ campo, codigo, mensaje });
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;

  // cobertura
  const cobertura = texto(b['cobertura'])?.trim() ?? null;
  if (b['cobertura'] === undefined || cobertura === '') err('cobertura', 'requerido', 'La cobertura es obligatoria.');
  else if (cobertura === null || !COBERTURA.test(cobertura)) err('cobertura', 'formato_invalido', 'La cobertura no es válida.');

  // unidad (la obligatoriedad depende de la póliza; aquí solo la forma)
  let unidad: number | null = null;
  if (b['unidad'] !== undefined && b['unidad'] !== null) {
    if (typeof b['unidad'] !== 'number' || !Number.isInteger(b['unidad']) || b['unidad'] < 1)
      err('unidad', 'tipo_invalido', 'La unidad debe ser un entero mayor o igual a 1.');
    else unidad = b['unidad'];
  }

  // fechaOcurrencia
  const fecha = texto(b['fechaOcurrencia']);
  if (b['fechaOcurrencia'] === undefined || fecha === '') err('fechaOcurrencia', 'requerido', 'La fecha de ocurrencia es obligatoria.');
  else if (fecha === null || !esFechaReal(fecha)) err('fechaOcurrencia', 'formato_invalido', 'Use una fecha válida con formato AAAA-MM-DD.');
  else if (fecha > hoy) err('fechaOcurrencia', 'fecha_futura', 'La fecha de ocurrencia no puede ser posterior a hoy.');

  // perdidaEstimada
  const perdida = b['perdidaEstimada'];
  if (perdida === undefined) err('perdidaEstimada', 'requerido', 'La pérdida estimada es obligatoria.');
  else if (typeof perdida !== 'number' || !Number.isSafeInteger(perdida)) err('perdidaEstimada', 'tipo_invalido', 'La pérdida estimada debe ser un número entero en pesos.');
  else if (perdida <= 0 || perdida > PERDIDA_MAXIMA) err('perdidaEstimada', 'fuera_de_rango', 'La pérdida estimada debe ser mayor que 0 y no superar 1.000.000.000.000.');

  // descripcion
  const descripcion = texto(b['descripcion'])?.trim() ?? null;
  if (b['descripcion'] === undefined) err('descripcion', 'requerido', 'La descripción es obligatoria.');
  else if (descripcion === null) err('descripcion', 'tipo_invalido', 'La descripción debe ser texto.');
  else if (descripcion.length < 20 || descripcion.length > 1000) err('descripcion', 'longitud_invalida', 'La descripción debe tener entre 20 y 1.000 caracteres.');

  // reportante
  const r = (typeof b['reportante'] === 'object' && b['reportante'] !== null ? b['reportante'] : null) as Record<string, unknown> | null;
  let nombre: string | null = null;
  let documento: string | null = null;
  let telefono: string | null = null;
  if (!r) err('reportante', 'requerido', 'El reportante es obligatorio.');
  else {
    nombre = texto(r['nombre'])?.trim() ?? null;
    if (r['nombre'] === undefined || nombre === '') err('reportante.nombre', 'requerido', 'El nombre del reportante es obligatorio.');
    else if (nombre === null || nombre.length < 2 || nombre.length > 120 || CONTROL.test(nombre)) err('reportante.nombre', 'longitud_invalida', 'El nombre debe tener entre 2 y 120 caracteres.');

    documento = texto(r['documento'])?.trim().toUpperCase() ?? null;
    if (r['documento'] === undefined || documento === '') err('reportante.documento', 'requerido', 'El documento del reportante es obligatorio.');
    else if (documento === null || !DOCUMENTO.test(documento)) err('reportante.documento', 'formato_invalido', 'Use tipo y número, por ejemplo: CC 1020456789.');

    telefono = texto(r['telefono'])?.trim() ?? null;
    if (r['telefono'] === undefined || telefono === '') err('reportante.telefono', 'requerido', 'El teléfono del reportante es obligatorio.');
    else if (telefono === null || !TELEFONO.test(telefono)) err('reportante.telefono', 'formato_invalido', 'El teléfono debe tener entre 7 y 15 dígitos.');
  }

  if (errores.length) return { errores };
  return {
    errores,
    comando: {
      cobertura: cobertura!,
      unidad,
      fechaOcurrencia: fecha!,
      perdidaEstimada: perdida as number,
      descripcion: descripcion!,
      reportante: { nombre: nombre!, documento: documento!, telefono: telefono! },
    },
  };
}
