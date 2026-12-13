import type { Pagination } from './general.models.ts';

const uuidPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

/**
 * Comprueba el formato de un identificador UUID recibido en un límite de entrada.
 * @param value Valor sin validar.
 * @return Si el valor es una cadena con formato UUID.
 */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

/**
 * Convierte una cadena decimal en un entero válido para paginación.
 * @param value Valor sin validar.
 * @return Entero seguro cuando la entrada es una cadena decimal.
 */
function parseDecimal(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

/**
 * Valida y completa los parámetros de una consulta paginada.
 * @param offset Desplazamiento opcional de la consulta.
 * @param limit Tamaño opcional de la página.
 * @return Parámetros validados o undefined para una entrada inválida.
 */
export function parsePagination(offset: unknown, limit: unknown): Pagination | undefined {
  const pageOffset = offset === undefined ? 0 : parseDecimal(offset);
  const pageLimit = limit === undefined ? 25 : parseDecimal(limit);
  if (pageOffset === undefined || pageOffset > 2_147_483_647
    || pageLimit === undefined || pageLimit < 1 || pageLimit > 100) return undefined;

  return { offset: pageOffset, limit: pageLimit };
}
