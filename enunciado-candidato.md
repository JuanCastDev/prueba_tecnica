# Prueba técnica — Desarrollador de Software (full-stack) — DS-FS-20261119-pk6j

## 1. Antes de empezar

- Tienes 120 minutos desde que abres este documento. Registra en DECISIONES.md la hora de inicio, la hora en que terminaste la Parte 1 y la hora de fin.
- Lee todo el enunciado antes de empezar. Las tres partes son obligatorias.
- Tiempo sugerido: Parte 1 30 min · Parte 2 25 min · Parte 3 20 min · DECISIONES.md 12 min.
- Si el tiempo no alcanza, trabaja en este orden: Parte 1, Parte 2, Parte 3. Entrega lo que tengas y explica en DECISIONES.md qué faltó y cómo lo resolverías.
- No se espera: más de un corte vertical; diseño visual propio de alta fidelidad; despliegue en la nube; integración con proveedores reales de autenticación; más endpoints, pantallas o entidades de los indicados.
- Si algo es ambiguo, no preguntes: decide, documenta el supuesto en DECISIONES.md y sigue.
- Se valora la solución más adecuada para el contexto descrito: rendimiento, seguridad, mantenibilidad y buenas prácticas. Que funcione no basta.

## 2. Contexto de negocio

Aseguradora Cordillera vende pólizas de hogar individuales y colectivas; las colectivas cubren conjuntos residenciales completos. Hoy el aviso de siniestro se recibe por teléfono en tres sedes (Bogotá, Medellín y Cali) y se anota en una hoja de cálculo que un ajustador transcribe al día siguiente. Eso retrasa la reserva de siniestros avisados, que debe constituirse desde el aviso, y deja avisos repetidos. Desde octubre, Medellín usa una pantalla piloto construida por otro equipo, que tuvo un incidente el lunes 16 de noviembre. El área de siniestros quiere reemplazarla por un corte vertical nuevo para las tres sedes. La aseguradora maneja datos personales de tomadores y reportantes (Ley 1581 de 2012) y datos comerciales de avalúos y valores asegurados que solo ven los ajustadores.

## 3. Objetivo

Construir el corte vertical del aviso de siniestro de hogar (API, persistencia y pantalla del asesor) para reemplazar el piloto, analizar su incidente y dejar el corte listo para que el equipo lo extienda.

## 4. Datos iniciales y glosario

Estos son los únicos insumos de la prueba. No necesitas buscar información externa.

### 4.1 Datos de ejemplo

Pólizas (dos son colectivas; la cartera tiene 212 pólizas colectivas de entre 300 y 4.800 unidades cada una y un promedio histórico de 6,5 avisos por unidad: la PC-000731 acumula unos 31.000 avisos y la PC-000412 unos 20.000):

| numero | tipo | tomador | documento tomador | inmueble | matrícula | unidades | vigencia desde | vigencia hasta | valor de reconstrucción (último avalúo) |
|---|---|---|---|---|---|---|---|---|---|
| HG-204118 | individual | Laura Méndez Ríos | CC 1020456789 | Apartamento, Cra 15 # 93-47 apto 502, Bogotá | 50C-1834521 | 1 | 2026-03-01 | 2027-03-01 | 475.000.000 |
| HG-198342 | individual | Andrés Felipe Ortiz | CC 79845120 | Casa, Vereda Fonquetá lote 12, Chía | 50N-2201876 | 1 | 2026-01-15 | 2027-01-15 | 610.000.000 |
| HG-150007 | individual | Marcela Quintero Gil | CC 43872001 | Apartamento, Cl 10 # 43D-25 apto 801, Medellín | 001-1123344 | 1 | 2025-12-01 | 2026-12-01 | 298.000.000 |
| HG-221907 | individual | Jorge Iván Lozano | CC 16789432 | Casa, Cra 66 # 9-120, Cali | 370-845120 | 1 | 2025-10-10 | 2026-10-10 | 350.000.000 |
| PC-000731 | colectiva | Conjunto Residencial Altos de la Frontera P.H. | NIT 900456321 | Conjunto, Cl 18 Sur # 25-60, Medellín | 001-998877 | 4800 | 2026-02-01 | 2027-02-01 | 12.250.000.000 |
| PC-000412 | colectiva | Conjunto Residencial Bosque de Niza P.H. | NIT 830112233 | Conjunto, Cl 127 # 58-30, Bogotá | 50N-776655 | 3100 | 2026-05-01 | 2027-05-01 | 8.900.000.000 |

