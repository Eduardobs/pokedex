import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../lib/api-client'
import { useChunkedPokemonCardDetails } from './useChunkedPokemonCardDetails'

function makePokemonResponse(name: string, id: number, typeName = 'fire') {
  return new Response(
    JSON.stringify({
      id,
      name,
      types: [{ slot: 1, type: { name: typeName, url: `https://pokeapi.co/api/v2/type/${typeName}/` } }],
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/json' },
    },
  )
}

afterEach(() => {
  clearApiCache()
  vi.restoreAllMocks()
})

describe('useChunkedPokemonCardDetails', () => {
  it('loads names sequentially in bounded chunks and supports retry after failure', async () => {
    let failFirst = true
    const requested: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      const match = url.match(/\/pokemon\/([^/?]+)$/)
      const slug = match?.[1] ?? ''
      requested.push(slug)
      if (slug === 'vulpix' && failFirst) {
        failFirst = false
        return new Response('server error', { status: 500 })
      }
      const idMap: Record<string, number> = { growlithe: 58, vulpix: 37, ekans: 23 }
      return makePokemonResponse(slug, idMap[slug] ?? 1)
    })

    const { result } = renderHook(() => useChunkedPokemonCardDetails(['growlithe', 'vulpix', 'ekans'], 2))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).not.toBeNull()
    expect(result.current.data.ekans?.id).toBe(23)
    expect(result.current.data.growlithe?.id).toBe(58)
    expect(result.current.data.vulpix).toBeUndefined()

    act(() => {
      result.current.retry()
    })

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBeNull()
    expect(result.current.data.vulpix?.id).toBe(37)
    expect(requested).toContain('vulpix')
  })
})
