import { Injectable, computed, signal } from '@angular/core';

export type Rol = 'asesor' | 'ajustador';

/**
 * Rol de la sesion, solo en memoria (nunca en almacenamiento del navegador).
 * Es una simulacion: en produccion el rol lo determina la identidad del directorio corporativo
 * y no se elige en pantalla. El navegador solo escoge la ruta; el token lo agrega el gateway.
 */
@Injectable({ providedIn: 'root' })
export class Sesion {
  readonly rol = signal<Rol>('asesor');
  readonly rutaApi = computed(() => (this.rol() === 'ajustador' ? '/api-ajustador' : '/api'));
}
