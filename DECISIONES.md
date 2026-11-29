# Registro de decisiones - DS-FS-20261119-pk6j
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por que lo asumi | Que cambiaria si es falso |
|---|---|---|---|
| 1 | El numero de poliza es unico dentro del sistema. | El endpoint consulta polizas por numero y cada ejemplo usa identificadores unicos. | Seria necesario utilizar otra clave de negocio o incluir informacion adicional para identificar una poliza. |
| 2 | Cada aviso de siniestro pertenece a una unica poliza. | El dominio descrito relaciona avisos con la poliza sobre la cual se reporta el siniestro. | El modelo de datos pasaria de una relacion 1:N a otro esquema que soporte multiples asociaciones |
| 3 | La autenticación corporativa está fuera del alcance y puede simularse con usuarios fijos (asesor y ajustador). | El enunciado indica que la autenticación real no hace parte de la prueba. | Implementaría integración con un proveedor de identidad corporativo y obtendría los roles desde el token de autenticación.

## Decisiones

### D-01 Tecnologias utilizadas
- **Tema:** stack
- **Contexto:** Construir un corte vertical full-stack en 120 minutos con pruebas automatizadas.
- **Alternativas consideradas:**
    - Angular + NestJS + PostgreSQL
    - React + Express + MySQL
    - Angular + Express + MySQL
- **Decision:** Angular para el cliente, Express con TypeScript para la API y MySQL para persistencia.
- **Por que:** Permite reutilizar TypeScript en ambas capas, reducir contexto mental y acelerar el desarrollo.
- **Consecuencias y trade-offs:** Mayor velocidad de implementacion, menos estructura que frameworks completos como NestJS.
- **Donde se ve:** docker-compose.yml

### D-02 Contenerizacion
- **Tema:** operacion
- **Decision:** Centralizar la ejecucion mediante Docker Compose.
- **Por que:** Permite levantar frontend, backend y base de datos con un unico comando, y la persistencia queda en un volumen (mysql_data).
- **Donde se ve:** docker-compose.yml

### D-03 Arquitectura backend
- **Tema:** arquitectura
- **Decision:** Arquitectura Hexagonal: domain (entidades y reglas), application (casos de uso y puertos), infraestructure (Express y MySQL).
- **Por que:** Las reglas de negocio de polizas, coberturas y avisos deben permanecer independientes de Express y MySQL.
- **Consecuencias y trade-offs:** Mayor mantenibilidad y pruebas sin base de datos (repositorios en memoria), mas archivos inicialmente.
- **Donde se ve:** backend/src

### D-04 Arquitectura frontend
- **Tema:** arquitectura
- **Decision:** Organizacion por dominio (domain), funcionalidades (features), servicios (services), componentes compartidos (shared) y estilos centralizados (styles).
- **Por que:** Facilita el desarrollo del sistema y aplicativo front.
- **Donde se ve:** frontend/src/app

### D-05 Estrategia de calculo de reservas
- **Tema:** patron
- **Contexto:** El calculo de la reserva cambia segun la modalidad de la cobertura (valor real con regla proporcional, primer riesgo) y el enunciado exige poder agregar terremoto, cuyo deducible se calcula sobre el valor asegurado.
- **Alternativas consideradas:** Condicionales (if/else) en un solo calculo; Strategy.
- **Decision:** Strategy por modalidad (tabla de funciones indexada por modalidad) y un mapa que define sobre que base se calcula el deducible de cada cobertura (perdida ajustada por defecto).
- **Por que:** Agregar una modalidad o una cobertura con otra base de deducible es agregar una entrada, sin tocar el resto del calculo. Toda la aritmetica usa BigInt para no tener errores de redondeo.
- **Consecuencias y trade-offs:** Facil extension y pruebas aisladas; una modalidad nueva exige ademas ampliar el tipo Modalidad y el enum de la base de datos.
- **Donde se ve:** backend/src/domain/reserva.ts

### D-06 Modelo de datos
- **Tema:** datos
- **Contexto:** Una poliza tiene varias coberturas y varios avisos (relacion 1:N, no n:m). Cada aviso afecta una cobertura de su poliza.
- **Alternativas consideradas:** Tabla unica con datos de poliza repetidos en cada aviso; tablas separadas con llaves foraneas.
- **Decision:** Tres tablas: polizas, coberturas (llave compuesta poliza + codigo) y avisos, con llave foranea compuesta (poliza, cobertura) hacia coberturas. El numero de aviso (AV-id) es el id autoincremental.
- **Por que:** Al manejar base de datos relacional, la integridad queda garantizada por la base: no puede existir un aviso de una cobertura que la poliza no tiene.
- **Donde se ve:** backend/db/migrations/001_esquema.sql