Coberturas de cada póliza (valores en pesos colombianos):

| poliza | cobertura | modalidad | valor asegurado | deducible % | deducible mínimo |
|---|---|---|---|---|---|
| HG-204118 | edificio_incendio | valor real | 380.000.000 | 0 | 0 |
| HG-204118 | edificio_agua | valor real | 380.000.000 | 10 | 1.500.000 |
| HG-204118 | contenidos_hurto | primer riesgo | 40.000.000 | 15 | 1.000.000 |
| HG-198342 | edificio_incendio | valor real | 610.000.000 | 0 | 0 |
| HG-198342 | edificio_agua | valor real | 610.000.000 | 10 | 1.500.000 |
| HG-150007 | edificio_agua | valor real | 298.000.000 | 10 | 1.500.000 |
| HG-150007 | contenidos_hurto | primer riesgo | 25.000.000 | 15 | 1.000.000 |
| HG-221907 | edificio_incendio | valor real | 350.000.000 | 0 | 0 |
| PC-000731 | zonas_comunes_agua | valor real | 12.250.000.000 | 10 | 5.000.000 |
| PC-000412 | zonas_comunes_agua | valor real | 7.120.000.000 | 10 | 5.000.000 |

Avisos existentes de la póliza HG-204118:

| numero aviso | fecha ocurrencia | cobertura | pérdida estimada | reportante | documento | teléfono | estado |
|---|---|---|---|---|---|---|---|
| AV-117902 | 2026-05-09 | edificio_agua | 6.200.000 | Laura Méndez Ríos | CC 1020456789 | 3104458120 | registrado |
| AV-118011 | 2026-08-21 | contenidos_hurto | 9.800.000 | Laura Méndez Ríos | CC 1020456789 | 3104458120 | registrado |
| AV-118150 | 2026-11-02 | edificio_agua | 3.100.000 | Tomás Méndez Ríos | CC 1020871234 | 3157781209 | registrado |

Registros del piloto el lunes 16 de noviembre de 2026 (hora de Bogotá, UTC-5); fuentes: api (servidor), web (monitoreo del navegador), db y geo (georreferenciación):

