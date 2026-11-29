import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { ApiFalsa, POLIZA_COLECTIVA, escribir } from '../../../testing/fakes';
import { PolizasApi } from '../../services/polizas-api';
import { AvisoPage } from './aviso-page';

/**
 * Revisión automática WCAG 2.2 AA con axe-core sobre cada estado de la pantalla.
 * jsdom no calcula estilos, por eso `color-contrast` se desactiva aquí: los colores
 * están definidos en styles/variables.css con relaciones de contraste ≥ 4.5:1 (ver DECISIONES.md).
 */
const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function revisar(el: HTMLElement) {
  const r = await axe.run(el, { runOnly: { type: 'tag', values: ETIQUETAS }, rules: { 'color-contrast': { enabled: false } } });
  return r.violations.map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

let fixture: ComponentFixture<AvisoPage>;
let el: HTMLElement;
let api: ApiFalsa;
const q = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s);
const tick = async () => {
  await fixture.whenStable();
  await new Promise((r) => setTimeout(r, 0));
  await fixture.whenStable();
};

beforeEach(async () => {
  api = new ApiFalsa();
  api.poliza = POLIZA_COLECTIVA;
  await TestBed.configureTestingModule({ imports: [AvisoPage], providers: [{ provide: PolizasApi, useValue: api }] }).compileComponents();
  fixture = TestBed.createComponent(AvisoPage);
  el = fixture.nativeElement;
  await fixture.whenStable();
});

async function cargar() {
  escribir(q('#numero-poliza'), 'PC-000412');
  q<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await tick();
}

describe('accesibilidad (axe-core, WCAG 2.2 AA)', () => {
  it('pantalla inicial', async () => {
    expect(await revisar(el)).toEqual([]);
  });

  it('búsqueda con error', async () => {
    escribir(q('#numero-poliza'), 'xx');
    q<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();
    expect(await revisar(el)).toEqual([]);
  });

  it('póliza cargada con formulario y tabla de avisos', async () => {
    await cargar();
    expect(await revisar(el)).toEqual([]);
  });

  it('formulario con errores de validación', async () => {
    await cargar();
    [...el.querySelectorAll('form')].at(-1)!.dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();
    expect(q('#resumen-errores')).not.toBeNull();
    expect(await revisar(el)).toEqual([]);
  });

  it('vista de ajustador con valores reservados', async () => {
    api.poliza = {
      ...POLIZA_COLECTIVA,
      valorReconstruccion: 8_900_000_000,
      coberturas: [{ codigo: 'zonas_comunes_agua', modalidad: 'valor_real', valorAsegurado: 7_120_000_000 }],
      avisos: POLIZA_COLECTIVA.avisos.map((a) => ({ ...a, reserva: 3_000_000 })),
    };
    await cargar();
    (q('input[name="rol"][value="ajustador"]') as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    expect(q('.app')?.getAttribute('data-rol')).toBe('ajustador');
    expect(await revisar(el)).toEqual([]);
  });

  it('revisión previa con ajuste especial', async () => {
    api.estadoSimulado = 'ajuste_especial';
    await cargar();
    escribir(q('#campo-cobertura'), 'zonas_comunes_agua', 'change');
    escribir(q('#campo-unidad'), '12');
    escribir(q('#campo-fechaOcurrencia'), '2026-05-01');
    escribir(q('#campo-perdidaEstimada'), '9000000');
    escribir(q('#campo-descripcion'), 'Filtración en la zona común del piso tres');
    escribir(q('#campo-reportante-nombre'), 'Ana Pérez');
    escribir(q('#campo-reportante-documento'), '12345678');
    escribir(q('#campo-reportante-telefono'), '3001234567');
    [...el.querySelectorAll('form')].at(-1)!.dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();
    expect(q('#titulo-revision')).not.toBeNull();
    expect(await revisar(el)).toEqual([]);
  });
});
