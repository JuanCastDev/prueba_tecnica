CREATE TABLE IF NOT EXISTS polizas (
  numero               VARCHAR(20)  NOT NULL,
  tipo                 ENUM('individual','colectiva') NOT NULL,
  unidades             INT          NOT NULL,
  vigencia_desde       DATE         NOT NULL,
  vigencia_hasta       DATE         NOT NULL,
  tomador_nombre       VARCHAR(150) NOT NULL,
  tomador_documento    VARCHAR(25)  NOT NULL,
  inmueble_tipo        VARCHAR(40)  NOT NULL,
  inmueble_ciudad      VARCHAR(60)  NOT NULL,
  inmueble_direccion   VARCHAR(150) NOT NULL,
  matricula            VARCHAR(30)  NOT NULL,
  valor_reconstruccion BIGINT       NOT NULL,
  PRIMARY KEY (numero),
  CONSTRAINT chk_polizas_vigencia CHECK (vigencia_hasta >= vigencia_desde),
  CONSTRAINT chk_polizas_unidades CHECK (unidades >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS coberturas (
  poliza_numero    VARCHAR(20) NOT NULL,
  codigo           VARCHAR(50) NOT NULL,
  modalidad        ENUM('valor_real','primer_riesgo') NOT NULL,
  valor_asegurado  BIGINT      NOT NULL,
  deducible_pct    TINYINT UNSIGNED NOT NULL,
  deducible_minimo BIGINT      NOT NULL,
  PRIMARY KEY (poliza_numero, codigo),
  CONSTRAINT fk_coberturas_poliza FOREIGN KEY (poliza_numero) REFERENCES polizas (numero)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- El id es el número de aviso (AV-<id>). dedupe_key impide registrar dos veces el mismo aviso.
CREATE TABLE IF NOT EXISTS avisos (
  id                   BIGINT       NOT NULL AUTO_INCREMENT,
  poliza_numero        VARCHAR(20)  NOT NULL,
  cobertura            VARCHAR(50)  NOT NULL,
  unidad               INT          NULL,
  fecha_ocurrencia     DATE         NOT NULL,
  perdida_estimada     BIGINT       NOT NULL,
  descripcion          VARCHAR(1000) NOT NULL,
  reportante_nombre    VARCHAR(120) NOT NULL,
  reportante_documento VARCHAR(25)  NOT NULL,
  reportante_telefono  VARCHAR(15)  NOT NULL,
  estado               ENUM('registrado','ajuste_especial') NOT NULL,
  perdida_ajustada     BIGINT       NOT NULL,
  deducible            BIGINT       NOT NULL,
  reserva              BIGINT       NOT NULL,
  dedupe_key           CHAR(64)     NOT NULL,
  creado_en            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_avisos_dedupe (dedupe_key),
  -- Cubre el listado paginado "más reciente primero" por póliza sin ordenar en memoria.
  KEY idx_avisos_poliza_fecha (poliza_numero, fecha_ocurrencia, id),
  CONSTRAINT fk_avisos_cobertura FOREIGN KEY (poliza_numero, cobertura) REFERENCES coberturas (poliza_numero, codigo),
  CONSTRAINT chk_avisos_perdida CHECK (perdida_estimada > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
