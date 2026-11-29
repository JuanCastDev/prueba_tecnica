# Incidente del lunes 16 de noviembre de 2026 (piloto de Medellin)

## Resumen
Entre las 09:00 y las 09:40 la pantalla del piloto se congelo en Medellin y mostro "No fue posible cargar la poliza"; asesores de otras sedes recibieron errores al registrar avisos. La causa raiz esta en el **servidor (contrato de la API)**: `GET /api/polizas/{numero}` devolvia la poliza con **todos** sus avisos, sin paginar. El cliente amplifico el problema con un timeout de 8 s y tres reintentos.

## Linea de tiempo (hora de Bogota)
| Hora | Evento | Lectura |
|---|---|---|
| 09:02:40 | GET PC-000731: 7.420 ms, 22.418.930 bytes | Respuesta de unos 21 MiB |
| 09:02:48 | web: long_task 6.810 ms | El navegador se congela procesando esa respuesta |
| 09:05:30 | as-1207 abre PC-000731; pool 11/20 | Inicia la peticion original |
| 09:05:38 / :46 / :54 | Timeout de 8 s y reintentos 1, 2 y 3 | Cada reintento lanza otra peticion de 22 MB; las anteriores siguen vivas en el servidor |
| 09:05:38 -> 09:05:46 | pool 17/20 -> 20/20, espera 1.240 ms | Pool agotado |
| 09:05:47 - 09:06:11 | Las 4 peticiones terminan con 200 en 17-20 s | El cliente ya las habia abandonado |
| 09:05:52 y 09:06:06 | POST de otras sedes: 503 `pool_agotado` (5 s) | Error visible en otras sedes |
| 09:06:02 | web: "No fue posible cargar la poliza" | Fallaron los 3 reintentos |
| 09:06:11 | pool 6/20, espera 0 | Se recupera solo |

## Hipotesis descartadas
| Hipotesis | Evidencia en contra |
|---|---|
| El proveedor de georreferenciacion causo el incidente | Los POST con timeout de georef (09:03:01, 09:06:09, 09:20:44) terminaron en 201 con unos 3.400 ms: el costo es el timeout de 3 s, no un error. Los 503 ocurren en otros POST (HG-187733 y HG-150007) cuando el pool esta 20/20, y el congelamiento esta en GET, que no usa georef. Solo agrava la latencia de los POST. |
| La base de datos es lenta | `avisos_por_poliza` de PC-000731 tardo 310 ms y la de HG-204118 4 ms. 310 ms no explica respuestas de 17-20 s. El tiempo esta en construir, serializar y transferir 22 MB. |
| Falla de red o de la sede de Medellin | En la misma sede, `GET HG-150007` tardo 91 ms (3.980 bytes) a las 09:14, y `GET HG-204118` en Bogota 86 ms (4.210 bytes). Solo las polizas colectivas grandes son lentas. |
| Fuga de conexiones del pool | El pool vuelve a 6/20 con espera 0 a las 09:06:11, sin reiniciar. Se libera cuando terminan las peticiones. |
| Caida del servidor | Todas las respuestas de GET fueron 200. |

## Causa raiz
- **Capa:** servidor (contrato y consulta de la API), con amplificacion en el cliente.
- **Mecanismo:** el tiempo y el tamano crecen con los avisos: PC-000731 (~31.000 avisos) 22,4 MB en 7,4 s; PC-000412 (~20.000) 15,1 MB en 5,2 s; HG-204118 (3 avisos) 4 KB en 86 ms. Con una sola accion del asesor as-1207 el cliente lanzo 4 peticiones de 22 MB (90 MB) que el servidor no cancelo. Con ellas el pool paso de 11 a 20 conexiones y los POST de otras sedes recibieron 503. El navegador, ademas, tuvo que procesar y pintar 31.000 filas (long task de 6,8 s).
- Inferencia: el log no muestra cuantas conexiones usa cada GET; el patron 11 -> 17 -> 20 con cada reintento es consistente con que cada peticion retiene conexiones mientras dura.

## Correccion
1. Servidor: paginar los avisos (`page`, `pageSize` de 50, maximo 100). La respuesta de PC-000731 baja de 22 MB a unos 11 KB.
2. Servidor: pool acotado (10 conexiones, cola maxima 50) y consultas con timeout de 2 s. Si el sistema se satura responde 503 rapido en lugar de acumular peticiones.
3. Cliente: timeout de 10 s, **sin reintentos automaticos**; el asesor reintenta con un boton. Un reenvio de un POST es seguro porque el servidor deduplica.
4. Georreferenciacion fuera del camino del POST (se hace en lote): el registro no espera a un proveedor externo.

## Como el corte evita que se repita
| Control | Verificacion |
|---|---|
| Respuesta paginada | `npm run perf`: GET PC-000731 p95 12-30 ms; pagina 100 p95 20-52 ms; 10 solicitudes en paralelo p95 58-167 ms; POST p95 12-29 ms (70-210 ms en paralelo). Dos ejecuciones |
| Sin reintentos automaticos | Prueba `timeout: mensaje y boton para reintentar` en `frontend/src/app/features/aviso/aviso-page.spec.ts` |
| Reenvio seguro | Pruebas de duplicado en `backend/tests/registrarAviso.test.ts` |
| Limite de `pageSize` | Prueba `paginacion invalida: 400` en `backend/tests/http.test.ts` |
| Pool acotado | `backend/src/infraestructure/persistence/pool.ts` |

## Lo que no cubre
- El servidor no cancela el trabajo de una peticion que el cliente abandono.
- No hay limite de peticiones por usuario.
- No se hizo una prueba de carga con muchos asesores simultaneos, solo 10 solicitudes en paralelo.
