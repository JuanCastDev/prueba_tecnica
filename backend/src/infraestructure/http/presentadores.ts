import type { ResultadoConsulta } from '../../application/consultarPoliza.js';
import type { Rol } from './auth.js';

/** Solo los cuatro últimos dígitos: "CC 1020456789" -> "****6789". */
export function enmascarar(valor: string): string {
  const digitos = valor.replace(/\D/g, '');
  return `****${digitos.slice(-4)}`;
}

/**
 * Whitelist por rol: los campos reservados al ajustador solo se agregan si el rol lo es,
 * en lugar de borrarlos después (evita fugas por campos nuevos).
 */
export function presentarPoliza(r: ResultadoConsulta, rol: Rol) {
  const ajustador = rol === 'ajustador';
  const { poliza } = r;
  return {
    numero: poliza.numero,
    tipo: poliza.tipo,
    unidades: poliza.unidades,
    vigenciaDesde: poliza.vigenciaDesde,
    vigenciaHasta: poliza.vigenciaHasta,
    estado: r.estado,
    inmueble: poliza.inmueble,
    tomador: { nombre: poliza.tomador.nombre, documento: enmascarar(poliza.tomador.documento) },
    ...(ajustador ? { valorReconstruccion: poliza.valorReconstruccion } : {}),
    coberturas: poliza.coberturas.map((c) => ({
      codigo: c.codigo,
      modalidad: c.modalidad,
      ...(ajustador ? { valorAsegurado: c.valorAsegurado } : {}),
    })),
    avisos: r.avisos.map((a) => ({
      numeroAviso: a.numeroAviso,
      fechaOcurrencia: a.fechaOcurrencia,
      cobertura: a.cobertura,
      unidad: a.unidad,
      estado: a.estado,
      reportante: {
        nombre: a.reportante.nombre,
        documento: enmascarar(a.reportante.documento),
        telefono: enmascarar(a.reportante.telefono),
      },
      ...(ajustador ? { reserva: a.reserva } : {}),
    })),
    paginacion: r.paginacion,
  };
}
