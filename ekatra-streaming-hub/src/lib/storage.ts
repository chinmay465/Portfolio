import { useCallback, useEffect, useState } from 'react'

/** Narrows a parsed value to T; anything else is treated as corrupt. */
export type Validator<T> = (value: unknown) => value is T

function read<T>(key: string, fallback: T, isValid: Validator<T>): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const value: unknown = JSON.parse(raw)
    return isValid(value) ? value : fallback
  } catch {
    return fallback
  }
}

/**
 * useState that survives reloads. Falls back to memory if storage is unavailable.
 * A stored value that isn't valid JSON or fails `isValid` is ignored and `fallback` is
 * used instead, so one stale or hand-edited key can't crash every visit.
 */
export function useStoredState<T>(key: string, fallback: T, isValid: Validator<T>) {
  const [value, setValue] = useState<T>(() => read(key, fallback, isValid))

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* storage blocked (private mode, sandboxed frame) — keep in memory */
    }
  }, [key, value])

  const update = useCallback((next: T | ((prev: T) => T)) => setValue(next), [])
  return [value, update] as const
}

const PREFIX = 'ekatra:'

/** Removes everything Ekatra keeps in localStorage (services, signals, library, TMDB key, theme). */
export function resetLocalData() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key)
  } catch {
    /* storage blocked: nothing saved to clear */
  }
}
