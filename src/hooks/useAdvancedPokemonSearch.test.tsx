import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_ADVANCED_SEARCH_QUERY,
  type AdvancedSearchDeps,
  type AdvancedSearchQuery,
} from '../lib/advanced-search'
import { useAdvancedPokemonSearch } from './useAdvancedPokemonSearch'

function makeDeps(overrides: Partial<AdvancedSearchDeps> = {}): AdvancedSearchDeps {
  return {
    fetchCatalog: vi.fn(async () => [
      { id: 80, name: 'slowbro', url: 'https://pokeapi.co/api/v2/pokemon/80/' },
      { id: 130, name: 'gyarados', url: 'https://pokeapi.co/api/v2/pokemon/130/' },
    ]),
    fetchMoveLearners: vi.fn(async () => new Set([80])),
    fetchAbilityPokemon: vi.fn(async () => new Set([80])),
    fetchTypePokemon: vi.fn(async (type) => (type === 'water' ? new Set([80, 130]) : new Set([80]))),
    fetchSpeciesTraitPokemon: vi.fn(async () => new Set([80])),
    fetchSortDetails: vi.fn(async () => ({})),
    filterByMoveScope: vi.fn(async () => new Set([80])),
    ...overrides,
  }
}

describe('useAdvancedPokemonSearch', () => {
  it('stays idle without firing requests when no criteria are active', () => {
    const deps = makeDeps()
    const { result } = renderHook(() => useAdvancedPokemonSearch(DEFAULT_ADVANCED_SEARCH_QUERY, deps))

    expect(result.current.active).toBe(false)
    expect(result.current.loading).toBe(false)
    expect(result.current.items).toEqual([])
    expect(deps.fetchCatalog).not.toHaveBeenCalled()
  })

  it('cancels obsolete requests when filters change rapidly and never publishes stale results', async () => {
    let resolveFirst!: (ids: Set<number>) => void
    const firstAborted = vi.fn()
    const deps = makeDeps({
      fetchTypePokemon: vi.fn((type, signal) => {
        if (type === 'water') {
          signal?.addEventListener('abort', firstAborted)
          return new Promise<Set<number>>((resolve) => {
            resolveFirst = resolve
          })
        }
        return Promise.resolve(new Set([80]))
      }),
    })

    const initialQuery: AdvancedSearchQuery = { ...DEFAULT_ADVANCED_SEARCH_QUERY, types: ['water'] }
    const nextQuery: AdvancedSearchQuery = { ...DEFAULT_ADVANCED_SEARCH_QUERY, types: ['psychic'] }

    const { result, rerender } = renderHook(({ query }) => useAdvancedPokemonSearch(query, deps), {
      initialProps: { query: initialQuery },
    })

    expect(result.current.loading).toBe(true)

    rerender({ query: nextQuery })
    expect(firstAborted).toHaveBeenCalledTimes(1)

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items.map((item) => item.name)).toEqual(['slowbro'])

    // Late resolution of aborted first request must not overwrite results.
    act(() => {
      resolveFirst(new Set([80, 130]))
    })
    expect(result.current.items.map((item) => item.name)).toEqual(['slowbro'])
  })

  it('surfaces errors and supports retrying failed searches', async () => {
    let shouldFail = true
    const deps = makeDeps({
      fetchTypePokemon: vi.fn(async () => {
        if (shouldFail) throw new Error('Network unavailable')
        return new Set([80])
      }),
    })
    const query: AdvancedSearchQuery = { ...DEFAULT_ADVANCED_SEARCH_QUERY, types: ['water'] }
    const { result } = renderHook(() => useAdvancedPokemonSearch(query, deps))

    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.error?.message).toBe('Network unavailable')

    shouldFail = false
    act(() => {
      result.current.retry()
    })

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBeNull()
    expect(result.current.items.map((item) => item.name)).toEqual(['slowbro'])
  })
})
