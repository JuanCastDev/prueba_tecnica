import { beforeEach, describe, expect, it } from 'vitest';
import { RegistrarAviso } from '../src/application/registrarAviso.js';
import { validarAviso } from '../src/application/validarAviso.js';
import { ErrorValidacion, FechaFueraVigencia, PolizaNoEncontrada, PolizaVencida } from '../src/domain/errores.js';
import { AvisosMemoria, HOY, PolizasMemoria, avisoValido, reloj } from './fixtures.js';

const codigos = (body: unknown) => validarAviso(body, HOY).errores.map((e) => `${e.campo}:${e.codigo}`);

describe('validarAviso (forma)', () => {
  it('acepta un cuerpo válido y normaliza el documento', () => {
    const r = validarAviso(avisoValido({ reportante: { nombre: 'Ana', documento: 'cc 123456', telefono: '3001234567' } }), HOY);
    expect(r.errores).toEqual([]);
    expect(r.comando?.reportante.documento).toBe('CC 123456');
  });

  it('cuerpo vacío o no objeto: reporta todos los requeridos', () => {
    expect(codigos({})).toEqual(expect.arrayContaining(['cobertura:requerido', 'fechaOcurrencia:requerido', 'perdidaEstimada:requerido', 'descripcion:requerido', 'reportante:requerido']));
    expect(codigos(null).length).toBeGreaterThan(0);
  });

  it.each([
    ['0', 0], ['negativa', -5], ['decimal', 10.5], ['texto', '1000'], ['demasiado grande', 2_000_000_000_000],
  ])('pérdida inválida: %s', (_n, v) => expect(codigos(avisoValido({ perdidaEstimada: v })).some((c) => c.startsWith('perdidaEstimada:'))).toBe(true));

  it('pérdida de 1 peso es válida', () => expect(codigos(avisoValido({ perdidaEstimada: 1 }))).toEqual([]));

  it('descripción: 19 caracteres falla, 20 y 1000 pasan, 1001 falla', () => {
    expect(codigos(avisoValido({ descripcion: 'a'.repeat(19) }))).toContain('descripcion:longitud_invalida');
    expect(codigos(avisoValido({ descripcion: 'a'.repeat(20) }))).toEqual([]);
    expect(codigos(avisoValido({ descripcion: 'a'.repeat(1000) }))).toEqual([]);
    expect(codigos(avisoValido({ descripcion: 'a'.repeat(1001) }))).toContain('descripcion:longitud_invalida');
  });

  it('descripción: los espacios de los extremos no cuentan', () => {
    expect(codigos(avisoValido({ descripcion: `  ${'a'.repeat(10)}  ` }))).toContain('descripcion:longitud_invalida');
  });

  it('fecha: hoy pasa, mañana es futura, 2026-02-30 es inválida, formato incorrecto', () => {
    expect(codigos(avisoValido({ fechaOcurrencia: HOY }))).toEqual([]);
    expect(codigos(avisoValido({ fechaOcurrencia: '2026-11-30' }))).toContain('fechaOcurrencia:fecha_futura');
    expect(codigos(avisoValido({ fechaOcurrencia: '2026-02-30' }))).toContain('fechaOcurrencia:formato_invalido');
    expect(codigos(avisoValido({ fechaOcurrencia: '10/11/2026' }))).toContain('fechaOcurrencia:formato_invalido');
  });

  it('reportante: documento y teléfono con formato', () => {
    const rep = (o: object) => avisoValido({ reportante: { nombre: 'Ana Pérez', documento: 'CC 1020456789', telefono: '3104458120', ...o } });
    expect(codigos(rep({ documento: '1020456789' }))).toContain('reportante.documento:formato_invalido');
    expect(codigos(rep({ telefono: '310-445' }))).toContain('reportante.telefono:formato_invalido');
    expect(codigos(rep({ nombre: 'A' }))).toContain('reportante.nombre:longitud_invalida');
  });

  it('los mensajes de error no incluyen el valor enviado', () => {
    const { errores } = validarAviso(avisoValido({ reportante: { nombre: 'Ana', documento: 'ZZ 99999999', telefono: '3104458120' } }), HOY);
    expect(JSON.stringify(errores)).not.toContain('99999999');
  });
});

