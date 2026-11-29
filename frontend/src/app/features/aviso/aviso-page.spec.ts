import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorApi, PolizasApi } from '../../services/polizas-api';
import { ApiFalsa, POLIZA_COLECTIVA, POLIZA_INDIVIDUAL, escribir } from '../../../testing/fakes';
import { AvisoPage } from './aviso-page';

const FECHA_VALIDA = '2026-03-01'; // primer día de vigencia de POLIZA_INDIVIDUAL

let api: ApiFalsa;
let fixture: ComponentFixture<AvisoPage>;
let el: HTMLElement;

const q = <T extends HTMLElement = HTMLElement>(sel: string) => el.querySelector<T>(sel);
const texto = () => el.textContent ?? '';
const tick = async () => {
  await fixture.whenStable();
  await new Promise((r) => setTimeout(r, 0));
  await fixture.whenStable();
};
const boton = (nombre: RegExp) => [...el.querySelectorAll('button')].find((b) => nombre.test(b.textContent ?? '')) as HTMLButtonElement;

async function buscar(numero = 'HG-204118') {
  escribir(q('#numero-poliza'), numero);
  q<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await tick();
}

async function llenarFormulario(extra: { unidad?: string } = {}) {
  escribir(q('#campo-cobertura'), 'edificio_agua', 'change');
  if (extra.unidad) escribir(q('#campo-unidad'), extra.unidad);
  escribir(q('#campo-fechaOcurrencia'), FECHA_VALIDA);
  escribir(q('#campo-perdidaEstimada'), '6.200.000');
  escribir(q('#campo-descripcion'), 'Rotura de tubería en el baño principal');
  escribir(q('#campo-reportante-nombre'), 'Laura Méndez Ríos');
  escribir(q('#campo-reportante-documento'), '1020456789');
  escribir(q('#campo-reportante-telefono'), '3104458120');
  await tick();
}

async function enviarFormulario() {
  const f = [...el.querySelectorAll('form')].at(-1)!;
  f.dispatchEvent(new Event('submit', { cancelable: true }));
  await tick();
}

beforeEach(async () => {
  api = new ApiFalsa();
  await TestBed.configureTestingModule({
    imports: [AvisoPage],
    providers: [{ provide: PolizasApi, useValue: api }],
  }).compileComponents();
  fixture = TestBed.createComponent(AvisoPage);
  el = fixture.nativeElement;
  await fixture.whenStable();
});

