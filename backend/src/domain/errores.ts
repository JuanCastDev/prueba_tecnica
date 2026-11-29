export interface ErrorCampo {
  campo: string;
  codigo: string;
  mensaje: string;
}

export class ErrorValidacion extends Error {
  constructor(readonly errores: ErrorCampo[]) {
    super('validacion');
  }
}

export class PolizaNoEncontrada extends Error {
  constructor() {
    super('poliza_no_encontrada');
  }
}

export class PolizaVencida extends Error {
  constructor() {
    super('poliza_vencida');
  }
}

export class FechaFueraVigencia extends Error {
  constructor() {
    super('fecha_fuera_vigencia');
  }
}
