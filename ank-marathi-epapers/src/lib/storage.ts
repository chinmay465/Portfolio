import { useCallback, useEffect, useRef, useState } from 'react'

/** Narrows a parsed value to T; anything else is treated as corrupt. */
export type Validator<T> = (value: unknown) => value is T

/** The stored value, or `missing` if there is none, or `unusable` if it can't be read or fails `isValid`. */
function read<T>(key: string, missing: T, unusable: T, isValid?: Validator<T>): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return missing
    const value: unknown = JSON.parse(raw)
    return !isValid || isValid(value) ? (value as T) : unusable
  } catch {
    return unusable
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    /* storage blocked or full (private mode, sandboxed frame) — keep in memory */
    return false
  }
}

/**
 * useState that survives reloads and is shared by every open window. Falls back to
 * memory if storage is unavailable.
 * A stored value that is not valid JSON or fails `isValid` is ignored and replaced
 * by `fallback`, so one stale or hand-edited entry can't break every visit.
 */
export function useStoredState<T>(key: string, fallback: T, isValid?: Validator<T>) {
  const [value, setValue] = useState<T>(() => read(key, fallback, fallback, isValid))
  // The newest value this window knows of, ahead of `value` until React re-renders.
  const latest = useRef(value)
  // Set when a write fails: what's in storage is then older than `latest`.
  const unsaved = useRef(false)
  const options = useRef({ fallback, isValid })

  useEffect(() => {
    options.current = { fallback, isValid }
  })

  const adopt = useCallback((next: T) => {
    latest.current = next
    setValue(next)
  }, [])

  useEffect(() => {
    // Another window wrote this key, or cleared storage (a null key). Read storage rather
    // than the event, which may be older than a write made here since. Nothing is written
    // back, and a value this window can't use (say from a newer build) is left alone.
    const sync = (e: StorageEvent) => {
      if (e.key !== key && e.key !== null) return
      const { fallback, isValid } = options.current
      unsaved.current = false
      adopt(read(key, fallback, latest.current, isValid))
    }
    window.addEventListener('storage', sync)
    // Pick up anything written between the first render and now, then save, which
    // replaces a missing or unusable entry.
    adopt(read(key, latest.current, latest.current, options.current.isValid))
    unsaved.current = !write(key, latest.current)
    return () => window.removeEventListener('storage', sync)
  }, [key, adopt])

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      // Apply the change to what's stored now, not to what this window last rendered,
      // so another window's change isn't overwritten even before its event arrives.
      const prev = unsaved.current
        ? latest.current
        : read(key, latest.current, latest.current, options.current.isValid)
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(prev) : next
      unsaved.current = !write(key, resolved)
      adopt(resolved)
    },
    [key, adopt],
  )

  return [value, update] as const
}