### D-07 Autenticacion simulada
- **Tema:** seguridad
- **Contexto:** Validacion de permisos por rol (asesor y ajustador).
- **Alternativas consideradas:** Tabla de usuarios con login y contrasenas; token fijo por rol; sin autenticacion.
- **Decision:** Dos usuarios simulados con un token fijo por rol (variables de entorno), validado por un middleware que deja el rol en la solicitud. El frontend no conoce el token: lo agrega nginx, que simula el gateway con SSO corporativo.
- **Por que:** El enunciado indica que la autenticacion corporativa esta fuera de alcance y pide simular dos usuarios. Guardar usuarios o contrasenas agrega superficie de ataque sin aportar a lo evaluado, y asi no queda ninguna credencial en el navegador.
- **Como se reemplazaria:** El middleware valida el JWT (OIDC) del directorio corporativo y toma el rol de sus claims; el gateway corporativo reemplaza a nginx. Nada mas del sistema cambia, porque solo consume el rol.
- **Consecuencias y trade-offs:** No hay autenticacion real y los tokens fijos solo sirven para desarrollo.
- **Donde se ve:** backend/src/infraestructure/http/auth.ts

### D-08 Proteccion de datos sensibles por rol
- **Tema:** seguridad
- **Alternativas consideradas:** Filtrar los campos en el cliente (los datos ya viajaron, descartada); borrar campos de la respuesta completa (una columna nueva se filtra por omision); construir la respuesta por rol con lista blanca.
- **Decision:** La respuesta se construye por rol con lista blanca: solo el ajustador recibe valor de reconstruccion, valor asegurado y reserva. Documento y telefono salen enmascarados (ultimos 4 digitos). Los errores no incluyen valores ni datos del cuerpo. Los registros de acceso solo tienen metodo, ruta, estado y duracion. El frontend no usa almacenamiento del navegador.
- **Por que:** Esta directamente alineado con los requisitos no funcionales (el asesor no ve valores reservados, ni en errores; datos personales nunca en registros ni en la URL).
- **Consecuencias y trade-offs:** Documento y telefono se guardan en claro en la base de datos (sin cifrado en reposo).
- **Donde se ve:** backend/src/infraestructure/http/presentadores.ts

### D-09 Llaves primarias e indices
- **Tema:** rendimiento
- **Contexto:** Definir la llave primaria de polizas y como listar rapido los avisos de una poliza con decenas de miles de registros.
- **Alternativas consideradas:** UUID, id autoincremental, numero de poliza.
- **Decision:** Llave primaria de polizas en el numero de poliza. En avisos, indice compuesto (poliza_numero, fecha_ocurrencia, id) que sirve el listado "mas reciente primero" sin ordenar en memoria, e indice unico sobre la clave de deduplicacion.
- **Por que:** El numero de poliza es el identificador que usa el negocio y por el que se busca, asi no se necesita una busqueda adicional.
- **Consecuencias y trade-offs:** Se gana simplicidad y velocidad de busqueda; cambiar a UUID o id incremental exigiria migrar la base. Medido con 31.000 avisos: p95 entre 12 y 30 ms en GET de PC-000731 (dos ejecuciones).
- **Donde se ve:** backend/db/migrations/001_esquema.sql

### D-10 Paginacion de avisos
- **Tema:** rendimiento
- **Contexto:** Las polizas colectivas acumulan hasta 31.000 avisos; el piloto devolvia todos (22 MB) en cada consulta.
- **Alternativas consideradas:** No paginar; paginar con page y pageSize (offset); paginar por cursor; endpoint separado para los avisos.
- **Decision:** Paginar dentro de GET /api/polizas/{numero}?page=1&pageSize=50 (maximo 100). La respuesta agrega paginacion { page, pageSize, total }. Se mantiene el contrato del enunciado (avisos dentro de la poliza, mas reciente primero) y no se crea un endpoint nuevo.
- **Por que:** Sin paginar, la respuesta de PC-000731 pesa 22 MB; con pagina de 50 pesa unos 11 KB.
- **Consecuencias y trade-offs:** No se obtiene toda la informacion de una sola vez. El offset es menos eficiente que un cursor en paginas muy profundas; medido en la pagina 100 de PC-000731: p95 entre 20 y 52 ms, dentro del limite de 300 ms.
- **Donde se ve:** backend/src/infraestructure/persistence/MysqlAvisoRepositorio.ts

