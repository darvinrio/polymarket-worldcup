/**
 * Shared internals for the API client modules: runtime validation helpers
 * and thin fetch wrappers reused by the endpoint-specific modules.
 */

/**
 * Narrows an unknown value to a plain object.
 *
 * @param value - Value to check.
 * @returns True if the value is a non-null object.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Validates an unknown value as a finite number.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated number.
 * @throws Error when the value is not a finite number.
 */
export function parseFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label}: expected a finite number`);
  }
  return value;
}

/**
 * Validates an unknown value as an integer.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated integer.
 * @throws Error when the value is not an integer.
 */
export function parseInteger(value: unknown, label: string): number {
  const parsed = parseFiniteNumber(value, label);
  if (!Number.isInteger(parsed)) {
    throw new Error(`${label}: expected an integer`);
  }
  return parsed;
}

/**
 * Validates an unknown value as a boolean.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated boolean.
 * @throws Error when the value is not a boolean.
 */
export function parseBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${label}: expected a boolean`);
  }
  return value;
}

/**
 * Validates an unknown value as a string.
 *
 * @param value - Raw value from the JSON payload.
 * @param label - Field path used in error messages.
 * @returns The validated string.
 * @throws Error when the value is not a string.
 */
export function parseString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label}: expected a string`);
  }
  return value;
}

/**
 * Validates an unknown array by applying an element parser to each item.
 *
 * @typeParam T - The validated element type.
 * @param value - Raw JSON value expected to be an array.
 * @param label - Field path used in error messages.
 * @param parseElement - Validator applied to each element, receiving a
 *   per-element label such as `rows[0]`.
 * @returns The validated elements in order.
 * @throws Error when the value is not an array or any element is invalid.
 */
export function parseList<T>(
  value: unknown,
  label: string,
  parseElement: (element: unknown, label: string) => T,
): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`${label}: expected an array`);
  }
  return value.map((element: unknown, index: number) =>
    parseElement(element, `${label}[${index}]`),
  );
}

/**
 * Performs a GET request via the dev-server API proxy and returns the parsed
 * JSON body.
 *
 * @param path - Backend path starting with `/api/`.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Parsed JSON body of unknown shape.
 * @throws Error on non-2xx responses.
 */
export async function fetchJson(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(path, { signal });
  if (!response.ok) {
    throw new Error(
      `GET ${path} failed: ${response.status} ${response.statusText}`,
    );
  }
  return response.json();
}

/**
 * Performs a GET request, mapping a 404 response to null instead of an
 * error. Used for trader lookups where 404 means "no resolved positions".
 *
 * @param path - Backend path starting with `/api/`.
 * @param signal - Optional abort signal forwarded to fetch.
 * @returns Parsed JSON body of unknown shape, or null on a 404 response.
 * @throws Error on non-2xx responses other than 404.
 */
export async function fetchJsonOrNull(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(path, { signal });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(
      `GET ${path} failed: ${response.status} ${response.statusText}`,
    );
  }
  return response.json();
}
