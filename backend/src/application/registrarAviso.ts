import { createHash } from 'node:crypto';
import type { EstadoAviso } from '../domain/aviso.js';
import {
  ErrorValidacion,
  FechaFueraVigencia,
  PolizaNoEncontrada,
  PolizaVencida,
  type ErrorCampo,
} from '../domain/errores.js';
import { estadoPoliza } from '../domain/poliza.js';
import { calcularReserva, decidirEstado } from '../domain/reserva.js';
import type { AvisoRepositorio, PolizaRepositorio, Reloj } from './puertos.js';
import { validarAviso, type ComandoAviso } from './validarAviso.js';

export interface ResultadoRegistro {
  numeroAviso?: string;
  estado: EstadoAviso;
  /** true si no se persistió nada (simulación). */
  simulado: boolean;
  /** true si la solicitud ya estaba registrada (reenvío). */
  duplicado: boolean;
}

/**
 * Un aviso es duplicado si coincide póliza, cobertura, unidad, fecha de ocurrencia y
 * documento del reportante. Se garantiza con un índice único sobre esta clave.
 */
export function claveDeduplicacion(poliza: string, c: ComandoAviso): string {
  return createHash('sha256')
    .update(`${poliza}|${c.cobertura}|${c.unidad ?? 0}|${c.fechaOcurrencia}|${c.reportante.documento}`)
    .digest('hex');
}

export class RegistrarAviso {
  constructor(
    private readonly polizas: PolizaRepositorio,
    private readonly avisos: AvisoRepositorio,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(numero: string, body: unknown, opciones: { simular: boolean }): Promise<ResultadoRegistro> {
    const hoy = this.reloj.hoy();
    const { errores, comando } = validarAviso(body, hoy);
    if (!comando) throw new ErrorValidacion(errores);

    const poliza = await this.polizas.obtener(numero);
    if (!poliza) throw new PolizaNoEncontrada();

    const erroresPoliza: ErrorCampo[] = [];
    const cobertura = poliza.coberturas.find((c) => c.codigo === comando.cobertura);
    if (!cobertura)
      erroresPoliza.push({ campo: 'cobertura', codigo: 'cobertura_no_pertenece', mensaje: 'La cobertura no pertenece a la póliza.' });

    if (poliza.tipo === 'colectiva') {
      if (comando.unidad === null)
        erroresPoliza.push({ campo: 'unidad', codigo: 'requerido', mensaje: 'La unidad es obligatoria en pólizas colectivas.' });
      else if (comando.unidad > poliza.unidades)
        erroresPoliza.push({ campo: 'unidad', codigo: 'fuera_de_rango', mensaje: `La unidad debe estar entre 1 y ${poliza.unidades}.` });
    } else if (comando.unidad !== null) {
      erroresPoliza.push({ campo: 'unidad', codigo: 'no_aplica', mensaje: 'La unidad solo aplica a pólizas colectivas.' });
    }
    if (erroresPoliza.length || !cobertura) throw new ErrorValidacion(erroresPoliza);

    if (estadoPoliza(poliza, hoy) === 'vencida') throw new PolizaVencida();
    if (comando.fechaOcurrencia < poliza.vigenciaDesde || comando.fechaOcurrencia > poliza.vigenciaHasta)
      throw new FechaFueraVigencia();

    const estado = decidirEstado(comando.perdidaEstimada, cobertura);
    if (opciones.simular) return { estado, simulado: true, duplicado: false };

    const calculo = calcularReserva(comando.perdidaEstimada, cobertura, poliza.valorReconstruccion);
    const guardado = await this.avisos.crear({
      polizaNumero: poliza.numero,
      cobertura: comando.cobertura,
      unidad: comando.unidad,
      fechaOcurrencia: comando.fechaOcurrencia,
      perdidaEstimada: comando.perdidaEstimada,
      descripcion: comando.descripcion,
      reportante: comando.reportante,
      estado,
      ...calculo,
      claveDeduplicacion: claveDeduplicacion(poliza.numero, comando),
    });
    return { numeroAviso: guardado.numeroAviso, estado: guardado.estado, simulado: false, duplicado: !guardado.creado };
  }
}