```
09:02:11.204 api INFO  GET /api/polizas/HG-204118 rol=asesor sede=BOG status=200 dur_ms=86 bytes=4210
09:02:40.517 api INFO  GET /api/polizas/PC-000731 rol=asesor sede=MED status=200 dur_ms=7420 bytes=22418930
09:02:48.130 web WARN  sede=MED usuario=as-1182 vista=aviso long_task_ms=6810 poliza=PC-000731
09:03:01.580 geo WARN  proveedor=georef timeout_ms=3000 resultado=sin_coordenadas aviso=AV-118204
09:03:01.590 api INFO  POST /api/polizas/HG-198342/avisos rol=asesor sede=BOG status=201 dur_ms=3412
09:04:12.009 db  INFO  consulta=avisos_por_poliza poliza=PC-000731 dur_ms=310
09:05:30.441 web INFO  sede=MED usuario=as-1207 vista=aviso accion=abrir poliza=PC-000731
09:05:30.452 api INFO  pool=db activas=11/20 espera_ms=0
09:05:38.446 web WARN  sede=MED usuario=as-1207 GET /api/polizas/PC-000731 resultado=timeout_8000ms reintento=1
09:05:38.471 api WARN  pool=db activas=17/20 espera_ms=0
09:05:46.452 web WARN  sede=MED usuario=as-1207 GET /api/polizas/PC-000731 resultado=timeout_8000ms reintento=2
09:05:46.480 api WARN  pool=db activas=20/20 espera_ms=1240
09:05:47.861 api INFO  GET /api/polizas/PC-000731 rol=asesor sede=MED status=200 dur_ms=17409 bytes=22418930
09:05:52.118 api ERROR POST /api/polizas/HG-187733/avisos rol=asesor sede=CLI status=503 dur_ms=5003 causa=pool_agotado
09:05:54.455 web WARN  sede=MED usuario=as-1207 GET /api/polizas/PC-000731 resultado=timeout_8000ms reintento=3
09:05:58.902 api INFO  GET /api/polizas/PC-000731 rol=asesor sede=MED status=200 dur_ms=20431 bytes=22418930
09:06:02.460 web ERROR sede=MED usuario=as-1207 vista=aviso mensaje="No fue posible cargar la póliza" poliza=PC-000731
09:06:04.377 api INFO  GET /api/polizas/PC-000731 rol=asesor sede=MED status=200 dur_ms=17925 bytes=22418930
09:06:06.010 api ERROR POST /api/polizas/HG-150007/avisos rol=asesor sede=MED status=503 dur_ms=5001 causa=pool_agotado
09:06:09.200 geo WARN  proveedor=georef timeout_ms=3000 resultado=sin_coordenadas aviso=AV-118231
09:06:09.214 api INFO  POST /api/polizas/HG-176520/avisos rol=asesor sede=BOG status=201 dur_ms=3388
09:06:11.540 api INFO  GET /api/polizas/PC-000731 rol=asesor sede=MED status=200 dur_ms=17085 bytes=22418930
09:06:11.902 api INFO  pool=db activas=6/20 espera_ms=0
09:11:20.310 api INFO  GET /api/polizas/PC-000412 rol=asesor sede=MED status=200 dur_ms=5210 bytes=15102877
09:11:26.744 web WARN  sede=MED usuario=as-1182 vista=aviso long_task_ms=4930 poliza=PC-000412
09:14:02.118 api INFO  GET /api/polizas/HG-150007 rol=asesor sede=MED status=200 dur_ms=91 bytes=3980
09:20:44.006 geo WARN  proveedor=georef timeout_ms=3000 resultado=sin_coordenadas aviso=AV-118260
09:20:44.019 api INFO  POST /api/polizas/HG-150007/avisos rol=asesor sede=MED status=201 dur_ms=3402
09:20:44.025 api INFO  aviso=AV-118260 registrado sin coordenadas; georreferenciación pendiente en lote
09:31:16.010 db  INFO  consulta=avisos_por_poliza poliza=HG-204118 dur_ms=4
```

### 4.2 Contrato de API o sistema bajo prueba

Borrador acordado con el equipo de producto. Puedes ajustarlo; documenta qué cambiaste y por qué.

La autenticación real la provee el directorio corporativo y no hace parte de esta prueba. Simula dos usuarios, uno con rol asesor y otro con rol ajustador, de la forma que decidas, y documenta cómo la reemplazarías.

GET /api/polizas/{numero}
- 200: numero, tipo (individual o colectiva), unidades, vigenciaDesde, vigenciaHasta, estado (vigente o vencida), inmueble (tipo, ciudad), tomador (nombre, documento), coberturas (codigo, modalidad) y avisos de la póliza, del más reciente al más antiguo (numeroAviso, fechaOcurrencia, cobertura, unidad, estado, reportante con nombre, documento y telefono).
- Solo para el rol ajustador: valorReconstruccion, coberturas[].valorAsegurado y avisos[].reserva.
- 404 si la póliza no existe.

POST /api/polizas/{numero}/avisos
- Cuerpo: cobertura (codigo de la póliza), unidad (obligatoria solo en colectivas, de 1 al número de unidades), fechaOcurrencia (AAAA-MM-DD), perdidaEstimada (pesos, entero mayor que 0), descripcion (20 a 1.000 caracteres, la dicta el cliente), reportante (nombre, documento, telefono).
- Reglas: la póliza debe estar vigente y la fecha de ocurrencia dentro de la vigencia y no posterior a hoy. El área de siniestros pide que un mismo aviso no quede registrado dos veces. Si la pérdida estimada supera el valor asegurado de la cobertura, el aviso queda en estado ajuste_especial; si no, en registrado.
- 201: numeroAviso, estado.
- 400 con errores por campo: errores (campo, codigo, mensaje).
- 404 si la póliza no existe; 422 si la póliza está vencida o la fecha está fuera de la vigencia.

### 4.3 Glosario del dominio