### D-11 Estrategia de pruebas
- **Tema:** pruebas
- **Contexto:** El enunciado exige pruebas automatizadas con un solo comando, una medicion de rendimiento del endpoint mas exigente y una revision automatica de accesibilidad. Las sedes tienen conexion inestable, asi que reenvios y fallos de red tambien deben probarse.
- **Alternativas consideradas:**
    - Solo pruebas end-to-end en navegador (Playwright o Cypress): cubren todo el flujo, pero son lentas, fragiles y exigen navegador y base de datos levantados.
    - Pruebas de integracion con MySQL real (contenedores): prueban el SQL, pero lentas y dependen de Docker en cada ejecucion.
    - Pruebas unitarias y de casos de uso con repositorios en memoria, pruebas HTTP sobre la app real, pruebas de componentes con un doble de la API, axe-core para accesibilidad y un script de rendimiento contra el stack levantado.
- **Decision:** La tercera opcion, en cuatro niveles:
    1. Backend (vitest, 51 pruebas): calculo de reserva y estado con sus bordes (infraseguro, primer riesgo, deducible minimo, tope por valor asegurado y estado de ajuste especial), validacion de campos, reglas de poliza (404, 422, unidad, cobertura), deduplicacion por reenvio y API HTTP real con repositorios en memoria (401, 400, 422, ausencia de campos reservados para el asesor, incluso en errores, y enmascarado).
    2. Frontend (vitest + jsdom, 40 pruebas): la validacion con los mismos casos que el servidor, el flujo completo de la pantalla con un doble de la API (consulta, aviso de ajuste especial antes de confirmar, reintento sin duplicar, errores del servidor en sus campos) y que no se use almacenamiento del navegador. Los elementos se buscan por id y atributos ARIA.
    3. Accesibilidad: axe-core con reglas WCAG 2.2 AA sobre cinco estados de la pantalla (inicial, error de busqueda, poliza cargada, formulario con errores, revision con ajuste especial).
    4. Rendimiento: script que mide p50, p95 y p99 contra la API con 51.000 avisos y falla si el GET supera 300 ms o el POST supera 500 ms.
- **Por que:** Las reglas de negocio son lo que mas cuesta equivocar y se prueban rapido y sin infraestructura. El incidente del enunciado fue de rendimiento, por eso se mide contra volumen real y no se supone. Un solo comando (npm test) corre ambas suites en menos de 30 segundos.
- **Resultados:** en dos ejecuciones, GET de PC-000731 p95 de 12 a 30 ms (10 solicitudes en paralelo: 58 a 167 ms); POST p95 de 12 a 29 ms (en paralelo: 70 a 210 ms). Los tiempos varian segun la carga de la maquina; todos quedaron bajo 300 ms (GET) y 500 ms (POST).
- **Consecuencias y trade-offs:** Los repositorios MySQL solo se verifican con la medicion de rendimiento y pruebas manuales: la restriccion unica de deduplicacion y las consultas SQL no tienen prueba automatica propia. axe-core en jsdom no calcula estilos, asi que el contraste de color se verifico a mano (todos los pares >= 4.8:1) y no con una prueba. No se hicieron pruebas end-to-end en navegador real ni con lector de pantalla. Seria lo primero a agregar.
- **Donde se ve:** backend/tests


## Lo que deje fuera y por que

* Autenticacion corporativa real
No se implemento integracion con ningun servicio de autenticacion externo ya que el enunciado indico que estaba fuera de alcance; se simulo mediante usuarios predefinidos con roles asesor y ajustador.

* Georreferenciacion real
No se integro un proveedor externo de georreferenciacion. El incidente demuestra que dicho servicio puede degradarse y el objetivo del corte vertical es registrar el aviso aun cuando la georreferenciacion falle.

* Historial completo de avisos en una unica consulta
Se descarto devolver todos los avisos asociados a una poliza colectiva. Las polizas descritas pueden superar los 30.000 avisos, lo que produce respuestas de mas de 20 MB y degradacion del cliente. Se implemento paginacion.

## Si tuviera mas tiempo

