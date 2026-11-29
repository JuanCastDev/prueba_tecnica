# Riesgos tecnicos

Probabilidad e impacto: Baja / Media / Alta. "Verificable" indica como se comprueba que la mitigacion funciona.

## Riesgos de la solucion
| # | Riesgo | Prob. | Impacto | Mitigacion | Verificable |
|---|---|---|---|---|---|
| R-01 | Con `?simular=true` el asesor puede probar montos y deducir el valor asegurado (que solo ve el ajustador) | Media | Alta | Hoy solo devuelve `estado`. Pendiente: limite de solicitudes por usuario y auditoria | Prueba de que la simulacion no devuelve valores (`backend/tests/http.test.ts`). El limite esta pendiente |
| R-02 | Dos siniestros distintos el mismo dia, con la misma cobertura, unidad y reportante se tomarian como uno solo | Media | Media | La clave incluye poliza, cobertura, unidad, fecha y documento. Si el negocio lo exige, agregar una llave de idempotencia enviada por el cliente | Pruebas de duplicado en `backend/tests/registrarAviso.test.ts` |
| R-03 | Agotamiento del pool de conexiones bajo carga (causa del incidente) | Baja | Alta | Pool de 10 con cola de 50, timeout de 2 s por consulta, 503 inmediato, paginacion | `npm run perf` con solicitudes en paralelo. Falta una prueba con carga mayor |
| R-04 | Al integrar georreferenciacion, el proveedor lento vuelve a bloquear el POST | Media | Alta | Hacerla asincrona por lote; el POST nunca la espera | Revision de que `RegistrarAviso` no la llama. Falta prueba con un proveedor simulado lento |
| R-05 | Autenticacion con tokens fijos en `.env`, valida solo para desarrollo | Alta si se despliega asi | Alta | Reemplazar el middleware por validacion de JWT del directorio corporativo; la app no arranca sin los tokens configurados | `backend/src/infraestructure/config.ts` exige las variables; `.env` esta en `.gitignore` |
| R-06 | Documento y telefono guardados en claro en la base de datos (Ley 1581) | Media | Alta | Cifrado en reposo del motor o por columna, control de acceso a la base. Hoy solo se enmascaran en la respuesta y no se registran | Prueba de enmascarado en `backend/tests/http.test.ts`. El cifrado esta pendiente |
| R-07 | Contraste y lector de pantalla no verificados en navegador real | Media | Media | Probar con NVDA y Lighthouse en Chrome, Edge y Firefox | Contraste calculado a mano (>= 4.8:1); axe-core pasa en jsdom |
| R-08 | Los datos sinteticos (`SEED_PERF=true`) llegan a un ambiente real | Baja | Alta | Dejarlo en `false` fuera de desarrollo | Variable en `.env.example` y `docker-compose.yml` |
| R-09 | Offset profundo en la paginacion se degrada con volumenes mucho mayores | Baja | Media | Pasar a paginacion por cursor (fecha, id) si crece | Pagina 100 de PC-000731: p95 20-52 ms (`npm run perf`) |
| R-10 | `tsx` ejecuta TypeScript en produccion: arranque mas lento y mayor consumo | Baja | Baja | Compilar a JavaScript en la imagen | `backend/Dockerfile` |
| R-11 | El repositorio MySQL no tiene pruebas automaticas propias (restriccion unica, SQL) | Media | Media | Agregar pruebas de integracion con MySQL en contenedor | Hoy solo la medicion de rendimiento y pruebas manuales |

## Riesgos de las alternativas descartadas
| Alternativa descartada | Riesgo si se hubiera elegido | Mitigacion en esta solucion |
|---|---|---|
| Devolver todos los avisos de la poliza | Respuestas de 22 MB, cliente congelado, pool agotado (incidente) | Paginacion (D-10) |
| Ocultar campos reservados en el cliente | Los valores viajan al navegador del asesor | Lista blanca por rol en el servidor (D-08) |
| Tabla de usuarios y contrasenas propia | Mas superficie de ataque (hash, sesiones, fuerza bruta) fuera del alcance | Autenticacion simulada con reemplazo por el directorio (D-07) |
| Guardar el token en el navegador (localStorage) | Robo por XSS; el enunciado lo prohibe | El gateway agrega el token; el navegador no lo conoce |
| Montos con numeros decimales | Errores de redondeo en la reserva | BigInt y montos enteros (D-05) |
| Reintentos automaticos en el cliente | Multiplican la carga de una peticion lenta | Timeout y reintento manual, con servidor idempotente |
| Pruebas solo end-to-end | Lentas y fragiles, no corren en cualquier maquina | Pruebas por niveles (D-11) |
