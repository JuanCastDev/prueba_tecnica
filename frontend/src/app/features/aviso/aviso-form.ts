import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FORMULARIO_VACIO, TIPOS_DOCUMENTO, hoyBogota, validarFormulario } from '../../domain/validacion';
import type { ErroresFormulario, ValoresFormulario } from '../../domain/validacion';
import type { EstadoAviso, PolizaDetalle, SolicitudAviso } from '../../domain/poliza';
import { ErrorApi, PolizasApi } from '../../services/polizas-api';
import { etiquetaCobertura, formatearFecha, formatearPesos } from '../../shared/formato';

type Fase = 'editando' | 'consultando' | 'revisando' | 'enviando' | 'exito';

/** Orden de los campos en el formulario (para el resumen de errores). */
const ORDEN = [
  'cobertura',
  'unidad',
  'fechaOcurrencia',
  'perdidaEstimada',
  'descripcion',
  'reportante.nombre',
  'reportante.documento',
  'reportante.telefono',
];

const ETIQUETAS: Record<string, string> = {
  cobertura: 'Cobertura afectada',
  unidad: 'Unidad',
  fechaOcurrencia: 'Fecha de ocurrencia',
  perdidaEstimada: 'Pérdida estimada',
  descripcion: 'Descripción del siniestro',
  'reportante.nombre': 'Nombre del reportante',
  'reportante.documento': 'Documento del reportante',
  'reportante.telefono': 'Teléfono del reportante',
};

/** id del control en el DOM a partir del campo de la API. */
export const idCampo = (campo: string) => 'campo-' + campo.replace('.', '-');

@Component({
  selector: 'app-aviso-form',
  imports: [NgTemplateOutlet],
  templateUrl: './aviso-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvisoForm {
  private readonly api = inject(PolizasApi);

  readonly poliza = input.required<PolizaDetalle>();
  /** Se emite tras registrar para que la página recargue la lista de avisos. */
  readonly registrado = output<void>();

  protected readonly tiposDocumento = TIPOS_DOCUMENTO;
  protected readonly etiquetaCobertura = etiquetaCobertura;
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearPesos = formatearPesos;
  protected readonly idCampo = idCampo;

  protected readonly valores = signal<ValoresFormulario>({ ...FORMULARIO_VACIO });
  protected readonly errores = signal<ErroresFormulario>({});
  protected readonly intentado = signal(false);
  protected readonly fase = signal<Fase>('editando');
  protected readonly errorGeneral = signal('');
  protected readonly solicitud = signal<SolicitudAviso | null>(null);
  protected readonly estadoPrevisto = signal<EstadoAviso | null>(null);
  protected readonly numeroAviso = signal('');
  protected readonly estadoFinal = signal<EstadoAviso | null>(null);

  protected readonly hoy = hoyBogota();
  protected readonly fechaMaxima = computed(() => {
    const hasta = this.poliza().vigenciaHasta;
    return hasta < this.hoy ? hasta : this.hoy;
  });
  protected readonly esColectiva = computed(() => this.poliza().tipo === 'colectiva');
  protected readonly longitudDescripcion = computed(() => this.valores().descripcion.trim().length);
  protected readonly listaErrores = computed(() =>
    ORDEN.filter((c) => this.errores()[c]).map((c) => ({
      campo: c,
      etiqueta: ETIQUETAS[c] ?? c,
      mensaje: this.errores()[c] as string,
    })),
  );
  protected readonly ocupado = computed(() => this.fase() === 'consultando' || this.fase() === 'enviando');

  protected cambiar(campo: keyof ValoresFormulario, evento: Event): void {
    const valor = (evento.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
    this.valores.update((v) => ({ ...v, [campo]: valor }));
    if (this.intentado()) this.errores.set(this.validar().errores);
  }

  private validar() {
    const p = this.poliza();
    return validarFormulario(this.valores(), {
      hoy: this.hoy,
      tipo: p.tipo,
      unidades: p.unidades,
      vigenciaDesde: p.vigenciaDesde,
      vigenciaHasta: p.vigenciaHasta,
      coberturas: p.coberturas.map((c) => c.codigo),
    });
  }

  /** Valida y consulta al servidor el estado que tendría el aviso, sin guardarlo. */
  protected async revisar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.ocupado()) return;
    this.intentado.set(true);
    this.errorGeneral.set('');
    const { errores, solicitud } = this.validar();
    this.errores.set(errores);
    if (!solicitud) {
      this.enfocar('resumen-errores');
      return;
    }
    this.fase.set('consultando');
    try {
      const r = await this.api.simular(this.poliza().numero, solicitud);
      this.solicitud.set(solicitud);
      this.estadoPrevisto.set(r.estado);
      this.fase.set('revisando');
      this.enfocar('titulo-revision');
    } catch (e) {
      this.manejarError(e, 'No fue posible validar el aviso.');
    }
  }

  protected async confirmar(): Promise<void> {
    const solicitud = this.solicitud();
    if (!solicitud || this.ocupado()) return;
    this.errorGeneral.set('');
    this.fase.set('enviando');
    try {
      const r = await this.api.registrar(this.poliza().numero, solicitud);
      this.numeroAviso.set(r.numeroAviso);
      this.estadoFinal.set(r.estado);
      this.fase.set('exito');
      this.registrado.emit();
      this.enfocar('titulo-exito');
    } catch (e) {
      this.manejarError(
        e,
        'No fue posible confirmar el registro. Puede intentarlo de nuevo: si el aviso ya quedó registrado, no se duplicará.',
        'revisando',
      );
    }
  }

  protected volverAEditar(): void {
    this.fase.set('editando');
    this.errorGeneral.set('');
    this.enfocar(idCampo('cobertura'));
  }

  protected nuevoAviso(): void {
    this.valores.set({ ...FORMULARIO_VACIO });
    this.errores.set({});
    this.intentado.set(false);
    this.solicitud.set(null);
    this.estadoPrevisto.set(null);
    this.fase.set('editando');
    this.enfocar(idCampo('cobertura'));
  }

  protected irACampo(evento: Event, campo: string): void {
    evento.preventDefault();
    this.enfocar(idCampo(campo));
  }

  private manejarError(e: unknown, mensajeGeneral: string, faseSiFalla: Fase = 'editando'): void {
    const err = e instanceof ErrorApi ? e : new ErrorApi(0, 'sin_conexion');
    if (err.estado === 400 && err.errores.length > 0) {
      const mapa: ErroresFormulario = {};
      for (const x of err.errores) mapa[x.campo] = x.mensaje;
      this.errores.set(mapa);
      this.intentado.set(true);
      this.fase.set('editando');
      this.enfocar('resumen-errores');
      return;
    }
    this.fase.set(faseSiFalla);
    if (err.estado === 422) {
      this.fase.set('editando');
      this.errorGeneral.set(
        err.codigo === 'poliza_vencida'
          ? 'La póliza está vencida: no se pueden registrar avisos.'
          : 'La fecha de ocurrencia está fuera de la vigencia de la póliza.',
      );
    } else if (err.codigo === 'timeout' || err.codigo === 'sin_conexion') {
      this.errorGeneral.set(`${mensajeGeneral} La conexión es lenta o está interrumpida.`);
    } else {
      this.errorGeneral.set(mensajeGeneral);
    }
    this.enfocar('error-general');
  }

  private enfocar(id: string): void {
    setTimeout(() => document.getElementById(id)?.focus(), 0);
  }
}
