/** Copies a JSON value with every object's keys sorted. Arrays keep their order (`enum`, `required`, `parameters`…). */
export function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys)
  }

  if (null !== value && "object" === typeof value) {
    const sorted: Record<string, unknown> = {}

    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortKeys((value as Record<string, unknown>)[key])
    }

    return sorted
  }

  return value
}
