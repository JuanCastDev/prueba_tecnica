const fechaFmt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' });
const pesosFmt = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** "2026-11-02" -> "2 nov 2026" (sin desplazamientos por zona horaria). */
export function formatearFecha(iso: string): string {
  return fechaFmt.format(new Date(`${iso}T00:00:00Z`));
}

export function formatearPesos(valor: number): string {
  return pesosFmt.format(valor);
}

/** "edificio_agua" -> "Edificio agua" */
export function etiquetaCobertura(codigo: string): string {
  const texto = codigo.replaceAll('_', ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function etiquetaEstado(estado: string): string {
  return estado === 'ajuste_especial' ? 'Ajuste especial' : estado === 'registrado' ? 'Registrado' : estado;
}