describe('consulta de póliza', () => {
  it('muestra el resumen y los avisos con documento y teléfono enmascarados', async () => {
    await buscar('hg-204118');
    expect(api.consultas).toEqual(['HG-204118']);
    expect(q('#titulo-poliza')?.textContent).toContain('HG-204118');
    expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(texto()).toContain('****1234');
    expect(texto()).not.toMatch(/1020456789|3104458120|1020871234|3157781209/); // sin documentos ni teléfonos completos
  });

  it('un número con formato inválido no llama a la API', async () => {
    await buscar('123');
    expect(api.consultas).toHaveLength(0);
    expect(q('#error-numero')).not.toBeNull();
    expect(q('#numero-poliza')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('póliza inexistente: mensaje claro', async () => {
    api.poliza = new ErrorApi(404, 'poliza_no_encontrada');
    await buscar('HG-999999');
    expect(q('#error-carga')?.textContent).toContain('no existe');
  });

  it('timeout: mensaje y botón para reintentar (sin reintentos automáticos)', async () => {
    api.poliza = new ErrorApi(0, 'timeout');
    await buscar();
    expect(q('#error-carga')?.textContent).toContain('tardó demasiado');
    expect(api.consultas).toHaveLength(1);
    api.poliza = POLIZA_INDIVIDUAL;
    boton(/intentar de nuevo/i).click();
    await tick();
    expect(api.consultas).toHaveLength(2);
    expect(q('#titulo-poliza')).not.toBeNull();
  });

  it('póliza colectiva: muestra la columna y el campo de unidad', async () => {
    api.poliza = POLIZA_COLECTIVA;
    await buscar('PC-000412');
    expect([...el.querySelectorAll('thead th')].map((t) => t.textContent)).toContain('Unidad');
    expect(q('#campo-unidad')).not.toBeNull();
  });

  it('póliza vencida: avisa y no ofrece el formulario', async () => {
    api.poliza = { ...POLIZA_INDIVIDUAL, estado: 'vencida' };
    await buscar();
    expect(texto()).toContain('vencida');
    expect(q('#campo-cobertura')).toBeNull();
  });
});

describe('cambio de rol', () => {
  const radio = (valor: string) => q<HTMLInputElement>(`input[name="rol"][value="${valor}"]`)!;
  const POLIZA_AJUSTADOR = {
    ...POLIZA_INDIVIDUAL,
    valorReconstruccion: 475_000_000,
    coberturas: [{ codigo: 'edificio_agua', modalidad: 'valor_real', valorAsegurado: 380_000_000 }],
    avisos: POLIZA_INDIVIDUAL.avisos.map((a) => ({ ...a, reserva: 3_460_000 })),
  };

  it('empieza como asesor, sin datos reservados y con formulario', async () => {
    expect(radio('asesor').checked).toBe(true);
    expect(q('.app')?.getAttribute('data-rol')).toBe('asesor');
    await buscar();
    expect(q('#campo-cobertura')).not.toBeNull();
    expect(texto()).not.toContain('Valor de reconstrucción');
    expect(el.querySelector('th.dato-reservado-col')).toBeNull();
  });

  it('al cambiar a ajustador recarga la póliza, muestra valores y reservas y oculta el formulario', async () => {
    await buscar();
    api.poliza = POLIZA_AJUSTADOR;
    radio('ajustador').dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    expect(q('.app')?.getAttribute('data-rol')).toBe('ajustador');
    expect(api.consultas).toHaveLength(2);
    expect(texto()).toContain('Valor de reconstrucción');
    expect(texto()).toContain('valor asegurado');
    expect(el.querySelector('th.dato-reservado-col')?.textContent).toContain('Reserva');
    expect(q('#campo-cobertura')).toBeNull();
  });

  it('al volver a asesor se descartan los datos reservados', async () => {
    await buscar();
    api.poliza = POLIZA_AJUSTADOR;
    radio('ajustador').dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    api.poliza = POLIZA_INDIVIDUAL;
    radio('asesor').dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    expect(texto()).not.toContain('Valor de reconstrucción');
    expect(texto()).not.toMatch(/\$\s?380\.000\.000|\$\s?3\.460\.000/);
    expect(q('#campo-cobertura')).not.toBeNull();
  });
});

describe('registro de aviso', () => {
  beforeEach(async () => {
    await buscar();
  });

  it('con errores no llama a la API y muestra el resumen enlazado a los campos', async () => {
    await enviarFormulario();
    expect(api.simulaciones).toHaveLength(0);
    const resumen = q('#resumen-errores')!;
    expect(resumen.getAttribute('role')).toBe('alert');
    expect(resumen.querySelectorAll('a').length).toBeGreaterThanOrEqual(7);
    expect(q('#campo-cobertura')?.getAttribute('aria-invalid')).toBe('true');
    expect(q('#campo-cobertura')?.getAttribute('aria-describedby')).toBe('error-cobertura');
  });

  it('antes de confirmar informa si quedará en ajuste especial y no guarda nada todavía', async () => {
    api.estadoSimulado = 'ajuste_especial';
    await llenarFormulario();
    await enviarFormulario();
    expect(api.simulaciones).toHaveLength(1);
    expect(api.registros).toHaveLength(0);
    expect(texto()).toContain('AJUSTE ESPECIAL');
    expect(texto()).toContain('durante esta llamada');
  });

  it('si no es ajuste especial lo indica', async () => {
    await llenarFormulario();
    await enviarFormulario();
    expect(texto()).toContain('quedará en estado registrado');
    expect(texto()).not.toContain('AJUSTE ESPECIAL');
  });

  it('al confirmar registra y muestra el número de aviso', async () => {
    await llenarFormulario();
    await enviarFormulario();
    boton(/confirmar y registrar/i).click();
    await tick();
    expect(api.registros).toHaveLength(1);
    expect(api.registros[0]).toMatchObject({ perdidaEstimada: 6_200_000, reportante: { documento: 'CC 1020456789' } });
    expect(q('#titulo-exito')).not.toBeNull();
    expect(texto()).toContain('AV-200001');
    expect(api.consultas).toHaveLength(2); // la lista se refrescó
  });

  it('"Volver a editar" conserva lo escrito', async () => {
    await llenarFormulario();
    await enviarFormulario();
    boton(/volver a editar/i).click();
    await tick();
    expect(q<HTMLInputElement>('#campo-perdidaEstimada')?.value).toBe('6.200.000');
  });

  it('conexión caída al confirmar: permanece en la revisión y puede reintentar sin duplicar', async () => {
    await llenarFormulario();
    await enviarFormulario();
    api.errorRegistrar = new ErrorApi(0, 'timeout');
    boton(/confirmar y registrar/i).click();
    await tick();
    expect(q('#error-general')?.textContent).toContain('no se duplicará');
    expect(boton(/confirmar y registrar/i).disabled).toBe(false);
    api.errorRegistrar = null;
    boton(/confirmar y registrar/i).click();
    await tick();
    expect(texto()).toContain('AV-200001');
    expect(api.registros).toHaveLength(2);
    expect(api.registros[0]).toEqual(api.registros[1]); // misma solicitud: el servidor la deduplica
  });

  it('errores 400 del servidor se muestran en sus campos', async () => {
    api.errorSimular = new ErrorApi(400, 'validacion', [
      { campo: 'reportante.documento', codigo: 'formato_invalido', mensaje: 'Use tipo y número, por ejemplo: CC 1020456789.' },
    ]);
    await llenarFormulario();
    await enviarFormulario();
    expect(q('#error-reportante-documento')?.textContent).toContain('Use tipo y número');
    expect(q('#campo-reportante-documento')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('422 del servidor: mensaje general', async () => {
    api.errorSimular = new ErrorApi(422, 'fecha_fuera_vigencia');
    await llenarFormulario();
    await enviarFormulario();
    expect(q('#error-general')?.textContent).toContain('fuera de la vigencia');
  });
});

describe('datos sensibles en el navegador', () => {
  it('no usa localStorage, sessionStorage ni cookies', async () => {
    const guardar = vi.spyOn(Storage.prototype, 'setItem');
    await buscar();
    await llenarFormulario();
    await enviarFormulario();
    boton(/confirmar y registrar/i).click();
    await tick();
    expect(guardar).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
    guardar.mockRestore();
  });
});