- Aviso de siniestro: primera notificación del cliente a la aseguradora de que ocurrió un daño o pérdida.
- Póliza colectiva: póliza de una copropiedad (P.H.) que cubre las zonas comunes de un conjunto; cada aviso indica la unidad (apartamento o casa) desde la que se reporta.
- Valor de reconstrucción: lo que costaría reconstruir el inmueble, según el último avalúo. Es un dato comercial reservado a los ajustadores.
- Valor asegurado: límite de lo que paga la cobertura. Reservado a los ajustadores.
- Modalidad valor real: la cobertura se liquida según el valor real del bien. Si el valor asegurado es menor que el valor de reconstrucción (infraseguro), la aseguradora responde solo en la proporción entre ambos: regla proporcional, artículo 1102 del Código de Comercio.
- Modalidad primer riesgo: no se aplica la regla proporcional; se responde hasta el valor asegurado.
- Pérdida ajustada: la pérdida estimada después de aplicar la regla proporcional, cuando la modalidad lo exige.
- Deducible: porcentaje de la pérdida ajustada que asume el asegurado, nunca inferior al deducible mínimo de la cobertura; se descuenta de la pérdida ajustada.
- Reserva inicial: valor que la aseguradora aparta al registrar el aviso: la pérdida ajustada menos el deducible, sin superar el valor asegurado y nunca negativa. La ven solo los ajustadores.
- Ajuste especial: estado de un aviso que pasa a un ajustador sénior antes de cualquier pago; el asesor debe informarlo al cliente durante la misma llamada.
- Reportante: persona que llama a avisar; puede no ser el tomador.


## 5. Lo que debes resolver

### 5.1 Parte 1: Corte vertical: API y persistencia (30 min)

Construir desde cero los 2 endpoints y las 2 entidades descritos, con sus reglas de negocio y pruebas.

Implementa los dos endpoints de 4.2 con persistencia real en el motor que elijas y los datos de 4.1 cargados por migración o script. Las entidades son la póliza (con sus coberturas) y el aviso de siniestro. Al registrar un aviso, el servidor valida, calcula y guarda la reserva inicial con las condiciones de la cobertura afectada y decide su estado. Las pruebas cubren las reglas de negocio y sus bordes.

Entregables de esta parte: código del servidor, pruebas del servidor, README.md.

### 5.2 Parte 2: Corte vertical: interfaz (25 min)

Construir la pantalla y el formulario que consumen tu API, con validación coherente en cliente y servidor, accesibilidad WCAG 2.2 AA y protección de los datos sensibles en ambas capas.

El asesor usa la pantalla mientras habla con el cliente: consulta la póliza por número, ve su resumen y sus avisos, y registra uno nuevo. Antes de confirmar el registro, el asesor debe saber si el aviso quedará en ajuste especial para informarlo en la llamada. Al registrar, se muestra el número de aviso. El formulario valida igual que el servidor.

Entregables de esta parte: código del cliente, pruebas del cliente.

### 5.3 Parte 3: Incidente, riesgos y extensión (20 min)

Analizar el incidente descrito, que cruza cliente y servidor, registrar los riesgos técnicos y dejar una guía para que un desarrollador junior extienda el corte.

El lunes 16 de noviembre, entre las 9:00 y las 9:40, asesores de Medellín reportaron que la pantalla del piloto se congelaba y a veces mostraba «No fue posible cargar la póliza», y asesores de otras sedes recibieron errores al registrar avisos. Ese día el proveedor de georreferenciación reportó degradación. El piloto usa un pool de 20 conexiones y su cliente reintenta tres veces una petición que tarda más de 8 segundos. Los registros están en 4.1. En el análisis del incidente, muestra las hipótesis descartadas con su evidencia, la causa raíz, su capa, la corrección y cómo tu corte evita que se repita. Los riesgos llevan probabilidad, impacto y mitigación verificable, incluidos los de las alternativas que descartaste. La guía debe permitir que un desarrollador recién llegado agregue, sin tu ayuda, la cobertura de terremoto, cuyo deducible se calcula sobre el valor asegurado y no sobre la pérdida.

Entregables de esta parte: INCIDENTE.md, RIESGOS.md, GUIA-EXTENSION.md.


