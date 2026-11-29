# Guia de extension

## Mapa del proyecto
```
backend/src/domain/reserva.ts          reglas de calculo (reserva, deducible, estado)
backend/src/application/               casos de uso y validacion de campos
backend/src/infraestructure/http/      rutas, autenticacion y presentacion por rol
backend/src/infraestructure/persistence/ SQL y migraciones
backend/db/migrations/                 esquema y datos (un archivo por cambio)
backend/tests/                         pruebas del servidor
frontend/src/app/                      pantalla, formulario y validacion del cliente
```
Regla de oro: los montos son enteros en pesos y los calculos usan `BigInt`. Nunca `parseFloat`, `toFixed` ni `Math.round` con montos.

## Ejemplo: agregar la cobertura de terremoto
Su deducible se calcula sobre el **valor asegurado**, no sobre la perdida. Ejemplo: valor asegurado 380.000.000, deducible 2 %, minimo 5.000.000.

### Paso 1. Datos: una migracion nueva
No edite `001` ni `002`: ya se aplicaron. Cree `backend/db/migrations/003_terremoto.sql`:
```sql
INSERT IGNORE INTO coberturas (poliza_numero, codigo, modalidad, valor_asegurado, deducible_pct, deducible_minimo)
VALUES ('HG-204118', 'terremoto', 'valor_real', 380000000, 2, 5000000);
```
Se aplica sola al iniciar el backend (queda registrada en la tabla `migraciones`).

### Paso 2. Regla: la base del deducible
En `backend/src/domain/reserva.ts`, agregue la cobertura al mapa:
```ts
const baseDeduciblePorCobertura: Record<string, BaseDeducible> = {
  terremoto: 'valor_asegurado',
};
```
Esto es todo el cambio de logica. La modalidad (`valor_real` o `primer_riesgo`) sigue decidiendo si aplica la regla proporcional.

### Paso 3. Pruebas
En `backend/tests/reserva.test.ts` agregue (valores calculados a mano: perdida 50.000.000 con infraseguro 380/475 -> ajustada 40.000.000; deducible 2 % de 380.000.000 = 7.600.000):
```ts
const terremoto = { codigo: 'terremoto', modalidad: 'valor_real' as const, valorAsegurado: 380_000_000, deduciblePct: 2, deducibleMinimo: 5_000_000 };
it('terremoto: deducible sobre el valor asegurado', () => {
  expect(calcularReserva(50_000_000, terremoto, 475_000_000)).toEqual({ perdidaAjustada: 40_000_000, deducible: 7_600_000, reserva: 32_400_000 });
});
it('terremoto: el deducible puede superar la perdida y la reserva es 0', () => {
  expect(calcularReserva(5_000_000, terremoto, 475_000_000).reserva).toBe(0);
});
```

### Paso 4. Verificar
```bash
npm test                              # en la raiz del proyecto
docker compose up -d --build          # aplica la migracion
```
Consulte `GET /api/polizas/HG-204118` con el token de ajustador: debe aparecer `terremoto` con su valor asegurado. Con el token de asesor aparece sin valor.

### Lo que NO hay que tocar
- La validacion de campos acepta cualquier codigo de cobertura con formato `a-z_`; el servidor comprueba que pertenezca a la poliza.
- El formulario del frontend lee las coberturas de la respuesta de la API y las muestra como "Terremoto". No requiere cambios.
- La API del asesor no cambia: sigue sin devolver valores asegurados.

## Otros cambios frecuentes
| Quiero | Donde |
|---|---|
| Una modalidad nueva (por ejemplo, otra regla de ajuste) | Agregar su funcion en `ajustePorModalidad` (`reserva.ts`), ampliar el tipo `Modalidad` y el `ENUM` de la columna `modalidad` con una migracion nueva |
| Un campo nuevo en el aviso | Migracion nueva, `validarAviso.ts` (servidor) y `validacion.ts` (cliente) con el mismo mensaje, el formulario y las pruebas de ambos |
| Mostrar un dato nuevo al asesor | Agregarlo en `presentadores.ts` (lista blanca) y probar que no se filtre algo reservado |
| Cambiar el tamano de pagina | `PAGE_SIZE_POR_DEFECTO` y `PAGE_SIZE_MAXIMO` en `consultarPoliza.ts` |

## Antes de entregar un cambio
1. `npm test` en la raiz pasa.
2. `npm run perf` con `docker compose up` sigue dentro de 300 ms (GET) y 500 ms (POST).
3. Un dato reservado (valor asegurado, reconstruccion, reserva) no aparece en ninguna respuesta del asesor, ni en errores.
4. Documento y telefono no se registran en logs ni van en la URL.
