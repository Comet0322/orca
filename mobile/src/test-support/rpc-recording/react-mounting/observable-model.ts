export function projectObservable(value: unknown): unknown {
  if (value instanceof Set) {
    return [...value].map(projectObservable)
  }
  if (value instanceof Map) {
    return [...value].map(([key, entry]) => [key, projectObservable(entry)])
  }
  if (Array.isArray(value)) {
    return value.map(projectObservable)
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        key === 'client' ? 'logical-client' : projectObservable(entry)
      ])
    )
  }
  return value
}
