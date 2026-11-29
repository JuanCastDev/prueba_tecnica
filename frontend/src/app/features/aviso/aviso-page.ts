import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { PolizaDetalle } from '../../domain/poliza';
import { ErrorApi, PolizasApi } from '../../services/polizas-api';
import { etiquetaCobertura, etiquetaEstado, formatearFecha, formatearPesos } from '../../shared/formato';
import { Sesion, type Rol } from '../../services/sesion';
import { AvisoForm } from './aviso-form';

const FORMATO_NUMERO = /^[A-Z]{2}-\d{6}$/;
export const PAGE_SIZE = 50;

@Component({
  selector: 'app-aviso-page',
  imports: [AvisoForm],
  templateUrl: './aviso-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvisoPage {
  private readonly api = inject(PolizasApi);
  private readonly sesion = inject(Sesion);
  private consulta = 0;

  protected readonly etiquetaCobertura = etiquetaCobertura;
  protected readonly etiquetaEstado = etiquetaEstado;
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearPesos = formatearPesos;
  protected readonly rol = this.sesion.rol;

  protected readonly numero = signal('');
  protected readonly errorNumero = signal('');
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal('');
  protected readonly poliza = signal<PolizaDetalle | null>(null);
  protected readonly anuncio = signal('');

  protected readonly totalPaginas = computed(() => {
    const p = this.poliza()?.paginacion;
    return p ? Math.max(1, Math.ceil(p.total / p.pageSize)) : 1;
  });

  /** Simulacion del cambio de usuario. Se descarta lo cargado para no mezclar datos de un rol con otro. */
  protected async cambiarRol(nuevo: Rol): Promise<void> {
    if (nuevo === this.sesion.rol()) return;
    const actual = this.poliza()?.numero;
    this.sesion.rol.set(nuevo);
    this.poliza.set(null);
    this.errorCarga.set('');
    this.anuncio.set(`Rol cambiado a ${nuevo === 'asesor' ? 'asesor' : 'ajustador'}.`);
    if (actual) await this.cargar(actual, 1, true);
  }

  protected cambiarNumero(evento: Event): void {
    this.numero.set((evento.target as HTMLInputElement).value);
  }

  protected async buscar(evento: Event): Promise<void> {
    evento.preventDefault();
    const numero = this.numero().trim().toUpperCase();
    if (!numero) {
      this.errorNumero.set('Escriba el número de la póliza.');
      return;
    }
    if (!FORMATO_NUMERO.test(numero)) {
      this.errorNumero.set('Use dos letras, un guion y seis dígitos. Ejemplo: HG-204118.');
      return;
    }
    this.errorNumero.set('');
    this.poliza.set(null);
    await this.cargar(numero, 1, true);
  }

  protected async reintentar(): Promise<void> {
    await this.cargar(this.numero().trim().toUpperCase(), 1, true);
  }

  protected async irAPagina(pagina: number): Promise<void> {
    const p = this.poliza();
    if (p) await this.cargar(p.numero, pagina, false);
  }

  /** Refresca la lista tras registrar un aviso, sin mover el foco. */
  protected async refrescar(): Promise<void> {
    const p = this.poliza();
    if (p) await this.cargar(p.numero, 1, false, false);
  }

  private async cargar(numero: string, pagina: number, enfocar: boolean, mostrarCarga = true): Promise<void> {
    const id = ++this.consulta; // descarta respuestas de consultas anteriores
    this.errorCarga.set('');
    if (mostrarCarga) {
      this.cargando.set(true);
      this.anuncio.set('Cargando póliza…');
    }
    try {
      const poliza = await this.api.consultar(numero, pagina, PAGE_SIZE);
      if (id !== this.consulta) return;
      this.poliza.set(poliza);
      if (mostrarCarga) this.anuncio.set(`Póliza ${poliza.numero} cargada. ${poliza.paginacion.total} avisos.`);
      if (enfocar) setTimeout(() => document.getElementById('titulo-poliza')?.focus(), 0);
    } catch (e) {
      if (id !== this.consulta) return;
      const err = e instanceof ErrorApi ? e : new ErrorApi(0, 'sin_conexion');
      this.anuncio.set('');
      this.errorCarga.set(
        err.estado === 404
          ? 'La póliza no existe. Verifique el número.'
          : err.estado === 401
            ? 'No tiene autorización para consultar pólizas.'
            : err.codigo === 'timeout'
              ? 'La consulta tardó demasiado. Puede intentarlo de nuevo.'
              : 'No fue posible cargar la póliza. Puede intentarlo de nuevo.',
      );
      if (mostrarCarga) setTimeout(() => document.getElementById('error-carga')?.focus(), 0);
    } finally {
      if (id === this.consulta) this.cargando.set(false);
    }
  }
}
