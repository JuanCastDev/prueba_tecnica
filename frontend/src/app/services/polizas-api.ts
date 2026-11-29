import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { Sesion } from './sesion';
import type {
  ErrorCampoApi,
  PolizaDetalle,
  ResultadoRegistro,
  ResultadoSimulacion,
  SolicitudAviso,
} from '../domain/poliza';

/** Una petición lenta falla a los 10 s con un mensaje claro. No hay reintentos automáticos. */
export const TIMEOUT_MS = 10_000;

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    readonly errores: ErrorCampoApi[] = [],
  ) {
    super(codigo);
  }
}

function traducir(e: unknown): ErrorApi {
  if (e instanceof HttpErrorResponse) {
    const cuerpo = (e.error ?? {}) as { codigo?: string; errores?: ErrorCampoApi[] };
    return new ErrorApi(e.status, cuerpo.codigo ?? (e.status === 0 ? 'sin_conexion' : 'error'), cuerpo.errores ?? []);
  }
  return new ErrorApi(0, (e as Error)?.name === 'TimeoutError' ? 'timeout' : 'sin_conexion');
}

@Injectable({ providedIn: 'root' })
export class PolizasApi {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(Sesion);

  consultar(numero: string, page: number, pageSize: number): Promise<PolizaDetalle> {
    return this.llamar(
      this.http.get<PolizaDetalle>(`${this.sesion.rutaApi()}/polizas/${encodeURIComponent(numero)}`, {
        params: { page, pageSize },
      }),
    );
  }

  /** Calcula el estado que tendría el aviso sin guardarlo. */
  simular(numero: string, solicitud: SolicitudAviso): Promise<ResultadoSimulacion> {
    return this.llamar(
      this.http.post<ResultadoSimulacion>(`${this.sesion.rutaApi()}/polizas/${encodeURIComponent(numero)}/avisos`, solicitud, {
        params: { simular: 'true' },
      }),
    );
  }

  /** El servidor es idempotente: reenviar la misma solicitud devuelve el mismo aviso. */
  registrar(numero: string, solicitud: SolicitudAviso): Promise<ResultadoRegistro> {
    return this.llamar(
      this.http.post<ResultadoRegistro>(`${this.sesion.rutaApi()}/polizas/${encodeURIComponent(numero)}/avisos`, solicitud),
    );
  }

  private async llamar<T>(peticion: import('rxjs').Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(peticion.pipe(timeout(TIMEOUT_MS)));
    } catch (e) {
      throw traducir(e);
    }
  }
}