## 6. Requisitos no funcionales y restricciones

- Rendimiento: p95 de GET /api/polizas/{numero} hasta 300 ms y de POST hasta 500 ms, para cualquier póliza de la cartera descrita en 4.1, con la base local.
- Las sedes tienen conexión inestable: el navegador o el asesor pueden reenviar la misma solicitud.
- El rol asesor no puede ver valores asegurados, valores de reconstrucción, avalúos ni reservas, ni en la pantalla ni en ninguna respuesta de la API, incluidos los errores.
- Documento y teléfono de reportante y tomador: nunca en registros ni en la URL; en listados, solo los cuatro últimos dígitos.
- Ningún dato personal ni credencial en el almacenamiento del navegador.
- WCAG 2.2 AA; versiones actuales de Chrome, Edge y Firefox.
- Montos en pesos, enteros y sin errores de redondeo. Fechas en hora de Bogotá.
- Cliente en Angular, React o Vue; el resto del stack, a tu elección.

## 7. Verificación y calidad

Tu entrega debe incluir pruebas automatizadas que se ejecuten con un solo comando documentado en el README, y al menos una verificación no funcional: una medición de rendimiento del endpoint más exigido y una revisión automática de accesibilidad de la pantalla. Indica en DECISIONES.md qué probaste, qué no y por qué.

## 8. Registro de decisiones

DECISIONES.md es obligatorio y se evalúa tanto como la solución. Registra cada decisión que tomes, no solo las grandes: tecnología, arquitectura, patrones, diseño, datos, seguridad, rendimiento, pruebas y lo que decidiste no hacer. Para cada una explica qué alternativas consideraste y por qué elegiste la tuya en este contexto. En la sustentación tendrás que defender cada decisión registrada.

```markdown
# Registro de decisiones — DS-FS-20261119-pk6j
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|

## Decisiones
### D-01 <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:** qué problema o restricción obliga a decidir.
- **Alternativas consideradas:** al menos dos, con pros y contras en este contexto.
- **Decisión:** qué elegí.
- **Por qué:** la razón determinante, con datos del enunciado si aplica.
- **Consecuencias y trade-offs:** qué gano, qué sacrifico, qué deuda acepto.
- **Dónde se ve:** archivo, componente, commit o artefacto.

(Una entrada por cada decisión: no solo las grandes. Incluye lo que decidiste no hacer.)

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
```

## 9. Uso de IA

Puedes usar asistentes de IA durante la prueba. No necesitas entregar tus conversaciones con la IA.
Ten presente que la evaluación no termina con la entrega. En una sustentación de 30 minutos, sin asistencia de IA, tendrás que:
- explicar tu solución de memoria y recorrerla sin ayuda;
- defender cada decisión de DECISIONES.md y las alternativas que descartaste;
- adaptar tu solución en vivo a un cambio que se te planteará;
- responder por cualquier parte de lo que entregaste.

Lo que no puedas explicar o defender en la sustentación no cuenta como evidencia, aunque esté en la entrega. Usa la IA como apoyo, pero toma tú cada decisión y asegúrate de entender todo lo que entregas.

## 10. Criterio de completitud

Tu prueba está completa cuando se cumple todo lo siguiente:
- Parte 1: Los endpoints responden según las reglas de negocio y sus pruebas pasan con un solo comando.
- Parte 2: La pantalla y el formulario funcionan contra tu API, la validación es coherente en ambas capas y las pruebas pasan.
- Parte 3: INCIDENTE.md ubica la causa raíz en la capa correcta con evidencia y GUIA-EXTENSION.md permite extender el corte sin ayuda.
- DECISIONES.md registra cada decisión con sus alternativas y las tres horas.

Una parte incompleta se evalúa por lo que muestra; lo que no alcanzaste a hacer se explorará en la sustentación.

## 11. Entrega

Entrega un repositorio Git con commits pequeños y descriptivos (la historia de commits se revisa) y un README con los comandos para instalar, ejecutar y probar.

Archivos obligatorios:
- `README.md`
- `DECISIONES.md`
- `INCIDENTE.md`
- `RIESGOS.md`
- `GUIA-EXTENSION.md`
