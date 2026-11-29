INSERT IGNORE INTO polizas
 (numero, tipo, unidades, vigencia_desde, vigencia_hasta, tomador_nombre, tomador_documento, inmueble_tipo, inmueble_ciudad, inmueble_direccion, matricula, valor_reconstruccion)
VALUES
 ('HG-204118','individual',1,'2026-03-01','2027-03-01','Laura Méndez Ríos','CC 1020456789','Apartamento','Bogotá','Cra 15 # 93-47 apto 502','50C-1834521',475000000),
 ('HG-198342','individual',1,'2026-01-15','2027-01-15','Andrés Felipe Ortiz','CC 79845120','Casa','Chía','Vereda Fonquetá lote 12','50N-2201876',610000000),
 ('HG-150007','individual',1,'2025-12-01','2026-12-01','Marcela Quintero Gil','CC 43872001','Apartamento','Medellín','Cl 10 # 43D-25 apto 801','001-1123344',298000000),
 ('HG-221907','individual',1,'2025-10-10','2026-10-10','Jorge Iván Lozano','CC 16789432','Casa','Cali','Cra 66 # 9-120','370-845120',350000000),
 ('PC-000731','colectiva',4800,'2026-02-01','2027-02-01','Conjunto Residencial Altos de la Frontera P.H.','NIT 900456321','Conjunto','Medellín','Cl 18 Sur # 25-60','001-998877',12250000000),
 ('PC-000412','colectiva',3100,'2026-05-01','2027-05-01','Conjunto Residencial Bosque de Niza P.H.','NIT 830112233','Conjunto','Bogotá','Cl 127 # 58-30','50N-776655',8900000000);

INSERT IGNORE INTO coberturas (poliza_numero, codigo, modalidad, valor_asegurado, deducible_pct, deducible_minimo) VALUES
 ('HG-204118','edificio_incendio','valor_real',380000000,0,0),
 ('HG-204118','edificio_agua','valor_real',380000000,10,1500000),
 ('HG-204118','contenidos_hurto','primer_riesgo',40000000,15,1000000),
 ('HG-198342','edificio_incendio','valor_real',610000000,0,0),
 ('HG-198342','edificio_agua','valor_real',610000000,10,1500000),
 ('HG-150007','edificio_agua','valor_real',298000000,10,1500000),
 ('HG-150007','contenidos_hurto','primer_riesgo',25000000,15,1000000),
 ('HG-221907','edificio_incendio','valor_real',350000000,0,0),
 ('PC-000731','zonas_comunes_agua','valor_real',12250000000,10,5000000),
 ('PC-000412','zonas_comunes_agua','valor_real',7120000000,10,5000000);

-- Avisos históricos con su reserva ya calculada (regla proporcional 380/475 en edificio_agua).
-- dedupe_key usa la misma fórmula que la aplicación: poliza|cobertura|unidad(0 si no aplica)|fecha|documento.
INSERT IGNORE INTO avisos
 (id, poliza_numero, cobertura, unidad, fecha_ocurrencia, perdida_estimada, descripcion,
  reportante_nombre, reportante_documento, reportante_telefono, estado, perdida_ajustada, deducible, reserva, dedupe_key)
VALUES
 (117902,'HG-204118','edificio_agua',NULL,'2026-05-09',6200000,'Aviso histórico migrado: daño por agua en edificio.',
  'Laura Méndez Ríos','CC 1020456789','3104458120','registrado',4960000,1500000,3460000,
  SHA2('HG-204118|edificio_agua|0|2026-05-09|CC 1020456789',256)),
 (118011,'HG-204118','contenidos_hurto',NULL,'2026-08-21',9800000,'Aviso histórico migrado: hurto de contenidos.',
  'Laura Méndez Ríos','CC 1020456789','3104458120','registrado',9800000,1470000,8330000,
  SHA2('HG-204118|contenidos_hurto|0|2026-08-21|CC 1020456789',256)),
 (118150,'HG-204118','edificio_agua',NULL,'2026-11-02',3100000,'Aviso histórico migrado: daño por agua en edificio.',
  'Tomás Méndez Ríos','CC 1020871234','3157781209','registrado',2480000,1500000,980000,
  SHA2('HG-204118|edificio_agua|0|2026-11-02|CC 1020871234',256));
