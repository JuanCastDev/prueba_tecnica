# Aviso de siniestro de hogar — Aseguradora Cordillera

Corte vertical: API (Express + TypeScript), persistencia (MySQL 8.4) y pantalla del asesor (Angular).
Las decisiones, supuestos y riesgos están en `DECISIONES.md`, `RIESGOS.md`, `INCIDENTE.md` y `GUIA-EXTENSION.md`.

## Requisitos
Docker con Compose y Node.js 22 o superior (solo para pruebas y desarrollo fuera de Docker).

## Ejecutar
```bash
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env
docker compose up -d --build
```
- API: <http://localhost:3000> (salud: `GET /api/salud`).
- MySQL queda publicado solo en `127.0.0.1:3307`. Los datos persisten en el volumen `mysql_data`.
- Al arrancar, el backend aplica las migraciones de `backend/db/migrations` (esquema y datos del enunciado).
  Con `SEED_PERF=true` (valor por defecto) también carga unos 31.000 y 20.000 avisos sintéticos en
  PC-000731 y PC-000412 para medir rendimiento. Es idempotente.
- Reiniciar desde cero: `docker compose down -v`.

## Probar
```bash
cd backend
npm install
npm test            # pruebas unitarias, de casos de uso y de la API (sin base de datos)
npm run typecheck
npm run perf        # mide p95 contra la API en ejecución (requiere docker compose up)
```
`npm run perf` falla (código de salida 1) si el p95 del GET supera 300 ms o el del POST supera 500 ms.
Sus POST crean avisos con documento `PA PERF…`; para borrarlos:
`DELETE FROM avisos WHERE reportante_documento LIKE 'PA PERF%';`

## Desarrollo del backend fuera de Docker
```bash
docker compose up -d db
cd backend && npm install && npm run dev      # lee ../.env (DB en 127.0.0.1:3307)
```

## Usuarios simulados
La autenticación real es del directorio corporativo. En esta prueba, cada rol tiene un token fijo en `.env`:

| Rol | Variable | Valor de desarrollo |
|---|---|---|
| asesor | `TOKEN_ASESOR` | `asesor-dev-token-cambiar` |
| ajustador | `TOKEN_AJUSTADOR` | `ajustador-dev-token-cambiar` |

Se envía como `Authorization: Bearer <token>`. Solo el ajustador recibe `valorReconstruccion`,
`coberturas[].valorAsegurado` y `avisos[].reserva`.

## API
### `GET /api/polizas/{numero}?page=1&pageSize=50`
Póliza con resumen, coberturas y avisos del más reciente al más antiguo, paginados (`pageSize` máximo 100).
La respuesta incluye `paginacion: { page, pageSize, total }`.
Documento y teléfono salen enmascarados (`****6789`).
Respuestas: 200, 400 (paginación inválida), 401, 404.

### `POST /api/polizas/{numero}/avisos`
Cuerpo: `cobertura`, `unidad` (solo colectivas), `fechaOcurrencia`, `perdidaEstimada`, `descripcion`,
`reportante { nombre, documento, telefono }`.
- 201 `{ numeroAviso, estado }`. Si el mismo aviso ya estaba registrado responde 200 con el aviso original.
- 400 `{ errores: [{ campo, codigo, mensaje }] }`, 401, 404, 422 (póliza vencida o fecha fuera de vigencia).
- `?simular=true`: valida y calcula el estado sin guardar. Responde 200 `{ estado, simulado: true }`.
  Sirve para avisar al asesor, antes de confirmar, si el aviso quedará en `ajuste_especial`.

Ejemplo:
```bash
curl -X POST http://localhost:3000/api/polizas/HG-204118/avisos \
  -H "Authorization: Bearer asesor-dev-token-cambiar" -H "Content-Type: application/json" \
  -d '{"cobertura":"edificio_agua","fechaOcurrencia":"2026-11-10","perdidaEstimada":6200000,
       "descripcion":"Rotura de tubería en el baño principal",
       "reportante":{"nombre":"Laura Méndez Ríos","documento":"CC 1020456789","telefono":"3104458120"}}'
```

## Estructura del backend (hexagonal)
```
backend/src/
  domain/          entidades y reglas puras (reserva.ts: cálculo y estado)
  application/     casos de uso (ConsultarPoliza, RegistrarAviso), validación y puertos
  infraestructure/ http (Express), persistence (MySQL, migraciones), config
backend/db/migrations/   esquema y datos iniciales
backend/tests/           vitest
backend/perf/medir.mjs   medición de p95
```
