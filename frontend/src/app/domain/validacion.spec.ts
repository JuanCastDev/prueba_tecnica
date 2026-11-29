import { FORMULARIO_VACIO, hoyBogota, parsearPesos, validarFormulario } from './validacion';
import type { ContextoValidacion, ValoresFormulario } from './validacion';

/** Los casos reflejan backend/tests/registrarAviso.test.ts: ambas capas deben validar igual. */
const ctxIndividual: ContextoValidacion = {
  hoy: '2026-11-29',
  tipo: 'individual',
  unidades: 1,
  vigenciaDesde: '2026-03-01',
  vigenciaHasta: '2027-03-01',
  coberturas: ['edificio_agua', 'contenidos_hurto'],
};
const ctxColectiva: ContextoValidacion = { ...ctxIndividual, tipo: 'colectiva', unidades: 3100, coberturas: ['zonas_comunes_agua'] };

const valido = (o: Partial<ValoresFormulario> = {}): ValoresFormulario => ({
  ...FORMULARIO_VACIO,
  cobertura: 'edificio_agua',
  fechaOcurrencia: '2026-11-10',
  perdidaEstimada: '6200000',
  descripcion: 'Rotura de tubería en el baño principal',
  nombre: 'Laura Méndez Ríos',
  documentoTipo: 'CC',
  documentoNumero: '1020456789',
  telefono: '3104458120',
  ...o,
});
const campos = (v: ValoresFormulario, ctx = ctxIndividual) => Object.keys(validarFormulario(v, ctx).errores);

describe('validarFormulario', () => {
  it('acepta un formulario válido y arma la solicitud para la API', () => {
    const r = validarFormulario(valido({ documentoNumero: ' 1020456789 ' }), ctxIndividual);
    expect(r.errores).toEqual({});
    expect(r.solicitud).toEqual({
      cobertura: 'edificio_agua',
      fechaOcurrencia: '2026-11-10',
      perdidaEstimada: 6_200_000,
      descripcion: 'Rotura de tubería en el baño principal',
      reportante: { nombre: 'Laura Méndez Ríos', documento: 'CC 1020456789', telefono: '3104458120' },
    });
  });

  it('formulario vacío: todos los campos obligatorios', () => {
    expect(campos(FORMULARIO_VACIO).sort()).toEqual(
      ['cobertura', 'descripcion', 'fechaOcurrencia', 'perdidaEstimada', 'reportante.documento', 'reportante.nombre', 'reportante.telefono'].sort(),
    );
  });

  it('descripción: 19 falla, 20 y 1000 pasan, 1001 falla; los espacios de los extremos no cuentan', () => {
    expect(campos(valido({ descripcion: 'a'.repeat(19) }))).toContain('descripcion');
    expect(campos(valido({ descripcion: 'a'.repeat(20) }))).toEqual([]);
    expect(campos(valido({ descripcion: 'a'.repeat(1000) }))).toEqual([]);
    expect(campos(valido({ descripcion: 'a'.repeat(1001) }))).toContain('descripcion');
    expect(campos(valido({ descripcion: `  ${'a'.repeat(10)}  ` }))).toContain('descripcion');
  });

  it.each([['0'], ['-5'], ['10,5'], ['abc'], ['1e6'], ['2.000.000.000.000'], ['1.00']])('pérdida inválida: %s', (p) => {
    expect(campos(valido({ perdidaEstimada: p }))).toContain('perdidaEstimada');
  });

  it('pérdida válida: 1, sin separadores y con puntos de miles', () => {
    expect(campos(valido({ perdidaEstimada: '1' }))).toEqual([]);
    expect(parsearPesos('6.200.000')).toBe(6_200_000);
    expect(parsearPesos('6200000')).toBe(6_200_000);
    expect(parsearPesos('6.20')).toBeNull();
  });

  it('fecha: hoy pasa; mañana es futura; 2026-02-30 inválida; formato incorrecto', () => {
    expect(campos(valido({ fechaOcurrencia: '2026-11-29' }))).toEqual([]);
    expect(validarFormulario(valido({ fechaOcurrencia: '2026-11-30' }), ctxIndividual).errores['fechaOcurrencia']).toContain('posterior a hoy');
    expect(campos(valido({ fechaOcurrencia: '2026-02-30' }))).toContain('fechaOcurrencia');
    expect(campos(valido({ fechaOcurrencia: '10/11/2026' }))).toContain('fechaOcurrencia');
  });

  it('fecha: bordes de la vigencia', () => {
    expect(campos(valido({ fechaOcurrencia: '2026-03-01' }))).toEqual([]);
    expect(validarFormulario(valido({ fechaOcurrencia: '2026-02-28' }), ctxIndividual).errores['fechaOcurrencia']).toContain('vigencia');
  });

  it('cobertura que no es de la póliza', () => {
    expect(campos(valido({ cobertura: 'zonas_comunes_agua' }))).toContain('cobertura');
  });

  describe('unidad', () => {
    const col = (u: string) => valido({ cobertura: 'zonas_comunes_agua', unidad: u });
    it('obligatoria en colectivas', () => expect(campos(col(''), ctxColectiva)).toContain('unidad'));
    it('rango 1..unidades', () => {
      expect(campos(col('0'), ctxColectiva)).toContain('unidad');
      expect(campos(col('3101'), ctxColectiva)).toContain('unidad');
      expect(campos(col('abc'), ctxColectiva)).toContain('unidad');
      expect(campos(col('1'), ctxColectiva)).toEqual([]);
      expect(campos(col('3100'), ctxColectiva)).toEqual([]);
    });
    it('en individuales no se envía', () => {
      expect(validarFormulario(valido({ unidad: '5' }), ctxIndividual).solicitud?.unidad).toBeUndefined();
    });
    it('en colectivas se envía como número', () => {
      expect(validarFormulario(col('12'), ctxColectiva).solicitud?.unidad).toBe(12);
    });
  });

  it('reportante: nombre, documento y teléfono', () => {
    expect(campos(valido({ nombre: 'A' }))).toContain('reportante.nombre');
    expect(campos(valido({ documentoNumero: '12' }))).toContain('reportante.documento');
    expect(campos(valido({ documentoNumero: '12 34 56' }))).toContain('reportante.documento');
    expect(campos(valido({ telefono: '310-445' }))).toContain('reportante.telefono');
    expect(campos(valido({ telefono: '3'.repeat(16) }))).toContain('reportante.telefono');
    expect(campos(valido({ documentoTipo: 'PA', documentoNumero: 'ab12345' }))).toEqual([]);
  });
});

describe('hoyBogota', () => {
  it('usa la fecha de Bogotá (UTC-5), no la del navegador', () => {
    // 2026-11-30 03:00 UTC = 2026-11-29 22:00 en Bogotá
    expect(hoyBogota(new Date('2026-11-30T03:00:00Z'))).toBe('2026-11-29');
    expect(hoyBogota(new Date('2026-11-30T05:00:00Z'))).toBe('2026-11-30');
  });
});