describe('RegistrarAviso', () => {
  let avisos: AvisosMemoria;
  let uc: RegistrarAviso;
  beforeEach(() => {
    avisos = new AvisosMemoria();
    uc = new RegistrarAviso(new PolizasMemoria(), avisos, reloj);
  });
  const registrar = (poliza: string, body: unknown, simular = false) => uc.ejecutar(poliza, body, { simular });

  it('registra y guarda la reserva calculada con la cobertura afectada', async () => {
    const r = await registrar('HG-204118', avisoValido());
    expect(r).toMatchObject({ estado: 'registrado', simulado: false, duplicado: false });
    expect(avisos.guardados[0]).toMatchObject({ perdidaAjustada: 4_960_000, deducible: 1_500_000, reserva: 3_460_000 });
  });

  it('pérdida mayor al valor asegurado: ajuste_especial', async () => {
    const r = await registrar('HG-204118', avisoValido({ perdidaEstimada: 380_000_001 }));
    expect(r.estado).toBe('ajuste_especial');
  });

  it('pérdida igual al valor asegurado: registrado', async () => {
    const r = await registrar('HG-204118', avisoValido({ perdidaEstimada: 380_000_000 }));
    expect(r.estado).toBe('registrado');
  });

  it('simular no persiste y devuelve el mismo estado', async () => {
    const r = await registrar('HG-204118', avisoValido({ perdidaEstimada: 380_000_001 }), true);
    expect(r).toMatchObject({ estado: 'ajuste_especial', simulado: true });
    expect(avisos.guardados).toHaveLength(0);
  });

  it('el mismo aviso reenviado no se registra dos veces y devuelve el original', async () => {
    const a = await registrar('HG-204118', avisoValido());
    const b = await registrar('HG-204118', avisoValido());
    expect(b.numeroAviso).toBe(a.numeroAviso);
    expect(b.duplicado).toBe(true);
    expect(avisos.guardados).toHaveLength(1);
  });

  it('el reenvío ignora diferencias de mayúsculas en el documento', async () => {
    await registrar('HG-204118', avisoValido());
    const b = await registrar('HG-204118', avisoValido({ reportante: { nombre: 'Laura', documento: 'cc 1020456789', telefono: '3104458120' } }));
    expect(b.duplicado).toBe(true);
  });

  it('otro día u otro reportante sí es un aviso nuevo', async () => {
    await registrar('HG-204118', avisoValido());
    await registrar('HG-204118', avisoValido({ fechaOcurrencia: '2026-11-11' }));
    await registrar('HG-204118', avisoValido({ reportante: { nombre: 'Tomás', documento: 'CC 1020871234', telefono: '3157781209' } }));
    expect(avisos.guardados).toHaveLength(3);
  });

  it('póliza inexistente: 404', async () => {
    await expect(registrar('HG-000000', avisoValido())).rejects.toBeInstanceOf(PolizaNoEncontrada);
  });

  it('póliza vencida: PolizaVencida', async () => {
    await expect(registrar('HG-221907', avisoValido({ cobertura: 'edificio_incendio', fechaOcurrencia: '2026-09-01' }))).rejects.toBeInstanceOf(PolizaVencida);
  });

  it('fecha fuera de vigencia (antes del inicio y después del fin)', async () => {
    await expect(registrar('HG-204118', avisoValido({ fechaOcurrencia: '2026-02-28' }))).rejects.toBeInstanceOf(FechaFueraVigencia);
    // vigencia hasta 2027-03-01 pero "hoy" es 2026-11-29: una fecha posterior es futura (400), no 422
    await expect(registrar('HG-204118', avisoValido({ fechaOcurrencia: '2027-01-01' }))).rejects.toBeInstanceOf(ErrorValidacion);
  });

  it('borde de vigencia: el primer día de vigencia es válido', async () => {
    const r = await registrar('HG-204118', avisoValido({ fechaOcurrencia: '2026-03-01' }));
    expect(r.estado).toBe('registrado');
  });

  it('cobertura que no es de la póliza: 400', async () => {
    await expect(registrar('HG-204118', avisoValido({ cobertura: 'zonas_comunes_agua' }))).rejects.toMatchObject({ errores: [{ campo: 'cobertura', codigo: 'cobertura_no_pertenece' }] });
  });

  describe('unidad', () => {
    const colectiva = (u?: unknown) => avisoValido({ cobertura: 'zonas_comunes_agua', fechaOcurrencia: '2026-11-10', ...(u === undefined ? {} : { unidad: u }) });
    it('obligatoria en colectivas', async () => {
      await expect(registrar('PC-000412', colectiva())).rejects.toMatchObject({ errores: [{ campo: 'unidad', codigo: 'requerido' }] });
    });
    it('rango 1..unidades (bordes)', async () => {
      await expect(registrar('PC-000412', colectiva(0))).rejects.toBeInstanceOf(ErrorValidacion);
      await expect(registrar('PC-000412', colectiva(3101))).rejects.toMatchObject({ errores: [{ campo: 'unidad', codigo: 'fuera_de_rango' }] });
      expect((await registrar('PC-000412', colectiva(1))).estado).toBe('registrado');
      expect((await registrar('PC-000412', colectiva(3100))).estado).toBe('registrado');
    });
    it('en individuales no aplica', async () => {
      await expect(registrar('HG-204118', avisoValido({ unidad: 1 }))).rejects.toMatchObject({ errores: [{ campo: 'unidad', codigo: 'no_aplica' }] });
    });
    it('misma unidad distinta = aviso distinto', async () => {
      await registrar('PC-000412', colectiva(5));
      await registrar('PC-000412', colectiva(6));
      expect(avisos.guardados).toHaveLength(2);
    });
  });
});
