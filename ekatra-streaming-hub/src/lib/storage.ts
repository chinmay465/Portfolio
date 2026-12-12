import { useCallback, useEffect, useState } from 'react'

/** Narrows a parsed value to T; anything else is treated as corrupt. */
export type Validator<T> = (value: unknown) => value is T

/** Turns a parsed value into a usable T, repairing what it can; undefined means corrupt. */
export type Parser<T> = (value: unknown) => T | undefined

/** A parser that keeps a value only if it passes `isValid` as a whole. */
export const whole =
  <T>(isValid: Validator<T>): Parser<T> =>
  (value) =>
    isValid(value) ? value : undefined

function read<T>(key: string, fallback: T, parse: Parser<T>): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return parse(JSON.parse(raw)) ?? fallback
  } catch {
    return fallback
  }
}

/**
 * useState that survives reloads. Falls back to memory if storage is unavailable.
 * A stored value that isn't valid JSON or that `parse` can't use is ignored and `fallback`
 * is used instead, so one stale or hand-edited key can't crash every visit. What `parse`
 * returns (possibly cleaned) is what gets saved back.
 */
export function useStoredState<T>(key: string, fallback: T, parse: Parser<T>) {
  const [value, setValue] = useState<T>(() => read(key, fallback, parse))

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
