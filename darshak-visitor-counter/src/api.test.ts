import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchStats, needsToken, NetworkError, Unauthorized } from './api.ts'

describe('api errors', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('turns a failed connection into a NetworkError', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(fetchStats(30, '')).rejects.toBeInstanceOf(NetworkError)
    await expect(needsToken()).rejects.toBeInstanceOf(NetworkError)
  })

  it('leaves other errors, TypeErrors included, as they are', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new TypeError('body stream already read')
      },
    }))
    const err = await fetchStats(30, '').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(TypeError)
    expect(err).not.toBeInstanceOf(NetworkError)

    vi.stubGlobal('fetch', async () => ({ ok: false, status: 401 }))
    await expect(fetchStats(30, 'x')).rejects.toBeInstanceOf(Unauthorized)
  })
})
